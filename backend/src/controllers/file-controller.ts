import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { ValidationError } from '../domain/errors';
import { MAX_FILE_SIZE_BYTES } from '../domain/file';
import { FileService } from '../services/file-service';

const ACTOR_PATTERN = /^[\p{L}\p{N} ._@-]{1,50}$/u;

/** RF-07: quem fez a alteração. Sem autenticação no escopo; o front-end envia X-User. */
export function actorFrom(req: Request): string {
  const raw = req.header('X-User')?.trim();
  if (!raw) return 'anonimo';
  if (!ACTOR_PATTERN.test(raw)) throw new ValidationError('Cabeçalho X-User inválido.');
  return raw;
}

type IdParams = Record<string, string>;
type AsyncHandler = (req: Request<IdParams>, res: Response) => Promise<void>;

/** Encaminha erros de handlers assíncronos ao errorHandler (substitui um try/catch por rota). */
const handle =
  (fn: AsyncHandler) =>
  (req: Request<IdParams>, res: Response, next: NextFunction): void => {
    fn(req, res).catch(next);
  };

/** Controller: só trata HTTP e delega a regra ao FileService (ADR-001). */
export function fileRouter(service: FileService): Router {
  const router = Router();
  // +1 byte: arquivos de exatamente 10 MB chegam ao service; acima disso o multer recusa sem bufferizar tudo.
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE_BYTES + 1, files: 1 } });

  router.post(
    '/',
    upload.single('file'),
    handle(async (req, res) => {
      if (!req.file) throw new ValidationError('Envie o arquivo no campo "file".');
      const record = await service.upload(
        { originalName: req.file.originalname, mimeType: req.file.mimetype, content: req.file.buffer },
        actorFrom(req),
      );
      res.status(201).json(record);
    }),
  );

  router.get(
    '/',
    handle(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      res.json(await service.list(status));
    }),
  );

  router.get(
    '/:id',
    handle(async (req, res) => {
      res.json(await service.get(req.params.id));
    }),
  );

  router.get(
    '/:id/download',
    handle(async (req, res) => {
      const { record, content } = await service.download(req.params.id);
      res.attachment(record.originalName).type(record.mimeType).send(content);
    }),
  );

  router.patch(
    '/:id',
    handle(async (req, res) => {
      const name = req.body?.originalName;
      if (typeof name !== 'string') throw new ValidationError('Informe originalName.');
      res.json(await service.rename(req.params.id, name, actorFrom(req)));
    }),
  );

  router.delete(
    '/:id',
    handle(async (req, res) => {
      await service.delete(req.params.id, actorFrom(req));
      res.status(204).end();
    }),
  );

  router.get(
    '/:id/history',
    handle(async (req, res) => {
      res.json(await service.history(req.params.id));
    }),
  );

  return router;
}
