import request from 'supertest';
import { createApp } from '../../src/app';
import { FileService } from '../../src/services/file-service';
import { ProcessingService } from '../../src/services/processing-service';
import { processQueueOnce } from '../../src/services/queue-worker';
import { makeDeps, MB } from '../unit/helpers';

function setup() {
  const deps = makeDeps();
  const app = createApp({ fileService: new FileService(deps) });
  const runWorker = () => processQueueOnce(deps.queue, new ProcessingService(deps));
  return { deps, app, runWorker };
}

const upload = (app: ReturnType<typeof setup>['app'], name: string, content: Buffer, contentType: string, user = 'luiz') =>
  request(app).post('/api/files').set('X-User', user).attach('file', content, { filename: name, contentType });

describe('API /api/files — teste de sistema com adapters InMemory', () => {
  it('RF-01: POST de PDF válido retorna 201 com id, filename e status PENDENTE', async () => {
    const { app } = setup();
    const res = await upload(app, 'a.pdf', Buffer.alloc(2 * MB, 1), 'application/pdf');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 'id-1', originalName: 'a.pdf', status: 'PENDENTE' });
  });

  it('RF-01: POST de .exe retorna 400 e nada é gravado', async () => {
    const { app, deps } = setup();
    const res = await upload(app, 'x.exe', Buffer.from('MZ'), 'application/octet-stream');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/não permitido/);
    expect(deps.storage.objects.size).toBe(0);
  });

  it('RF-01: POST maior que 10 MB retorna 400 e nada é gravado', async () => {
    const { app, deps } = setup();
    const res = await upload(app, 'grande.pdf', Buffer.alloc(10 * MB + 1, 1), 'application/pdf');
    expect(res.status).toBe(400);
    expect(deps.storage.objects.size).toBe(0);
    expect(deps.metadata.records.size).toBe(0);
  });

  it('RF-01: POST sem arquivo retorna 400', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/files');
    expect(res.status).toBe(400);
  });

  it('RF-03/RF-04: fluxo upload → worker → listagem filtrada por PROCESSADO', async () => {
    const { app, runWorker } = setup();
    await upload(app, 'a.txt', Buffer.from('conteudo'), 'text/plain');
    expect((await request(app).get('/api/files?status=PROCESSADO')).body).toHaveLength(0);
    await runWorker();
    const res = await request(app).get('/api/files?status=PROCESSADO');
    expect(res.status).toBe(200);
    expect(res.body.map((f: { originalName: string }) => f.originalName)).toEqual(['a.txt']);
  });

  it('RF-04: status inválido no filtro retorna 400', async () => {
    const { app } = setup();
    expect((await request(app).get('/api/files?status=XYZ')).status).toBe(400);
  });

  it('RF-05: download de PROCESSADO devolve conteúdo idêntico; PENDENTE retorna 409', async () => {
    const { app, runWorker } = setup();
    const { body } = await upload(app, 'a.txt', Buffer.from('conteudo original'), 'text/plain');
    expect((await request(app).get(`/api/files/${body.id}/download`)).status).toBe(409);
    await runWorker();
    const res = await request(app).get(`/api/files/${body.id}/download`).buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('a.txt');
    expect((res.body as Buffer).toString()).toBe('conteudo original');
  });

  it('RF-06: DELETE retorna 204 e depois GET do id retorna 404', async () => {
    const { app } = setup();
    const { body } = await upload(app, 'a.pdf', Buffer.alloc(10, 1), 'application/pdf');
    expect((await request(app).delete(`/api/files/${body.id}`).set('X-User', 'samuel')).status).toBe(204);
    expect((await request(app).get(`/api/files/${body.id}`)).status).toBe(404);
    expect((await request(app).delete(`/api/files/${body.id}`)).status).toBe(404);
  });

  it('RF-07: histórico registra criação, edição e exclusão com quem e quando', async () => {
    const { app } = setup();
    const { body } = await upload(app, 'a.pdf', Buffer.alloc(10, 1), 'application/pdf', 'luiz');
    const patch = await request(app).patch(`/api/files/${body.id}`).set('X-User', 'gustavo').send({ originalName: 'b.pdf' });
    expect(patch.status).toBe(200);
    expect(patch.body.originalName).toBe('b.pdf');
    await request(app).delete(`/api/files/${body.id}`).set('X-User', 'samuel');

    const res = await request(app).get(`/api/files/${body.id}/history`);
    expect(res.status).toBe(200);
    expect(res.body.map((e: { action: string; actor: string }) => `${e.action}:${e.actor}`)).toEqual([
      'CRIACAO:luiz',
      'EDICAO:gustavo',
      'EXCLUSAO:samuel',
    ]);
    expect(res.body[0].timestamp).toBeDefined();
  });

  it('RF-07: sem X-User o autor é registrado como "anonimo"; X-User inválido retorna 400', async () => {
    const { app } = setup();
    const { body } = await request(app).post('/api/files').attach('file', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' });
    const res = await request(app).get(`/api/files/${body.id}/history`);
    expect(res.body[0].actor).toBe('anonimo');
    const bad = await upload(app, 'a.txt', Buffer.from('x'), 'text/plain', '<script>');
    expect(bad.status).toBe(400);
  });

  it('RF-07: PATCH sem originalName retorna 400', async () => {
    const { app } = setup();
    const { body } = await upload(app, 'a.pdf', Buffer.alloc(10, 1), 'application/pdf');
    expect((await request(app).patch(`/api/files/${body.id}`).send({})).status).toBe(400);
  });

  it('GET /health responde ok', async () => {
    const { app } = setup();
    expect((await request(app).get('/health')).body).toEqual({ status: 'ok' });
  });
});

describe('RNF-06 — histórico grande (sem Docker)', () => {
  it('RNF-06: 1.000 edições geram 1.001 eventos, todos retornados em ordem cronológica', async () => {
    const { app } = setup();
    const { body } = await upload(app, 'a.pdf', Buffer.alloc(10, 1), 'application/pdf');
    for (let i = 0; i < 1000; i++) {
      await request(app).patch(`/api/files/${body.id}`).set('X-User', 'gustavo').send({ originalName: `v${i}.pdf` });
    }
    const res = await request(app).get(`/api/files/${body.id}/history`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1001);
    expect(res.body[0].action).toBe('CRIACAO');
    expect(res.body[1000].changes.originalName).toEqual({ before: 'v998.pdf', after: 'v999.pdf' });
    const stamps = res.body.map((e: { timestamp: string }) => e.timestamp);
    expect([...stamps].sort()).toEqual(stamps);
  }, 30000);
});
