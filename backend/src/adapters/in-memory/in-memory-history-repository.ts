import { HistoryEntry } from '../../domain/history';
import { HistoryRepository } from '../history-repository';

export class InMemoryHistoryRepository implements HistoryRepository {
  readonly entries: HistoryEntry[] = [];

  async append(entry: HistoryEntry): Promise<void> {
    this.entries.push({ ...entry });
  }

  async listByFile(fileId: string): Promise<HistoryEntry[]> {
    return this.entries
      .filter((e) => e.fileId === fileId)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }
}
