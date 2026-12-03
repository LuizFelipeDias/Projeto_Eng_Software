import { HistoryEntry } from '../domain/history';

/** Porta do histórico de alterações (RF-07). Somente acréscimo: nada é editado nem apagado. */
export interface HistoryRepository {
  append(entry: HistoryEntry): Promise<void>;
  listByFile(fileId: string): Promise<HistoryEntry[]>;
}
