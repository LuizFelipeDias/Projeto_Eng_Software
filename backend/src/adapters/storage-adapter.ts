/** Porta do armazenamento de objetos (S3). ADR-001: services só conhecem esta interface. */
export interface StorageAdapter {
  put(key: string, content: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  /** Tamanho do objeto, ou null se não existir. */
  stat(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
}
