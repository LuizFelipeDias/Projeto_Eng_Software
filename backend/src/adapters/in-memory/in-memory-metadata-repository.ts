import { FileRecord, FileStatus } from '../../domain/file';
import { MetadataRepository } from '../metadata-repository';

export class InMemoryMetadataRepository implements MetadataRepository {
  readonly records = new Map<string, FileRecord>();
  failOnSave = false;

  async save(record: FileRecord): Promise<void> {
    if (this.failOnSave) throw new Error('falha simulada no DynamoDB');
    this.records.set(record.id, { ...record });
  }

  async findById(id: string): Promise<FileRecord | null> {
    const rec = this.records.get(id);
    return rec ? { ...rec } : null;
  }

  async list(status?: FileStatus): Promise<FileRecord[]> {
    return [...this.records.values()]
      .filter((r) => !status || r.status === status)
      .map((r) => ({ ...r }));
  }

  async update(id: string, changes: Partial<Omit<FileRecord, 'id'>>): Promise<void> {
    const rec = this.records.get(id);
    if (rec) this.records.set(id, { ...rec, ...changes });
  }

  async delete(id: string): Promise<void> {
    this.records.delete(id);
  }
}
