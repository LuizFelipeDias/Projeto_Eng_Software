import { FileService } from '../../src/services/file-service';
import { ValidationError } from '../../src/domain/errors';
import { makeDeps, MB, pdf } from './helpers';

describe('FileService.upload — H1 (RF-01, RF-02)', () => {
  it('RF-01/RF-02: PDF de 2 MB grava no S3, cria metadados PENDENTE e retorna id', async () => {
    const deps = makeDeps();
    const service = new FileService(deps);

    const rec = await service.upload(pdf(2 * MB), 'luiz');

    expect(rec).toMatchObject({ id: 'id-1', originalName: 'relatorio.pdf', size: 2 * MB, mimeType: 'application/pdf', status: 'PENDENTE' });
    expect(rec.uploadedAt).toBe('2026-12-03T12:00:00.000Z');
    expect(deps.storage.objects.has(rec.storageKey)).toBe(true);
    expect(await deps.metadata.findById('id-1')).toEqual(rec);
  });

  it('RF-03: publica mensagem com o fileId na fila após o upload', async () => {
    const deps = makeDeps();
    const rec = await new FileService(deps).upload(pdf(), 'luiz');
    expect(deps.queue.messages.map((m) => m.fileId)).toEqual([rec.id]);
  });

  it('RF-01: aceita exatamente 10 MB (limite inclusivo)', async () => {
    const deps = makeDeps();
    await expect(new FileService(deps).upload(pdf(10 * MB), 'luiz')).resolves.toBeDefined();
  });

  it('RF-01: recusa arquivo maior que 10 MB sem gravar no S3 nem no DynamoDB', async () => {
    const deps = makeDeps();
    await expect(new FileService(deps).upload(pdf(10 * MB + 1), 'luiz')).rejects.toBeInstanceOf(ValidationError);
    expect(deps.storage.objects.size).toBe(0);
    expect(deps.metadata.records.size).toBe(0);
    expect(deps.queue.messages).toHaveLength(0);
  });

  it('RF-01: recusa extensão .exe sem gravar nada', async () => {
    const deps = makeDeps();
    const exe = { originalName: 'virus.exe', mimeType: 'application/octet-stream', content: Buffer.from('MZ') };
    await expect(new FileService(deps).upload(exe, 'luiz')).rejects.toThrow(/tipo de arquivo não permitido/i);
    expect(deps.storage.objects.size).toBe(0);
    expect(deps.metadata.records.size).toBe(0);
  });

  it('RF-01: recusa extensão permitida com MIME incompatível (ex.: .pdf declarado como executável)', async () => {
    const deps = makeDeps();
    const fake = { originalName: 'falso.pdf', mimeType: 'application/x-msdownload', content: Buffer.from('MZ') };
    await expect(new FileService(deps).upload(fake, 'luiz')).rejects.toBeInstanceOf(ValidationError);
  });

  it('RF-01: recusa arquivo vazio', async () => {
    const deps = makeDeps();
    await expect(new FileService(deps).upload(pdf(0), 'luiz')).rejects.toBeInstanceOf(ValidationError);
  });

  it('mini-spec: se o DynamoDB falhar, remove o objeto do S3 (rollback) e propaga o erro', async () => {
    const deps = makeDeps();
    deps.metadata.failOnSave = true;
    await expect(new FileService(deps).upload(pdf(), 'luiz')).rejects.toThrow(/DynamoDB/);
    expect(deps.storage.objects.size).toBe(0);
    expect(deps.queue.messages).toHaveLength(0);
  });

  it('mini-spec: se a SQS falhar, o arquivo fica salvo e PENDENTE (não apaga o upload)', async () => {
    const deps = makeDeps();
    deps.queue.failOnPublish = true;
    const rec = await new FileService(deps).upload(pdf(), 'luiz');
    expect(rec.status).toBe('PENDENTE');
    expect(deps.storage.objects.size).toBe(1);
    expect(deps.metadata.records.size).toBe(1);
  });
});
