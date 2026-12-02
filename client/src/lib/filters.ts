import type { CategoryKey, Restaurant } from '../types';

export type SortKey = 'name' | 'price';

export const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: 'name', label: 'Nombre' },
  { key: 'price', label: 'Precio' },
];

export function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesSearch(r: Restaurant, q: string) {
  const n = normalize(q);
  if (!n) return true;
  return [r.name, r.neighborhood, r.address, r.notes].some((f) => normalize(f).includes(n));
}

/** Coincide si tiene ALGUNA de las categorías seleccionadas (o no hay selección). */
export function matchesCategories(r: Restaurant, cats: CategoryKey[]) {
  return cats.length === 0 || r.categories.some((c) => cats.includes(c));
}

export function sortRestaurants(list: Restaurant[], key: SortKey): Restaurant[] {
  const byName = (a: Restaurant, b: Restaurant) => a.name.localeCompare(b.name, 'es');
  const sorted = list.slice();
  if (key === 'name') return sorted.sort(byName);
  // Precio ascendente; los que no tienen precio, al final.
  return sorted.sort((a, b) => {
    if (a.pricePerPerson === null && b.pricePerPerson === null) return byName(a, b);
    if (a.pricePerPerson === null) return 1;
    if (b.pricePerPerson === null) return -1;
    return a.pricePerPerson - b.pricePerPerson || byName(a, b);
  });
}

export interface DrawFilters {
  categories: CategoryKey[];
  /** Presupuesto máximo por persona; null = sin límite. */
  maxBudget: number | null;
  /** Si hay presupuesto, ¿incluir los que no tienen precio? */
  includeUnknownPrice: boolean;
  excludedIds: string[];
}

export const DEFAULT_DRAW_FILTERS: DrawFilters = {
  categories: [],
  maxBudget: null,
  includeUnknownPrice: true,
  excludedIds: [],
};

/** Restaurantes que pasan los filtros previos (antes de exclusiones manuales). */
export function applyDrawFilters(list: Restaurant[], f: DrawFilters) {
  return list.filter((r) => {
    if (!matchesCategories(r, f.categories)) return false;
    if (f.maxBudget !== null) {
      if (r.pricePerPerson === null) return f.includeUnknownPrice;
      if (r.pricePerPerson > f.maxBudget) return false;
    }
    return true;
  });
}

export function finalCandidates(list: Restaurant[], f: DrawFilters) {
  return applyDrawFilters(list, f).filter((r) => !f.excludedIds.includes(r.id));
}
