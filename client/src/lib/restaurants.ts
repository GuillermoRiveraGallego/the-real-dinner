import { RESTAURANTS } from '../data/restaurants';
import { CATEGORY_MAP } from './categories';
import type { Restaurant, RestaurantEntry } from '../types';

/** Identificador estable a partir del nombre: "Viña de Tito" → "vina-de-tito". */
export function slugify(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'restaurante'
  );
}

/** Ruta pública de una imagen local (respeta la base /the-real-dinner/). */
function resolveImage(image: string | undefined): string {
  if (!image) return '';
  if (/^https:\/\//i.test(image)) return image;
  return `${import.meta.env.BASE_URL}${image.replace(/^\/+/, '')}`;
}

export function normalizeRestaurants(entries: RestaurantEntry[]): Restaurant[] {
  const seen = new Map<string, number>();
  return entries.map((e) => {
    const base = slugify(e.name);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return {
      id: n === 1 ? base : `${base}-${n}`,
      name: e.name.trim(),
      image: resolveImage(e.image),
      categories: [...new Set(e.categories)].filter((c) => c in CATEGORY_MAP),
      neighborhood: e.neighborhood?.trim() ?? '',
      address: e.address?.trim() ?? '',
      pricePerPerson: typeof e.price === 'number' && Number.isFinite(e.price) ? e.price : null,
      mapsUrl: e.mapsUrl && /^https:\/\//i.test(e.mapsUrl) ? e.mapsUrl : '',
      pending: !!e.pending,
      notes: e.notes?.trim() ?? '',
    };
  });
}

/** Todos los restaurantes, ordenados alfabéticamente. */
export const ALL_RESTAURANTS: Restaurant[] = normalizeRestaurants(RESTAURANTS).sort((a, b) => a.name.localeCompare(b.name, 'es'));

export const getRestaurant = (id: string | undefined) => ALL_RESTAURANTS.find((r) => r.id === id);
