import { FileRecord, FileStatus } from '../domain/file';

/** Porta dos metadados (DynamoDB). */
export interface MetadataRepository {
  save(record: FileRecord): Promise<void>;
  findById(id: string): Promise<FileRecord | null>;
  list(status?: FileStatus): Promise<FileRecord[]>;
  update(id: string, changes: Partial<Omit<FileRecord, 'id'>>): Promise<void>;
  delete(id: string): Promise<void>;
}
