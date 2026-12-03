/**
 * RNF-06 (mudança surpresa): GET /api/files/{id}/history com 1.000 eventos
 * retorna os 1.000, em ordem, com p95 <= 2.000 ms em 20 consultas (LocalStack).
 * Cada evento tem ~1,2 KB, então o total (~1,2 MB) passa do limite de 1 MB por
 * página da Query do DynamoDB: o teste também garante a paginação no adapter.
 */
import request from 'supertest';
import { createAwsAdapters } from '../../src/adapters/aws';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { FileService } from '../../src/services/file-service';

process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
const config = loadConfig({ ...process.env, AWS_ENDPOINT_URL: process.env.AWS_ENDPOINT_URL ?? 'http://localhost:4566' });

it('RNF-06: histórico de 1.000 eventos volta completo e com p95 <= 2000 ms', async () => {
  const adapters = createAwsAdapters(config);
  const fileId = `rnf06-${Date.now()}`;
  const base = Date.UTC(2026, 11, 3, 12, 0, 0);
  const longName = `${'x'.repeat(560)}.pdf`;
  for (let i = 0; i < 1000; i += 25) {
    await Promise.all(
      Array.from({ length: 25 }, (_, j) => {
        const n = i + j;
        const timestamp = new Date(base + n * 1000).toISOString();
        return adapters.history.append({
          eventId: `${timestamp}#${String(n).padStart(4, '0')}`,
          fileId,
          action: n === 0 ? 'CRIACAO' : 'EDICAO',
          actor: 'rnf06',
          timestamp,
          changes: { originalName: { before: longName, after: longName } },
        });
      }),
    );
  }

  const app = createApp({ fileService: new FileService(adapters) });
  const times: number[] = [];
  for (let k = 0; k < 20; k++) {
    const start = performance.now();
    const res = await request(app).get(`/api/files/${fileId}/history`);
    times.push(performance.now() - start);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1000);
    expect(res.body[0].action).toBe('CRIACAO');
    expect(res.body[999].eventId.endsWith('#0999')).toBe(true);
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(0.95 * times.length) - 1];
  console.log(`RNF-06: p50=${times[9].toFixed(0)} ms, p95=${p95.toFixed(0)} ms, máx=${times[19].toFixed(0)} ms`);
  expect(p95).toBeLessThanOrEqual(2000);
}, 180000);
