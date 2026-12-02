import type { RequestHandler } from 'express';
import type { z } from 'zod';

type Parts = {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
  /**
   * Para PATCH: conserva solo las claves que venían en el cuerpo original.
   * (En Zod 4 los `.default()` se aplican incluso dentro de `.partial()`.)
   */
  partialBody?: boolean;
};

/**
 * Valida y normaliza las partes de la petición. Los valores validados se guardan en
 * `res.locals.valid` (en Express 5 `req.query` es de solo lectura).
 */
export const validate =
  (schemas: Parts): RequestHandler =>
  (req, res, next) => {
    const valid: Record<string, unknown> = {};
    for (const key of ['params', 'query', 'body'] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const raw = req[key] ?? {};
      let parsed = schema.parse(raw) as Record<string, unknown>;
      if (key === 'body' && schemas.partialBody && raw && typeof raw === 'object') {
        parsed = Object.fromEntries(Object.entries(parsed).filter(([k]) => Object.hasOwn(raw, k)));
      }
      valid[key] = parsed;
    }
    res.locals.valid = valid;
    next();
  };

export function getValid<T>(res: { locals: Record<string, unknown> }, key: 'body' | 'params' | 'query'): T {
  return (res.locals.valid as Record<string, unknown>)[key] as T;
}
