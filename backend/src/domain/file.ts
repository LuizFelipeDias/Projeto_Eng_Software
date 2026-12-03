export const FILE_STATUSES = ['PENDENTE', 'PROCESSADO', 'ERRO'] as const;
export type FileStatus = (typeof FILE_STATUSES)[number];

export interface FileRecord {
  id: string;
  originalName: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  status: FileStatus;
  storageKey: string;
}

/** RF-01: limite de 10 MB. */
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

/** RF-01: PDF, PNG, JPG e TXT. Extensão e MIME precisam bater. */
export const ALLOWED_TYPES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.txt': ['text/plain'],
};

export function isFileStatus(value: string): value is FileStatus {
  return (FILE_STATUSES as readonly string[]).includes(value);
}
