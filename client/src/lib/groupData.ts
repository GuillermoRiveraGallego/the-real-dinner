/**
 * Datos compartidos del grupo (cuentas, porras, rankings) en Supabase.
 * - Leer: libre.
 * - Escribir: se manda el código del grupo en la cabecera `x-group-code` y lo comprueban
 *   las reglas RLS de supabase/group.sql.
 * Cada tabla tiene un store en memoria (con copia en el móvil para arrancar al instante)
 * que se refresca al volver a la app y cada cierto tiempo mientras se está mirando.
 */
import { useSyncExternalStore } from 'react';
import { rest, select, SUPABASE_ENABLED } from './supabase';
import { forgetCode, getSavedCode } from './restaurants';
import { storage } from './storage';

export const GROUP_ENABLED = SUPABASE_ENABLED;

export type Status = 'disabled' | 'loading' | 'ready' | 'error';
export interface TableState<T> {
  status: Status;
  rows: T[];
  error: string | null;
}

export interface TableStore<T extends { id: string }> {
  use: () => TableState<T>;
  load: () => Promise<void>;
  get: () => TableState<T>;
  /** Cambios locales tras escribir (sin esperar a recargar). */
  put: (row: T) => void;
  drop: (pred: (row: T) => boolean) => void;
}

const REFRESH_MS = 25_000;

export function createTableStore<T extends { id: string }>(table: string, query: string, sort?: (a: T, b: T) => number): TableStore<T> {
  const cacheKey = `dc:cache:${table}`;
  const cached = GROUP_ENABLED ? storage.get<T[] | null>(cacheKey, null) : null;
  let state: TableState<T> = {
    status: GROUP_ENABLED ? 'loading' : 'disabled',
    rows: Array.isArray(cached) ? cached : [],
    error: null,
  };
  const listeners = new Set<() => void>();

  const emit = (next: Partial<TableState<T>>) => {
    state = { ...state, ...next };
    if (next.rows) {
      state.rows = sort ? [...next.rows].sort(sort) : next.rows;
      storage.set(cacheKey, state.rows);
    }
    listeners.forEach((l) => l());
  };

  let inflight: Promise<void> | null = null;
  const load = () => {
    if (!GROUP_ENABLED) return Promise.resolve();
    if (inflight) return inflight;
    inflight = select<T[]>(table, query)
      .then((rows) => emit({ status: 'ready', rows, error: null }))
      .catch((e: Error) => emit({ status: 'error', error: e.message }))
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  let cleanup: (() => void) | undefined;
  const subscribe = (l: () => void) => {
    listeners.add(l);
    if (listeners.size === 1 && GROUP_ENABLED) {
      void load();
      const onVisible = () => document.visibilityState === 'visible' && void load();
      const timer = setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
      document.addEventListener('visibilitychange', onVisible);
      cleanup = () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisible);
      };
    }
    return () => {
      listeners.delete(l);
      if (listeners.size === 0) cleanup?.();
    };
  };
  const get = () => state;

  return {
    use: () => useSyncExternalStore(subscribe, get, get),
    load,
    get,
    put: (row) => emit({ rows: [...state.rows.filter((r) => r.id !== row.id), row] }),
    drop: (pred) => emit({ rows: state.rows.filter((r) => !pred(r)) }),
  };
}

// ---------------------------------------------------------------------------
// Escrituras con el código del grupo
// ---------------------------------------------------------------------------
const OFFLINE = 'Sin conexión: NO se ha guardado.';

async function withCode<T>(fn: (headers: Record<string, string>) => Promise<T>): Promise<T> {
  const code = getSavedCode();
  if (!code) throw new Error('Falta el código del grupo');
  try {
    return await fn({ 'x-group-code': code });
  } catch (e) {
    if ((e as Error).message === 'Código incorrecto') forgetCode();
    throw e;
  }
}

export function insertRow<T>(table: string, row: object): Promise<T> {
  return withCode(async (h) => {
    const rows = await rest<T[]>(`/${table}`, 'POST', row, { ...h, Prefer: 'return=representation' }, OFFLINE);
    return rows[0];
  });
}

export function upsertRow<T>(table: string, row: object, onConflict: string): Promise<T> {
  return withCode(async (h) => {
    const rows = await rest<T[]>(`/${table}?on_conflict=${onConflict}`, 'POST', row, { ...h, Prefer: 'return=representation,resolution=merge-duplicates' }, OFFLINE);
    return rows[0];
  });
}

export function updateRow<T>(table: string, id: string, patch: object): Promise<T> {
  return withCode(async (h) => {
    const rows = await rest<T[]>(`/${table}?id=eq.${encodeURIComponent(id)}`, 'PATCH', patch, { ...h, Prefer: 'return=representation' }, OFFLINE);
    // Si RLS rechaza el código, PostgREST no da error: simplemente no actualiza nada.
    if (!rows.length) throw new Error('No se ha guardado: puede que ya no exista o que el código haya cambiado');
    return rows[0];
  });
}

export function deleteRow(table: string, id: string): Promise<void> {
  return withCode(async (h) => {
    const rows = await rest<unknown[]>(`/${table}?id=eq.${encodeURIComponent(id)}`, 'DELETE', undefined, { ...h, Prefer: 'return=representation' }, 'Sin conexión: NO se ha borrado.');
    if (!rows.length) throw new Error('No se ha borrado: puede que ya no exista o que el código haya cambiado');
  });
}
