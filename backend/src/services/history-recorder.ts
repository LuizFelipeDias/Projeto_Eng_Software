import { randomUUID } from 'node:crypto';
import { HistoryRepository } from '../adapters/history-repository';
import { FieldChange, HistoryAction, HistoryEntry } from '../domain/history';

/** RF-07: único ponto que monta e grava eventos do histórico (antes duplicado em 4 métodos). */
export class HistoryRecorder {
  constructor(
    private readonly repository: HistoryRepository,
    private readonly newId: () => string = randomUUID,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async record(
    fileId: string,
    action: HistoryAction,
    actor: string,
    changes: Record<string, FieldChange>,
    timestamp: string = this.now().toISOString(),
  ): Promise<HistoryEntry> {
    const entry: HistoryEntry = { eventId: `${timestamp}#${this.newId()}`, fileId, action, actor, timestamp, changes };
    await this.repository.append(entry);
    return entry;
  }
}
