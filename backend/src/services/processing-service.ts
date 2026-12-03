import { randomUUID } from 'node:crypto';
import { HistoryRepository } from '../adapters/history-repository';
import { MetadataRepository } from '../adapters/metadata-repository';
import { StorageAdapter } from '../adapters/storage-adapter';
import { FileStatus } from '../domain/file';
import { HistoryEntry } from '../domain/history';

export interface ProcessingServiceDeps {
  storage: StorageAdapter;
  metadata: MetadataRepository;
  history: HistoryRepository;
  newId?: () => string;
  now?: () => Date;
}

/** H2 (RF-03): valida a integridade do objeto e atualiza o status. */
export class ProcessingService {
  constructor(private readonly deps: ProcessingServiceDeps) {}

  async process(fileId: string): Promise<void> {
    const record = await this.deps.metadata.findById(fileId);
    if (!record) return; // arquivo excluído antes do processamento

    const stat = await this.deps.storage.stat(record.storageKey);
    const status: FileStatus = stat && stat.size === record.size ? 'PROCESSADO' : 'ERRO';
    await this.deps.metadata.update(fileId, { status });

    const timestamp = (this.deps.now ?? (() => new Date()))().toISOString();
    const entry: HistoryEntry = {
      eventId: `${timestamp}#${(this.deps.newId ?? randomUUID)()}`,
      fileId,
      action: 'EDICAO',
      actor: 'worker',
      timestamp,
      changes: { status: { before: record.status, after: status } },
    };
    await this.deps.history.append(entry);
  }
}
