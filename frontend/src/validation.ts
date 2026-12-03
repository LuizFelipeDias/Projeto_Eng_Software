/** H1, fluxo alternativo: alerta antes de enviar. O back-end valida de novo (fonte da verdade). */
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.txt'];

export function validateFile(file: { name: string; size: number }): string | null {
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  if (!file.name.includes('.') || !ALLOWED_EXTENSIONS.includes(ext)) return 'Tipo de arquivo não permitido. Use PDF, PNG, JPG ou TXT.';
  if (file.size === 0) return 'Arquivo vazio.';
  if (file.size > MAX_FILE_SIZE_BYTES) return 'Arquivo maior que 10 MB.';
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
