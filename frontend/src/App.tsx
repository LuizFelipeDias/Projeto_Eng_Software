import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { FileRecord, HistoryEntry, StatusFilter } from './types';
import { formatSize, validateFile } from './validation';

const FILTERS: StatusFilter[] = ['TODOS', 'PENDENTE', 'PROCESSADO', 'ERRO'];

export default function App() {
  const [user, setUser] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('TODOS');
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [selected, setSelected] = useState<File | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'erro'; text: string } | null>(null);
  const [toDelete, setToDelete] = useState<FileRecord | null>(null);
  const [history, setHistory] = useState<{ file: FileRecord; entries: HistoryEntry[] } | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    api
      .list(filter)
      .then((data) => !cancelled && setFiles(data))
      .catch((err: Error) => !cancelled && setMessage({ kind: 'erro', text: err.message }));
    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const error = validateFile(selected);
    if (error) {
      setMessage({ kind: 'erro', text: error });
      return;
    }
    try {
      const rec = await api.upload(selected, user);
      setMessage({ kind: 'ok', text: `"${rec.originalName}" enviado. Status: ${rec.status}` });
      setSelected(null);
      (e.target as HTMLFormElement).reset();
      refresh();
    } catch (err) {
      setMessage({ kind: 'erro', text: (err as Error).message });
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await api.remove(toDelete.id, user);
      setMessage({ kind: 'ok', text: `"${toDelete.originalName}" excluído.` });
      refresh();
    } catch (err) {
      setMessage({ kind: 'erro', text: (err as Error).message });
    } finally {
      setToDelete(null);
    }
  }

  async function onRename(file: FileRecord) {
    const name = window.prompt('Novo nome (mesma extensão):', file.originalName);
    if (!name || name === file.originalName) return;
    try {
      await api.rename(file.id, name, user);
      refresh();
    } catch (err) {
      setMessage({ kind: 'erro', text: (err as Error).message });
    }
  }

  async function showHistory(file: FileRecord) {
    try {
      setHistory({ file, entries: await api.history(file.id) });
    } catch (err) {
      setMessage({ kind: 'erro', text: (err as Error).message });
    }
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 960, margin: '0 auto', padding: 16 }}>
      <h1>CloudVault</h1>

      <label>
        Seu nome (registrado no histórico):{' '}
        <input aria-label="Seu nome" value={user} onChange={(e) => setUser(e.target.value)} maxLength={50} />
      </label>

      <form onSubmit={onUpload} style={{ margin: '16px 0' }}>
        <input
          type="file"
          aria-label="Arquivo"
          accept=".pdf,.png,.jpg,.jpeg,.txt"
          onChange={(e) => setSelected(e.target.files?.[0] ?? null)}
        />
        <button type="submit" disabled={!selected}>
          Enviar
        </button>
      </form>

      {message && (
        <p role={message.kind === 'erro' ? 'alert' : 'status'} style={{ color: message.kind === 'erro' ? 'crimson' : 'green' }}>
          {message.text}
        </p>
      )}

      <label>
        Filtrar por status:{' '}
        <select aria-label="Filtro de status" value={filter} onChange={(e) => setFilter(e.target.value as StatusFilter)}>
          {FILTERS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>{' '}
      <button onClick={refresh}>Atualizar</button>

      {files.length === 0 ? (
        <p>Nenhum arquivo encontrado</p>
      ) : (
        <table style={{ width: '100%', marginTop: 16 }}>
          <thead>
            <tr>
              <th align="left">Nome</th>
              <th align="left">Tamanho</th>
              <th align="left">Data</th>
              <th align="left">Status</th>
              <th align="left">Ações</th>
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id}>
                <td>{f.originalName}</td>
                <td>{formatSize(f.size)}</td>
                <td>{new Date(f.uploadedAt).toLocaleString('pt-BR')}</td>
                <td>{f.status}</td>
                <td>
                  <button disabled={f.status !== 'PROCESSADO'} onClick={() => window.open(api.downloadUrl(f.id), '_self')}>
                    Baixar
                  </button>{' '}
                  <button onClick={() => void onRename(f)}>Renomear</button>{' '}
                  <button onClick={() => void showHistory(f)}>Histórico</button>{' '}
                  <button onClick={() => setToDelete(f)}>Excluir</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {toDelete && (
        <div role="dialog" aria-label="Confirmar exclusão" style={{ border: '1px solid #999', padding: 16, marginTop: 16 }}>
          <p>Excluir "{toDelete.originalName}"? O arquivo será removido do S3 e do DynamoDB.</p>
          <button onClick={() => void confirmDelete()}>Confirmar</button> <button onClick={() => setToDelete(null)}>Cancelar</button>
        </div>
      )}

      {history && (
        <section aria-label="Histórico de alterações" style={{ marginTop: 16 }}>
          <h2>Histórico de "{history.file.originalName}"</h2>
          <ul>
            {history.entries.map((e) => (
              <li key={e.eventId}>
                {new Date(e.timestamp).toLocaleString('pt-BR')} — {e.action} por {e.actor}:{' '}
                {Object.entries(e.changes)
                  .map(([k, c]) => `${k}: ${String(c.before ?? '—')} → ${String(c.after ?? '—')}`)
                  .join('; ')}
              </li>
            ))}
          </ul>
          <button onClick={() => setHistory(null)}>Fechar</button>
        </section>
      )}
    </main>
  );
}
