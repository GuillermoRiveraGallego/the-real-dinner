import { env } from './config/env.js';
import { connectDB, disconnectDB } from './db.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed/seed.js';

async function main() {
  await connectDB();
  await seedIfEmpty();
  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`🍽️  API de ¿Dónde cenamos? escuchando en http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('❌ No se pudo arrancar el servidor:', err);
  process.exit(1);
});
