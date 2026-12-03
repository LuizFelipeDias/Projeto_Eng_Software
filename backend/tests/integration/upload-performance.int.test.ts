/**
 * RNF-01: 20 requisições sequenciais de 5 MB em POST /api/files, p95 <= 1500 ms.
 * Usa a API real com os adapters do LocalStack (docker compose up -d).
 */
import request from 'supertest';
import { createAwsAdapters } from '../../src/adapters/aws';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { FileService } from '../../src/services/file-service';

process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
const config = loadConfig({ ...process.env, AWS_ENDPOINT_URL: process.env.AWS_ENDPOINT_URL ?? 'http://localhost:4566' });

it('RNF-01: p95 do upload de 5 MB <= 1500 ms em 20 requisições', async () => {
  const app = createApp({ fileService: new FileService(createAwsAdapters(config)) });
  const content = Buffer.alloc(5 * 1024 * 1024, 7);
  const times: number[] = [];
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    const res = await request(app).post('/api/files').set('X-User', 'perf').attach('file', content, { filename: `perf-${i}.pdf`, contentType: 'application/pdf' });
    times.push(performance.now() - start);
    expect(res.status).toBe(201);
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(0.95 * times.length) - 1];
  console.log(`RNF-01: p50=${times[9].toFixed(0)} ms, p95=${p95.toFixed(0)} ms, máx=${times[19].toFixed(0)} ms`);
  expect(p95).toBeLessThanOrEqual(1500);
}, 120000);
