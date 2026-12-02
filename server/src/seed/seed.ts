import { Restaurant } from '../models/Restaurant.js';
import { nameKey } from '../lib/constants.js';

/**
 * Restaurantes iniciales. Solo se incluyen datos conocidos con certeza:
 * dirección, precio, valoraciones, enlaces y fotos se dejan vacíos para completarlos desde la app.
 */
export const SEED_RESTAURANTS = [
  { name: 'Goiko', categories: ['hamburguesas'] },
  { name: 'La Amiga (Lyn)', categories: [] },
  { name: 'Suspiros de Maxi', categories: [] },
  { name: 'Dalay', neighborhood: 'Valdespartera', categories: [] },
  { name: 'Zizpizape', categories: [] },
] as const;

/** Inserta los restaurantes iniciales que falten (no modifica los existentes). */
export async function seedRestaurants() {
  let inserted = 0;
  for (const r of SEED_RESTAURANTS) {
    const key = nameKey(r.name);
    const res = await Restaurant.updateOne(
      { nameKey: key },
      {
        $setOnInsert: {
          name: r.name,
          nameKey: key,
          categories: [...r.categories],
          neighborhood: 'neighborhood' in r ? r.neighborhood : '',
          pending: true,
          notes: '',
          createdBy: '',
        },
      },
      { upsert: true },
    );
    inserted += res.upsertedCount;
  }
  return inserted;
}

/** Siembra solo si la colección está vacía (primer arranque). */
export async function seedIfEmpty() {
  if ((await Restaurant.estimatedDocumentCount()) > 0) return;
  const n = await seedRestaurants();
  console.log(`🌱 Insertados ${n} restaurantes iniciales`);
}
