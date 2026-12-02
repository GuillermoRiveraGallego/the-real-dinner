import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env, isProd } from './config/env.js';
import { sanitizeInput } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { restaurantsRouter, reviewsRouter } from './routes/restaurants.js';
import { visitsRouter } from './routes/visits.js';
import { friendsRouter } from './routes/friends.js';
import { statsRouter } from './routes/stats.js';

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/;

export function createApp(options: { serveClient?: boolean; rateLimit?: boolean } = {}) {
  const app = express();
  app.disable('x-powered-by');

  const trust = env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(trust) ? Number(trust) : trust === 'true');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", 'data:'],
          workerSrc: ["'self'"],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(compression());

  // CORS: solo los orígenes configurados. Las peticiones del mismo origen no envían cabecera Origin.
  const allowed = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.use(
    '/api',
    cors({
      origin(origin, cb) {
        if (!origin) return cb(null, true);
        if (allowed.includes(origin)) return cb(null, true);
        if (!isProd && LOCAL_ORIGIN.test(origin)) return cb(null, true);
        return cb(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      maxAge: 600,
    }),
  );

  if (options.rateLimit !== false) {
    const windowMs = env.RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;
    app.use('/api', rateLimit({ windowMs, limit: env.RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Demasiadas peticiones, espera un momento' } }));
    app.use(
      '/api',
      rateLimit({
        windowMs,
        limit: env.RATE_LIMIT_WRITE_MAX,
        skip: (req) => req.method === 'GET' || req.method === 'OPTIONS',
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'Demasiados cambios seguidos, espera un momento' },
      }),
    );
  }

  app.use(express.json({ limit: '600kb' }));
  app.use(sanitizeInput);

  // Las respuestas de la API no deben quedarse en cachés intermedias.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
  });
  app.use('/api/restaurants', restaurantsRouter);
  app.use('/api/reviews', reviewsRouter);
  app.use('/api/visits', visitsRouter);
  app.use('/api/friends', friendsRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api', notFoundHandler);

  // Producción: sirve el build de la PWA desde el mismo origen.
  if (options.serveClient !== false) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const dist = path.resolve(here, '..', env.CLIENT_DIST);
    if (fs.existsSync(path.join(dist, 'index.html'))) {
      app.use(
        express.static(dist, {
          index: false,
          setHeaders(res, file) {
            const name = path.basename(file);
            if (name === 'sw.js' || name === 'index.html' || name.endsWith('.webmanifest') || name === 'registerSW.js') {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (file.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        }),
      );
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(dist, 'index.html'));
      });
      console.log(`📦 Sirviendo cliente desde ${dist}`);
    }
  }

  app.use(errorHandler);
  return app;
}
