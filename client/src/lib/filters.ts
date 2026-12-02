import type { CategoryKey, Restaurant, Visit } from '../types';

export type SortKey = 'name' | 'rating' | 'price' | 'lastVisit';

export const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: 'rating', label: 'Valoración' },
  { key: 'price', label: 'Precio' },
  { key: 'name', label: 'Nombre' },
  { key: 'lastVisit', label: 'Última visita' },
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
  const nullsLast = (a: number | null, b: number | null, dir: 1 | -1) => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return (a - b) * dir;
  };
  const sorted = list.slice();
  switch (key) {
    case 'name':
      return sorted.sort(byName);
    case 'rating':
      return sorted.sort((a, b) => nullsLast(a.avgRating, b.avgRating, -1) || b.reviewCount - a.reviewCount || byName(a, b));
    case 'price':
      return sorted.sort((a, b) => nullsLast(a.pricePerPerson, b.pricePerPerson, 1) || byName(a, b));
    case 'lastVisit':
      return sorted.sort(
        (a, b) =>
          nullsLast(a.lastVisitAt ? Date.parse(a.lastVisitAt) : null, b.lastVisitAt ? Date.parse(b.lastVisitAt) : null, -1) ||
          byName(a, b),
      );
  }
}

export interface DrawFilters {
  categories: CategoryKey[];
  /** Presupuesto máximo por persona; null = sin límite. */
  maxBudget: number | null;
  /** Si hay presupuesto, ¿incluir los que no tienen precio? */
  includeUnknownPrice: boolean;
  /** Excluir los N últimos restaurantes visitados (0 = no excluir). */
  excludeRecent: number;
  excludedIds: string[];
}

export const DEFAULT_DRAW_FILTERS: DrawFilters = {
  categories: [],
  maxBudget: null,
  includeUnknownPrice: true,
  excludeRecent: 0,
  excludedIds: [],
};

/** IDs de los últimos N restaurantes distintos visitados (visitas ordenadas de más reciente a más antigua). */
export function recentRestaurantIds(visits: Visit[], n: number): string[] {
  const out: string[] = [];
  const sorted = visits.slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const v of sorted) {
    if (out.length >= n) break;
    if (!out.includes(v.restaurant)) out.push(v.restaurant);
  }
  return out;
}

/** Restaurantes que pasan los filtros previos (antes de exclusiones manuales). */
export function applyDrawFilters(list: Restaurant[], f: DrawFilters, visits: Visit[]) {
  const recent = f.excludeRecent > 0 ? recentRestaurantIds(visits, f.excludeRecent) : [];
  return list.filter((r) => {
    if (!matchesCategories(r, f.categories)) return false;
    if (f.maxBudget !== null) {
      if (r.pricePerPerson === null) {
        if (!f.includeUnknownPrice) return false;
      } else if (r.pricePerPerson > f.maxBudget) return false;
    }
    if (recent.includes(r.id)) return false;
    return true;
  });
}

export function finalCandidates(list: Restaurant[], f: DrawFilters, visits: Visit[]) {
  return applyDrawFilters(list, f, visits).filter((r) => !f.excludedIds.includes(r.id));
}
