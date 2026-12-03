import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { HistoryRepository } from '../adapters/history-repository';
import { MetadataRepository } from '../adapters/metadata-repository';
import { QueueAdapter } from '../adapters/queue-adapter';
import { StorageAdapter } from '../adapters/storage-adapter';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import { ALLOWED_TYPES, FileRecord, isFileStatus, MAX_FILE_SIZE_BYTES } from '../domain/file';
import { HistoryEntry } from '../domain/history';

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

  constructor(private readonly deps: FileServiceDeps) {
    this.newId = deps.newId ?? randomUUID;
    this.now = deps.now ?? (() => new Date());
  }

  async upload(input: UploadInput, actor: string): Promise<FileRecord> {
    const size = input.content.length;
    if (size === 0) throw new ValidationError('Arquivo vazio.');
    if (size > MAX_FILE_SIZE_BYTES) throw new ValidationError('Arquivo maior que 10 MB.');
    const ext = path.extname(input.originalName).toLowerCase();
    const allowedMimes = ALLOWED_TYPES[ext];
    if (!allowedMimes) throw new ValidationError('Tipo de arquivo não permitido. Use PDF, PNG, JPG ou TXT.');
    if (!allowedMimes.includes(input.mimeType)) {
      throw new ValidationError('Tipo de arquivo não permitido: o MIME não corresponde à extensão.');
    }

    const id = this.newId();
    const record: FileRecord = {
      id,
      originalName: input.originalName,
      size,
      mimeType: input.mimeType,
      uploadedAt: this.now().toISOString(),
      status: 'PENDENTE',
      storageKey: id,
    };

    await this.deps.storage.put(record.storageKey, input.content, record.mimeType);
    try {
      await this.deps.metadata.save(record);
    } catch (err) {
      // Mini-spec: rollback para não deixar objeto órfão no bucket.
      await this.deps.storage.delete(record.storageKey);
      throw err;
    }

    const entry: HistoryEntry = {
      eventId: `${record.uploadedAt}#${this.newId()}`,
      fileId: id,
      action: 'CRIACAO',
      actor,
      timestamp: record.uploadedAt,
      changes: {
        originalName: { before: null, after: record.originalName },
        size: { before: null, after: record.size },
        mimeType: { before: null, after: record.mimeType },
        status: { before: null, after: record.status },
      },
    };
    await this.deps.history.append(entry);

    try {
      await this.deps.queue.publish({ fileId: id });
    } catch (err) {
      // Mini-spec: o upload continua válido; o registro fica PENDENTE para reprocessamento.
      console.error(`Falha ao publicar ${id} na fila; ficará PENDENTE`, err);
    }
    return record;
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
    const timestamp = this.now().toISOString();
    const entry: HistoryEntry = {
      eventId: `${timestamp}#${this.newId()}`,
      fileId: id,
      action: 'EDICAO',
      actor,
      timestamp,
      changes: { originalName: { before: record.originalName, after: trimmed } },
    };
    await this.deps.history.append(entry);
    return { ...record, originalName: trimmed };
  }

  async delete(id: string, actor: string): Promise<void> {
    const record = await this.get(id);
    await this.deps.storage.delete(record.storageKey);
    await this.deps.metadata.delete(id);
    const timestamp = this.now().toISOString();
    const entry: HistoryEntry = {
      eventId: `${timestamp}#${this.newId()}`,
      fileId: id,
      action: 'EXCLUSAO',
      actor,
      timestamp,
      changes: {
        originalName: { before: record.originalName, after: null },
        status: { before: record.status, after: null },
      },
    };
    await this.deps.history.append(entry);
  }

  async history(id: string): Promise<HistoryEntry[]> {
    const entries = await this.deps.history.listByFile(id);
    if (entries.length === 0) throw new NotFoundError('Nenhum histórico para este arquivo.');
    return entries;
  }
}
