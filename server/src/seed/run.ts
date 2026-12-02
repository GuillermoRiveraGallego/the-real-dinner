import { connectDB, disconnectDB } from '../db.js';
import { seedRestaurants } from './seed.js';

const n = await connectDB().then(() => seedRestaurants());
console.log(`🌱 Seed completado: ${n} restaurantes nuevos (los existentes no se modifican)`);
await disconnectDB();
