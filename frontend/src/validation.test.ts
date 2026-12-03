import { describe, expect, it } from 'vitest';
import { formatSize, validateFile } from './validation';

const MB = 1024 * 1024;

describe('validateFile — H1 fluxo alternativo (RF-01)', () => {
  it('aceita PDF de 2 MB e JPG/JPEG/PNG/TXT', () => {
    expect(validateFile({ name: 'a.pdf', size: 2 * MB })).toBeNull();
    for (const n of ['a.JPG', 'a.jpeg', 'a.png', 'a.txt']) expect(validateFile({ name: n, size: 1 })).toBeNull();
  });
  it('recusa .exe e arquivo sem extensão', () => {
    expect(validateFile({ name: 'a.exe', size: 1 })).toMatch(/não permitido/);
    expect(validateFile({ name: 'semextensao', size: 1 })).toMatch(/não permitido/);
  });
  it('recusa > 10 MB e aceita exatamente 10 MB', () => {
    expect(validateFile({ name: 'a.pdf', size: 10 * MB + 1 })).toMatch(/10 MB/);
    expect(validateFile({ name: 'a.pdf', size: 10 * MB })).toBeNull();
  });
  it('recusa arquivo vazio', () => {
    expect(validateFile({ name: 'a.txt', size: 0 })).toMatch(/vazio/);
  });
  it('formata tamanhos', () => {
    expect(formatSize(500)).toBe('500 B');
    expect(formatSize(2 * MB)).toBe('2.0 MB');
  });
});
