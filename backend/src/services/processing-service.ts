import { HistoryRepository } from '../adapters/history-repository';
import { MetadataRepository } from '../adapters/metadata-repository';
import { StorageAdapter } from '../adapters/storage-adapter';
import { FileStatus } from '../domain/file';
import { HistoryRecorder } from './history-recorder';

export interface ProcessingServiceDeps {
  storage: StorageAdapter;
  metadata: MetadataRepository;
  history: HistoryRepository;
  newId?: () => string;
  now?: () => Date;
}

/** H2 (RF-03): valida a integridade do objeto e atualiza o status. */
export class ProcessingService {
  private readonly recorder: HistoryRecorder;

  constructor(private readonly deps: ProcessingServiceDeps) {
    this.recorder = new HistoryRecorder(deps.history, deps.newId, deps.now);
  }

  async process(fileId: string): Promise<void> {
    const record = await this.deps.metadata.findById(fileId);
    if (!record) return; // arquivo excluído antes do processamento

    const stat = await this.deps.storage.stat(record.storageKey);
    const status: FileStatus = stat && stat.size === record.size ? 'PROCESSADO' : 'ERRO';
    await this.deps.metadata.update(fileId, { status });
    await this.recorder.record(fileId, 'EDICAO', 'worker', { status: { before: record.status, after: status } });
  }
}
