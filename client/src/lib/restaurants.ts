/**
 * Restaurantes.
 * - Con Supabase configurado, la fuente de verdad es la tabla `restaurants` (se edita desde la app
 *   con el código del grupo).
 * - Para arrancar al instante se usa la última copia guardada en el móvil y, si no hay,
 *   la lista de src/data/restaurants.ts (que también es la lista si no hay Supabase).
 */
import { useSyncExternalStore } from 'react';
import { RESTAURANTS } from '../data/restaurants';
import { CATEGORY_MAP } from './categories';
import { CODE_KEY, getSavedCode, rpc, select, SUPABASE_ENABLED } from './supabase';
import { storage } from './storage';
import type { CategoryKey, Restaurant, RestaurantEntry } from '../types';

export const EDITING_ENABLED = SUPABASE_ENABLED;

/** Identificador estable a partir del nombre: "Viña de Tito" → "vina-de-tito". */
export function slugify(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'restaurante'
  );
}

const validCategories = (cats: readonly string[]) => [...new Set(cats)].filter((c): c is CategoryKey => c in CATEGORY_MAP);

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
      categories: validCategories(e.categories),
      neighborhood: e.neighborhood?.trim() ?? '',
      address: e.address?.trim() ?? '',
      pricePerPerson: typeof e.price === 'number' && Number.isFinite(e.price) ? e.price : null,
      mapsUrl: e.mapsUrl && /^https:\/\//i.test(e.mapsUrl) ? e.mapsUrl : '',
      pending: !!e.pending,
      notes: e.notes?.trim() ?? '',
    };
  });
}

/** Fila de la tabla `restaurants` de Supabase. */
export interface RestaurantRow {
  id: string;
  name: string;
  categories: string[] | null;
  neighborhood: string | null;
  address: string | null;
  price: number | string | null;
  maps_url: string | null;
  pending: boolean | null;
  notes: string | null;
  updated_at?: string;
  updated_by?: string;
}

export function fromRow(r: RestaurantRow): Restaurant {
  const price = r.price === null || r.price === '' ? null : Number(r.price);
  return {
    id: r.id,
    name: r.name,
    image: '',
    categories: validCategories(r.categories ?? []),
    neighborhood: r.neighborhood ?? '',
    address: r.address ?? '',
    pricePerPerson: price !== null && Number.isFinite(price) ? price : null,
    mapsUrl: r.maps_url ?? '',
    pending: !!r.pending,
    notes: r.notes ?? '',
  };
}

/** Datos editables de un restaurante (formulario). */
export interface RestaurantDraft {
  name: string;
  categories: CategoryKey[];
  neighborhood: string;
  address: string;
  pricePerPerson: number | null;
  mapsUrl: string;
  pending: boolean;
  notes: string;
}

export function validateRestaurantDraft(d: RestaurantDraft, others: readonly Restaurant[], editingId?: string): Record<string, string> {
  const e: Record<string, string> = {};
  const name = d.name.trim();
  if (!name) e.name = 'Ponle un nombre';
  else if (name.length > 80) e.name = 'Máximo 80 caracteres';
  else if (others.some((r) => r.id !== editingId && r.name.trim().toLowerCase() === name.toLowerCase())) e.name = 'Ya hay un restaurante con ese nombre';
  if (d.pricePerPerson !== null && (!Number.isFinite(d.pricePerPerson) || d.pricePerPerson < 0 || d.pricePerPerson >= 500)) e.price = 'Precio entre 0 y 500 €';
  if (d.mapsUrl.trim() && !/^https:\/\/\S+$/i.test(d.mapsUrl.trim())) e.mapsUrl = 'Pega un enlace que empiece por https://';
  if (d.neighborhood.length > 80) e.neighborhood = 'Máximo 80 caracteres';
  if (d.address.length > 160) e.address = 'Máximo 160 caracteres';
  if (d.notes.length > 1000) e.notes = 'Máximo 1000 caracteres';
  return e;
}

export function toPayload(d: RestaurantDraft) {
  return {
    name: d.name.trim(),
    categories: validCategories(d.categories),
    neighborhood: d.neighborhood.trim(),
    address: d.address.trim(),
    price: d.pricePerPerson,
    maps_url: d.mapsUrl.trim(),
    pending: d.pending,
    notes: d.notes.trim(),
  };
}

const byName = (a: Restaurant, b: Restaurant) => a.name.localeCompare(b.name, 'es');

// ---------------------------------------------------------------------------
// Store compartido
// ---------------------------------------------------------------------------
const CACHE_KEY = 'dc:restaurants-cache';
const FALLBACK = normalizeRestaurants(RESTAURANTS).sort(byName);

interface State {
  status: 'static' | 'loading' | 'ready' | 'error';
  restaurants: Restaurant[];
  error: string | null;
}

function initialState(): State {
  if (!SUPABASE_ENABLED) return { status: 'static', restaurants: FALLBACK, error: null };
  const cached = storage.get<Restaurant[] | null>(CACHE_KEY, null);
  return { status: 'loading', restaurants: Array.isArray(cached) && cached.length ? cached : FALLBACK, error: null };
}

let state: State = initialState();
const listeners = new Set<() => void>();
function emit(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.restaurants) {
    state.restaurants = [...next.restaurants].sort(byName);
    if (SUPABASE_ENABLED) storage.set(CACHE_KEY, state.restaurants);
  }
  listeners.forEach((l) => l());
}

let inflight: Promise<void> | null = null;
export function loadRestaurants(): Promise<void> {
  if (!SUPABASE_ENABLED) return Promise.resolve();
  if (inflight) return inflight;
  inflight = select<RestaurantRow[]>('restaurants', 'select=*&order=name.asc')
    .then((rows) => emit({ status: 'ready', restaurants: rows.map(fromRow), error: null }))
    // Si falla, se sigue mostrando la última copia conocida.
    .catch((e: Error) => emit({ status: 'error', error: e.message }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

let cleanup: (() => void) | undefined;
function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1 && SUPABASE_ENABLED) {
    void loadRestaurants();
    const onVisible = () => document.visibilityState === 'visible' && void loadRestaurants();
    document.addEventListener('visibilitychange', onVisible);
    cleanup = () => document.removeEventListener('visibilitychange', onVisible);
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) cleanup?.();
  };
}

const getState = () => state;

export function useRestaurants() {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useRestaurant(id: string | undefined) {
  const s = useRestaurants();
  return { restaurant: s.restaurants.find((r) => r.id === id), status: s.status };
}

// ---------------------------------------------------------------------------
// Edición protegida con el código del grupo
// ---------------------------------------------------------------------------
export { getSavedCode };
export const forgetCode = () => storage.remove(CODE_KEY);

/** Comprueba el código en Supabase y, si es correcto, lo recuerda en este móvil. */
export async function unlockEditing(code: string): Promise<boolean> {
  const ok = await rpc<boolean>('verify_edit_code', { p_code: code.trim() }, 'Sin conexión: no se puede comprobar el código.');
  if (ok) storage.set(CODE_KEY, code.trim());
  return ok;
}

/** ¿Sigue valiendo el código guardado? null si no se puede comprobar (sin conexión). */
export async function checkSavedCode(): Promise<boolean | null> {
  const code = getSavedCode();
  if (!code) return false;
  try {
    return await rpc<boolean>('verify_edit_code', { p_code: code }, 'offline');
  } catch {
    return null;
  }
}

function requireCode(): string {
  const code = getSavedCode();
  if (!code) throw new Error('Falta el código del grupo');
  return code;
}

async function guarded<T>(fn: (code: string) => Promise<T>): Promise<T> {
  try {
    return await fn(requireCode());
  } catch (e) {
    // Si el código ha cambiado, se olvida para que lo vuelvan a pedir.
    if ((e as Error).message === 'Código incorrecto') forgetCode();
    throw e;
  }
}

export async function createRestaurant(draft: RestaurantDraft, author: string): Promise<Restaurant> {
  const row = await guarded((code) =>
    rpc<RestaurantRow>('save_restaurant', { p_code: code, p_id: slugify(draft.name), p_data: toPayload(draft), p_author: author, p_create: true }, 'Sin conexión: el restaurante NO se ha guardado.'),
  );
  const r = fromRow(row);
  emit({ restaurants: [...state.restaurants.filter((x) => x.id !== r.id), r] });
  return r;
}

export async function updateRestaurant(id: string, draft: RestaurantDraft, author: string): Promise<Restaurant> {
  const row = await guarded((code) =>
    rpc<RestaurantRow>('save_restaurant', { p_code: code, p_id: id, p_data: toPayload(draft), p_author: author, p_create: false }, 'Sin conexión: los cambios NO se han guardado.'),
  );
  const r = fromRow(row);
  emit({ restaurants: state.restaurants.map((x) => (x.id === id ? r : x)) });
  return r;
}

export async function removeRestaurant(id: string, author: string): Promise<void> {
  await guarded((code) => rpc<boolean>('delete_restaurant', { p_code: code, p_id: id, p_author: author }, 'Sin conexión: NO se ha borrado.'));
  emit({ restaurants: state.restaurants.filter((x) => x.id !== id) });
}
