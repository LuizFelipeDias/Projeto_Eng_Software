export type FileStatus = 'PENDENTE' | 'PROCESSADO' | 'ERRO';
export type StatusFilter = 'TODOS' | FileStatus;

export interface FileRecord {
  id: string;
  originalName: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  status: FileStatus;
}

export interface HistoryEntry {
  eventId: string;
  action: 'CRIACAO' | 'EDICAO' | 'EXCLUSAO';
  actor: string;
  timestamp: string;
  changes: Record<string, { before: unknown; after: unknown }>;
}
