import express from 'express';
import { errorHandler } from './controllers/error-handler';
import { fileRouter } from './controllers/file-controller';
import { FileService } from './services/file-service';

export interface AppDeps {
  fileService: FileService;
}

/** Monta a API recebendo os services prontos (injeção de dependência: InMemory nos testes, AWS no server). */
export function createApp({ fileService }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/files', fileRouter(fileService));
  app.use(errorHandler);
  return app;
}
