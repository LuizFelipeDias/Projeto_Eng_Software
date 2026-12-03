import { InMemoryHistoryRepository } from '../../src/adapters/in-memory/in-memory-history-repository';
import { InMemoryMetadataRepository } from '../../src/adapters/in-memory/in-memory-metadata-repository';
import { InMemoryQueueAdapter } from '../../src/adapters/in-memory/in-memory-queue-adapter';
import { InMemoryStorageAdapter } from '../../src/adapters/in-memory/in-memory-storage-adapter';

export function makeDeps() {
  let seq = 0;
  let tick = 0;
  return {
    storage: new InMemoryStorageAdapter(),
    metadata: new InMemoryMetadataRepository(),
    queue: new InMemoryQueueAdapter(),
    history: new InMemoryHistoryRepository(),
    newId: () => `id-${++seq}`,
    now: () => new Date(Date.UTC(2026, 11, 3, 12, 0, tick++)),
  };
}

export const MB = 1024 * 1024;

export function pdf(sizeBytes = 2 * MB, name = 'relatorio.pdf') {
  return { originalName: name, mimeType: 'application/pdf', content: Buffer.alloc(sizeBytes, 1) };
}
