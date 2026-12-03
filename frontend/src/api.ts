import { FileRecord, HistoryEntry, StatusFilter } from './types';

async function check(res: Response): Promise<Response> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ${res.status}`);
  }
  return res;
}

const userHeader = (user: string): Record<string, string> => (user ? { 'X-User': user } : {});

export const api = {
  async list(filter: StatusFilter): Promise<FileRecord[]> {
    const qs = filter === 'TODOS' ? '' : `?status=${filter}`;
    return (await check(await fetch(`/api/files${qs}`))).json();
  },
  async upload(file: File, user: string): Promise<FileRecord> {
    const form = new FormData();
    form.append('file', file);
    return (await check(await fetch('/api/files', { method: 'POST', body: form, headers: userHeader(user) }))).json();
  },
  async remove(id: string, user: string): Promise<void> {
    await check(await fetch(`/api/files/${encodeURIComponent(id)}`, { method: 'DELETE', headers: userHeader(user) }));
  },
  async rename(id: string, originalName: string, user: string): Promise<FileRecord> {
    const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...userHeader(user) },
      body: JSON.stringify({ originalName }),
    });
    return (await check(res)).json();
  },
  async history(id: string): Promise<HistoryEntry[]> {
    return (await check(await fetch(`/api/files/${encodeURIComponent(id)}/history`))).json();
  },
  downloadUrl: (id: string) => `/api/files/${encodeURIComponent(id)}/download`,
};
