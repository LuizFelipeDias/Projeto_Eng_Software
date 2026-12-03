import { StorageAdapter } from '../storage-adapter';

export class InMemoryStorageAdapter implements StorageAdapter {
  readonly objects = new Map<string, Buffer>();
  readonly contentTypes = new Map<string, string>();
  failOnPut = false;

  async put(key: string, content: Buffer, contentType: string): Promise<void> {
    if (this.failOnPut) throw new Error('falha simulada no S3');
    this.objects.set(key, Buffer.from(content));
    this.contentTypes.set(key, contentType);
  }

  async get(key: string): Promise<Buffer | null> {
    return this.objects.get(key) ?? null;
  }

  async stat(key: string): Promise<{ size: number } | null> {
    const obj = this.objects.get(key);
    return obj ? { size: obj.length } : null;
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }
}
