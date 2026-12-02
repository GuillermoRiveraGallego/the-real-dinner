import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Cadena de conexión de MongoDB. Usa "memory" para levantar una base de datos local de desarrollo. */
  MONGODB_URI: z.string().min(1).default('memory'),
  /** Orígenes permitidos separados por comas. Vacío = solo mismo origen (+ localhost en desarrollo). */
  CORS_ORIGINS: z.string().default(''),
  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().positive().default(15),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
  RATE_LIMIT_WRITE_MAX: z.coerce.number().int().positive().default(150),
  /** Ruta al build del cliente para servirlo desde Express (opcional). */
  CLIENT_DIST: z.string().default('../client/dist'),
  TRUST_PROXY: z.string().default('1'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Variables de entorno no válidas:', z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
