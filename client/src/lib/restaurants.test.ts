import { describe, expect, it } from 'vitest';
import { RESTAURANTS } from '../data/restaurants';
import { ALL_RESTAURANTS, normalizeRestaurants, slugify } from './restaurants';
import { CATEGORY_MAP } from './categories';
import { applyDrawFilters, DEFAULT_DRAW_FILTERS, finalCandidates, sortRestaurants } from './filters';

describe('src/data/restaurants.ts (el archivo que editáis a mano)', () => {
  it('cada restaurante tiene nombre', () => {
    for (const r of RESTAURANTS) expect(r.name.trim(), JSON.stringify(r)).not.toBe('');
  });

  it('no hay nombres repetidos', () => {
    const slugs = RESTAURANTS.map((r) => slugify(r.name));
    const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    expect(dupes, `Repetidos: ${dupes.join(', ')}`).toEqual([]);
  });

  it('las categorías existen', () => {
    for (const r of RESTAURANTS) {
      for (const c of r.categories) expect(c in CATEGORY_MAP, `«${c}» en ${r.name} no es una categoría válida`).toBe(true);
    }
  });

  it('precios razonables y enlaces/imágenes válidos', () => {
    for (const r of RESTAURANTS) {
      if (r.price !== undefined) expect(r.price, `Precio de ${r.name}`).toBeGreaterThanOrEqual(0);
      if (r.price !== undefined) expect(r.price, `Precio de ${r.name}`).toBeLessThan(500);
      if (r.mapsUrl) expect(r.mapsUrl, `mapsUrl de ${r.name} debe empezar por https://`).toMatch(/^https:\/\//);
      if (r.image) expect(r.image, `image de ${r.name}: URL https o ruta 'restaurants/…'`).toMatch(/^(https:\/\/|restaurants\/)/);
    }
  });
});

describe('normalización', () => {
  it('genera ids estables y únicos', () => {
    const list = normalizeRestaurants([
      { name: 'Viña de Tito', categories: ['bocadillos'] },
      { name: 'viña de tito', categories: [] },
    ]);
    expect(list.map((r) => r.id)).toEqual(['vina-de-tito', 'vina-de-tito-2']);
  });

  it('rellena valores por defecto y respeta la base de las imágenes locales', () => {
    const [r] = normalizeRestaurants([{ name: ' X ', categories: ['pizzas', 'pizzas'], image: 'restaurants/x.jpg', mapsUrl: 'http://inseguro' }]);
    expect(r).toMatchObject({ name: 'X', categories: ['pizzas'], pricePerPerson: null, mapsUrl: '', pending: false });
    expect(r.image).toBe(`${import.meta.env.BASE_URL}restaurants/x.jpg`);
  });

  it('ALL_RESTAURANTS contiene todo el archivo', () => {
    expect(ALL_RESTAURANTS).toHaveLength(RESTAURANTS.length);
  });
});

describe('filtros del sorteo', () => {
  const list = normalizeRestaurants([
    { name: 'A', categories: ['pizzas'], price: 10 },
    { name: 'B', categories: ['hamburguesas'], price: 25 },
    { name: 'C', categories: ['pizzas', 'hamburguesas'] },
  ]);

  it('filtra por categoría, presupuesto y exclusiones', () => {
    expect(applyDrawFilters(list, { ...DEFAULT_DRAW_FILTERS, categories: ['pizzas'] }).map((r) => r.name)).toEqual(['A', 'C']);
    expect(applyDrawFilters(list, { ...DEFAULT_DRAW_FILTERS, maxBudget: 15 }).map((r) => r.name)).toEqual(['A', 'C']);
    expect(applyDrawFilters(list, { ...DEFAULT_DRAW_FILTERS, maxBudget: 15, includeUnknownPrice: false }).map((r) => r.name)).toEqual(['A']);
    expect(finalCandidates(list, { ...DEFAULT_DRAW_FILTERS, excludedIds: ['b'] }).map((r) => r.name)).toEqual(['A', 'C']);
  });

  it('ordena por precio con los desconocidos al final', () => {
    expect(sortRestaurants(list, 'price').map((r) => r.name)).toEqual(['A', 'B', 'C']);
  });
});
