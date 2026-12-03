/**
 * Integração com o LocalStack (plano de teste, nível 2). Rode com:
 *   docker compose up -d && cd backend && npm run test:integration
 * Fica fora do `npm test` e da CI porque exige o container (ver docs/plano-de-teste.md).
 */
import { createAwsAdapters } from '../../src/adapters/aws';
import { loadConfig } from '../../src/config';
import { FileService } from '../../src/services/file-service';
import { ProcessingService } from '../../src/services/processing-service';

process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
const adapters = createAwsAdapters(loadConfig({ ...process.env, AWS_ENDPOINT_URL: process.env.AWS_ENDPOINT_URL ?? 'http://localhost:4566' }));

describe('Adapters AWS contra o LocalStack', () => {
  it('RF-01/RF-02/RF-03/RF-07: upload grava no S3 e DynamoDB, enfileira, worker processa e histórico registra', async () => {
    const files = new FileService(adapters);
    const rec = await files.upload({ originalName: 'int.txt', mimeType: 'text/plain', content: Buffer.from('integração') }, 'ci');
    expect(await adapters.storage.stat(rec.storageKey)).toEqual({ size: rec.size });
    expect((await adapters.metadata.findById(rec.id))?.status).toBe('PENDENTE');

    await new ProcessingService(adapters).process(rec.id);
    expect((await adapters.metadata.findById(rec.id))?.status).toBe('PROCESSADO');
    expect((await files.download(rec.id)).content.toString()).toBe('integração');

    await files.delete(rec.id, 'ci');
    expect(await adapters.storage.get(rec.storageKey)).toBeNull();
    expect((await files.history(rec.id)).map((e) => e.action)).toEqual(['CRIACAO', 'EDICAO', 'EXCLUSAO']);
  });
});
