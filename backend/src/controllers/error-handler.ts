import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';

/** Traduz erros de domínio em status HTTP. Erros inesperados viram 500 sem vazar detalhes. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void { // eslint-disable-line @typescript-eslint/no-unused-vars -- Express exige 4 parâmetros para reconhecer o handler de erro
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo maior que 10 MB.' : err.message;
    res.status(400).json({ error: msg });
  } else if (err instanceof ValidationError) {
    res.status(400).json({ error: err.message });
  } else if (err instanceof NotFoundError) {
    res.status(404).json({ error: err.message });
  } else if (err instanceof ConflictError) {
    res.status(409).json({ error: err.message });
  } else {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
}
