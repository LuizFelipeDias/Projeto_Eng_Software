import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { FileRecord } from './types';

const files: FileRecord[] = [
  { id: '1', originalName: 'pendente.pdf', size: 100, mimeType: 'application/pdf', uploadedAt: '2026-12-03T12:00:00Z', status: 'PENDENTE' },
  { id: '2', originalName: 'pronto.txt', size: 10, mimeType: 'text/plain', uploadedAt: '2026-12-03T12:01:00Z', status: 'PROCESSADO' },
];

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const status = new URL(url, 'http://x').searchParams.get('status');
    if (!init || init.method === undefined) {
      const body = status ? files.filter((f) => f.status === status) : files;
      return new Response(JSON.stringify(body), { status: 200 });
    }
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    return new Response('{}', { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('Dashboard — H3 (RF-04), H4 (RF-05), H5 (RF-06)', () => {
  it('RF-04: lista nome, tamanho e status dos arquivos', async () => {
    render(<App />);
    expect(await screen.findByText('pendente.pdf')).toBeInTheDocument();
    expect(screen.getByText('pronto.txt')).toBeInTheDocument();
    expect(screen.getByText('100 B')).toBeInTheDocument();
  });

  it('RF-04: filtro PROCESSADO pede à API só os processados', async () => {
    render(<App />);
    await screen.findByText('pendente.pdf');
    await userEvent.selectOptions(screen.getByLabelText('Filtro de status'), 'PROCESSADO');
    await waitFor(() => expect(screen.queryByText('pendente.pdf')).not.toBeInTheDocument());
    expect(screen.getByText('pronto.txt')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/files?status=PROCESSADO');
  });

  it('H3 alternativo: filtro sem resultados mostra "Nenhum arquivo encontrado"', async () => {
    render(<App />);
    await screen.findByText('pendente.pdf');
    await userEvent.selectOptions(screen.getByLabelText('Filtro de status'), 'ERRO');
    expect(await screen.findByText('Nenhum arquivo encontrado')).toBeInTheDocument();
  });

  it('H4: botão Baixar desabilitado para PENDENTE e habilitado para PROCESSADO', async () => {
    render(<App />);
    const pendRow = (await screen.findByText('pendente.pdf')).closest('tr')!;
    const okRow = screen.getByText('pronto.txt').closest('tr')!;
    expect(within(pendRow).getByRole('button', { name: 'Baixar' })).toBeDisabled();
    expect(within(okRow).getByRole('button', { name: 'Baixar' })).toBeEnabled();
  });

  it('H5 alternativo: cancelar o modal não chama DELETE', async () => {
    render(<App />);
    const row = (await screen.findByText('pendente.pdf')).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Excluir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
  });

  it('H5: confirmar o modal chama DELETE com o id do arquivo', async () => {
    render(<App />);
    const row = (await screen.findByText('pendente.pdf')).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Excluir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/files/1', expect.objectContaining({ method: 'DELETE' })));
  });

  it('H1 alternativo: arquivo .exe mostra alerta e não envia', async () => {
    render(<App />);
    await screen.findByText('pendente.pdf');
    const input = screen.getByLabelText('Arquivo') as HTMLInputElement;
    await userEvent.upload(input, new File(['MZ'], 'virus.exe'), { applyAccept: false });
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/não permitido/);
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });
});
