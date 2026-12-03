import { FileService } from '../../src/services/file-service';
import { ConflictError, NotFoundError, ValidationError } from '../../src/domain/errors';
import { makeDeps, pdf } from './helpers';

async function setup() {
  const deps = makeDeps();
  const service = new FileService(deps);
  const a = await service.upload(pdf(10, 'a.pdf'), 'luiz');
  const b = await service.upload({ originalName: 'b.txt', mimeType: 'text/plain', content: Buffer.from('ola') }, 'gustavo');
  await deps.metadata.update(b.id, { status: 'PROCESSADO' });
  return { deps, service, a, b };
}

describe('FileService.list — H3 (RF-04)', () => {
  it('RF-04: TODOS (ou sem filtro) retorna todos os arquivos', async () => {
    const { service } = await setup();
    expect(await service.list()).toHaveLength(2);
    expect(await service.list('TODOS')).toHaveLength(2);
  });

  it('RF-04: filtro PROCESSADO retorna só os processados', async () => {
    const { service, b } = await setup();
    expect((await service.list('PROCESSADO')).map((f) => f.id)).toEqual([b.id]);
  });

  it('RF-04: filtro sem resultados retorna lista vazia', async () => {
    const { service } = await setup();
    expect(await service.list('ERRO')).toEqual([]);
  });

  it('RF-04: recusa status desconhecido', async () => {
    const { service } = await setup();
    await expect(service.list('QUALQUER')).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('FileService.download — H4 (RF-05)', () => {
  it('RF-05: arquivo PROCESSADO devolve conteúdo idêntico ao original', async () => {
    const { service, b } = await setup();
    const { record, content } = await service.download(b.id);
    expect(record.originalName).toBe('b.txt');
    expect(content.toString()).toBe('ola');
  });

  it('RF-05: arquivo ainda PENDENTE não pode ser baixado', async () => {
    const { service, a } = await setup();
    await expect(service.download(a.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('RF-05: id inexistente retorna NotFound', async () => {
    const { service } = await setup();
    await expect(service.download('nao-existe')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('FileService.delete — H5 (RF-06)', () => {
  it('RF-06: remove objeto do S3 e registro do DynamoDB; depois a consulta dá NotFound', async () => {
    const { deps, service, a } = await setup();
    await service.delete(a.id, 'samuel');
    expect(deps.storage.objects.has(a.storageKey)).toBe(false);
    expect(await deps.metadata.findById(a.id)).toBeNull();
    await expect(service.get(a.id)).rejects.toBeInstanceOf(NotFoundError);
    expect((await service.list()).map((f) => f.id)).not.toContain(a.id);
  });

  it('RF-06: excluir id inexistente retorna NotFound', async () => {
    const { service } = await setup();
    await expect(service.delete('nao-existe', 'samuel')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('Histórico de alterações — mudança surpresa (RF-07)', () => {
  it('RF-07: criação registra quem, quando e o que foi criado', async () => {
    const { service, a } = await setup();
    const [entry] = await service.history(a.id);
    expect(entry).toMatchObject({ fileId: a.id, action: 'CRIACAO', actor: 'luiz', timestamp: a.uploadedAt });
    expect(entry.changes.originalName).toEqual({ before: null, after: 'a.pdf' });
    expect(entry.changes.status).toEqual({ before: null, after: 'PENDENTE' });
  });

  it('RF-07: edição (renomear) registra valor antigo e novo', async () => {
    const { service, a } = await setup();
    const updated = await service.rename(a.id, 'novo-nome.pdf', 'gustavo');
    expect(updated.originalName).toBe('novo-nome.pdf');
    const entries = await service.history(a.id);
    expect(entries[1]).toMatchObject({ action: 'EDICAO', actor: 'gustavo', changes: { originalName: { before: 'a.pdf', after: 'novo-nome.pdf' } } });
  });

  it('RF-07: renomear recusa trocar a extensão (o tipo do arquivo não muda)', async () => {
    const { service, a } = await setup();
    await expect(service.rename(a.id, 'a.exe', 'gustavo')).rejects.toBeInstanceOf(ValidationError);
    await expect(service.rename(a.id, '   ', 'gustavo')).rejects.toBeInstanceOf(ValidationError);
    expect(await service.history(a.id)).toHaveLength(1);
  });

  it('RF-07: exclusão registra o evento e o histórico continua consultável depois', async () => {
    const { service, a } = await setup();
    await service.delete(a.id, 'samuel');
    const entries = await service.history(a.id);
    expect(entries.map((e) => e.action)).toEqual(['CRIACAO', 'EXCLUSAO']);
    expect(entries[1]).toMatchObject({ actor: 'samuel', changes: { originalName: { before: 'a.pdf', after: null } } });
  });

  it('RF-07: upload recusado não gera histórico', async () => {
    const deps = makeDeps();
    const service = new FileService(deps);
    await expect(service.upload(pdf(0), 'luiz')).rejects.toThrow();
    expect(deps.history.entries).toHaveLength(0);
  });

  it('RF-07: histórico de id que nunca existiu retorna NotFound', async () => {
    const { service } = await setup();
    await expect(service.history('nunca-existiu')).rejects.toBeInstanceOf(NotFoundError);
  });
});
