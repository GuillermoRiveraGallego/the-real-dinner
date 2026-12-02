import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env, isProd } from './config/env.js';

mongoose.set('strictQuery', true);
// Evita inyección de operadores ($gt, $ne...) en los filtros de consulta.
mongoose.set('sanitizeFilter', true);

let memoryServer: { stop: () => Promise<boolean> } | null = null;

/**
 * Conecta a MongoDB. Con MONGODB_URI=memory (solo desarrollo) arranca un mongod local
 * mediante mongodb-memory-server que persiste los datos en server/.data.
 */
export async function connectDB(uri = env.MONGODB_URI) {
  let target = uri;
  if (uri === 'memory') {
    if (isProd) throw new Error('MONGODB_URI=memory no está permitido en producción');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const here = path.dirname(fileURLToPath(import.meta.url));
    const dbPath = path.resolve(here, '..', '.data');
    fs.mkdirSync(dbPath, { recursive: true });
    const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: 27999 } });
    memoryServer = server;
    target = server.getUri('donde-cenamos');
    console.log(`🧪 MongoDB local de desarrollo en ${target} (datos en server/.data)`);
  }
  await mongoose.connect(target, { serverSelectionTimeoutMS: 10_000 });
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
