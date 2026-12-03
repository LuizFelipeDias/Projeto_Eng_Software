import path from 'node:path';
import { ValidationError } from '../domain/errors';
import { ALLOWED_TYPES, MAX_FILE_SIZE_BYTES } from '../domain/file';

/** RF-01: regras de aceitação do upload. Lança ValidationError (HTTP 400) se recusar. */
export function validateUpload(originalName: string, mimeType: string, size: number): void {
  if (size === 0) throw new ValidationError('Arquivo vazio.');
  if (size > MAX_FILE_SIZE_BYTES) throw new ValidationError('Arquivo maior que 10 MB.');
  const allowedMimes = ALLOWED_TYPES[path.extname(originalName).toLowerCase()];
  if (!allowedMimes) throw new ValidationError('Tipo de arquivo não permitido. Use PDF, PNG, JPG ou TXT.');
  if (!allowedMimes.includes(mimeType)) {
    throw new ValidationError('Tipo de arquivo não permitido: o MIME não corresponde à extensão.');
  }
}
