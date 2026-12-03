import { ProcessingService } from '../../src/services/processing-service';
import { FileService } from '../../src/services/file-service';
import { processQueueOnce } from '../../src/services/queue-worker';
import { makeDeps, pdf } from './helpers';

describe('ProcessingService — H2 (RF-03)', () => {
  it('RF-03: objeto íntegro no S3 → status PROCESSADO', async () => {
    const deps = makeDeps();
    const rec = await new FileService(deps).upload(pdf(100), 'luiz');
    await new ProcessingService(deps).process(rec.id);
    expect((await deps.metadata.findById(rec.id))?.status).toBe('PROCESSADO');
  });

  it('RF-03: objeto ausente no S3 → status ERRO', async () => {
    const deps = makeDeps();
    const rec = await new FileService(deps).upload(pdf(100), 'luiz');
    await deps.storage.delete(rec.storageKey);
    await new ProcessingService(deps).process(rec.id);
    expect((await deps.metadata.findById(rec.id))?.status).toBe('ERRO');
  });

  it('RF-03: tamanho no S3 diferente do registrado (corrompido) → status ERRO', async () => {
    const deps = makeDeps();
    const rec = await new FileService(deps).upload(pdf(100), 'luiz');
    await deps.storage.put(rec.storageKey, Buffer.alloc(10), 'application/pdf');
    await new ProcessingService(deps).process(rec.id);
    expect((await deps.metadata.findById(rec.id))?.status).toBe('ERRO');
  });

  it('RF-07: mudança de status pelo worker entra no histórico com actor "worker"', async () => {
    const deps = makeDeps();
    const fs = new FileService(deps);
    const rec = await fs.upload(pdf(100), 'luiz');
    await new ProcessingService(deps).process(rec.id);
    const entries = await fs.history(rec.id);
    expect(entries[1]).toMatchObject({ action: 'EDICAO', actor: 'worker', changes: { status: { before: 'PENDENTE', after: 'PROCESSADO' } } });
  });

  it('RF-03: mensagem de arquivo já excluído é ignorada sem erro', async () => {
    const deps = makeDeps();
    await expect(new ProcessingService(deps).process('excluido')).resolves.toBeUndefined();
  });

  it('RF-03: o worker consome a fila, atualiza o status e confirma (remove) a mensagem', async () => {
    const deps = makeDeps();
    const rec = await new FileService(deps).upload(pdf(100), 'luiz');
    const processed = await processQueueOnce(deps.queue, new ProcessingService(deps));
    expect(processed).toBe(1);
    expect(deps.queue.messages).toHaveLength(0);
    expect((await deps.metadata.findById(rec.id))?.status).toBe('PROCESSADO');
  });
});
