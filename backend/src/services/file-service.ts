import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { HistoryRepository } from '../adapters/history-repository';
import { MetadataRepository } from '../adapters/metadata-repository';
import { QueueAdapter } from '../adapters/queue-adapter';
import { StorageAdapter } from '../adapters/storage-adapter';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import { FileRecord, isFileStatus } from '../domain/file';
import { HistoryEntry } from '../domain/history';
import { HistoryRecorder } from './history-recorder';
import { validateUpload } from './upload-validation';

export interface UploadInput {
  originalName: string;
  mimeType: string;
  content: Buffer;
}

export interface FileServiceDeps {
  storage: StorageAdapter;
  metadata: MetadataRepository;
  queue: QueueAdapter;
  history: HistoryRepository;
  newId?: () => string;
  now?: () => Date;
}

/** Regras de negócio de arquivos (H1, H3, H4, H5, RF-07). Não conhece o AWS SDK (ADR-001). */
export class FileService {
  private readonly newId: () => string;
  private readonly now: () => Date;
  private readonly recorder: HistoryRecorder;

  constructor(private readonly deps: FileServiceDeps) {
    this.newId = deps.newId ?? randomUUID;
    this.now = deps.now ?? (() => new Date());
    this.recorder = new HistoryRecorder(deps.history, this.newId, this.now);
  }

  async upload(input: UploadInput, actor: string): Promise<FileRecord> {
    validateUpload(input.originalName, input.mimeType, input.content.length);
    const record = this.newRecord(input);
    await this.storeWithRollback(record, input.content);
    await this.recorder.record(record.id, 'CRIACAO', actor, {
      originalName: { before: null, after: record.originalName },
      size: { before: null, after: record.size },
      mimeType: { before: null, after: record.mimeType },
      status: { before: null, after: record.status },
    }, record.uploadedAt);
    await this.enqueueForProcessing(record.id);
    return record;
  }

  private newRecord(input: UploadInput): FileRecord {
    const id = this.newId();
    return {
      id,
      originalName: input.originalName,
      size: input.content.length,
      mimeType: input.mimeType,
      uploadedAt: this.now().toISOString(),
      status: 'PENDENTE',
      storageKey: id,
    };
  }

  /** Mini-spec: se o DynamoDB falhar, apaga o objeto para não deixar órfão no bucket. */
  private async storeWithRollback(record: FileRecord, content: Buffer): Promise<void> {
    await this.deps.storage.put(record.storageKey, content, record.mimeType);
    try {
      await this.deps.metadata.save(record);
    } catch (err) {
      await this.deps.storage.delete(record.storageKey);
      throw err;
    }
  }

  /** Mini-spec: falha na SQS não desfaz o upload; o registro fica PENDENTE para reprocessamento. */
  private async enqueueForProcessing(fileId: string): Promise<void> {
    try {
      await this.deps.queue.publish({ fileId });
    } catch (err) {
      console.error(`Falha ao publicar ${fileId} na fila; ficará PENDENTE`, err);
    }
  }

  async list(status?: string): Promise<FileRecord[]> {
    if (!status || status === 'TODOS') return this.deps.metadata.list();
    if (!isFileStatus(status)) throw new ValidationError(`Status inválido: ${status}`);
    return this.deps.metadata.list(status);
  }

  async get(id: string): Promise<FileRecord> {
    const record = await this.deps.metadata.findById(id);
    if (!record) throw new NotFoundError();
    return record;
  }

  async download(id: string): Promise<{ record: FileRecord; content: Buffer }> {
    const record = await this.get(id);
    if (record.status !== 'PROCESSADO') {
      throw new ConflictError('Somente arquivos PROCESSADO podem ser baixados.');
    }
    const content = await this.deps.storage.get(record.storageKey);
    if (!content) throw new NotFoundError('Objeto não encontrado no armazenamento.');
    return { record, content };
  }

  async rename(id: string, newName: string, actor: string): Promise<FileRecord> {
    const record = await this.get(id);
    const trimmed = newName.trim();
    if (!trimmed) throw new ValidationError('Nome não pode ser vazio.');
    if (path.extname(trimmed).toLowerCase() !== path.extname(record.originalName).toLowerCase()) {
      throw new ValidationError('Não é permitido trocar a extensão do arquivo.');
    }
    await this.deps.metadata.update(id, { originalName: trimmed });
    await this.recorder.record(id, 'EDICAO', actor, { originalName: { before: record.originalName, after: trimmed } });
    return { ...record, originalName: trimmed };
  }

  async delete(id: string, actor: string): Promise<void> {
    const record = await this.get(id);
    await this.deps.storage.delete(record.storageKey);
    await this.deps.metadata.delete(id);
    await this.recorder.record(id, 'EXCLUSAO', actor, {
      originalName: { before: record.originalName, after: null },
      status: { before: record.status, after: null },
    });
  }

  async history(id: string): Promise<HistoryEntry[]> {
    const entries = await this.deps.history.listByFile(id);
    if (entries.length === 0) throw new NotFoundError('Nenhum histórico para este arquivo.');
    return entries;
  }
}
