import type { RequestHandler } from 'express';

/**
 * Elimina de forma recursiva claves peligrosas para MongoDB ($operadores, claves con puntos)
 * y claves de prototipo. Complementa a `sanitizeFilter` de Mongoose y a la validación con Zod.
 */
function scrub(value: unknown, depth = 0): unknown {
  if (depth > 10) return undefined;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = scrub(v, depth + 1);
    }
    return out;
  }
  return value;
}

export const sanitizeInput: RequestHandler = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = scrub(req.body);
  next();
};
