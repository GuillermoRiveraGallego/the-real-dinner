import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';
import { isProd } from '../config/env.js';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    res.status(400).json({ error: Object.values(fields)[0] ?? 'Datos no válidos', fields });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: 'Identificador no válido' });
    return;
  }
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ error: Object.values(err.errors)[0]?.message ?? 'Datos no válidos' });
    return;
  }
  if (err?.code === 11000) {
    res.status(409).json({ error: 'Ya existe un registro con ese nombre' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'La petición es demasiado grande (¿imagen muy pesada?)' });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON no válido' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor', ...(isProd ? {} : { message: String(err?.message ?? err) }) });
};
