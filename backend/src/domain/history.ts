/** RF-07 (mudança surpresa): histórico de alterações. */
export type HistoryAction = 'CRIACAO' | 'EDICAO' | 'EXCLUSAO';

export interface FieldChange {
  before: unknown;
  after: unknown;
}

export interface HistoryEntry {
  eventId: string;
  fileId: string;
  action: HistoryAction;
  actor: string;
  timestamp: string;
  changes: Record<string, FieldChange>;
}
