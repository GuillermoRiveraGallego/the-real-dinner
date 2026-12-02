/**
 * Acceso mínimo a la API REST de Supabase (PostgREST) con fetch, sin dependencias.
 * Usa la clave pública (publishable/anon); lo que se puede hacer lo limitan las reglas RLS
 * y las funciones de supabase/*.sql.
 */
import { SUPABASE_KEY, SUPABASE_URL } from '../config';

export const SUPABASE_ENABLED = !!(SUPABASE_URL && SUPABASE_KEY);

const base = () => `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1`;

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: SUPABASE_KEY, ...extra };
  // Las claves "anon" antiguas son JWT y van también como Bearer; las "sb_publishable_" no.
  if (SUPABASE_KEY.startsWith('eyJ')) h.Authorization = `Bearer ${SUPABASE_KEY}`;
  return h;
}

/** Traduce los errores de Postgres/PostgREST a mensajes para el grupo. */
export function friendlyError(status: number, body: { message?: string; code?: string } | null): string {
  const msg = body?.message ?? '';
  const code = body?.code ?? '';
  if (/Código incorrecto/i.test(msg) || code === '28000') return 'Código incorrecto';
  if (code === '23505' || /duplicate key/i.test(msg)) return 'Ya existe un restaurante con ese nombre';
  if (code === '23514' || /check constraint/i.test(msg)) return 'Hay algún dato no válido';
  if (code === 'P0002' || /ya no existe/i.test(msg)) return 'Ese restaurante ya no existe';
  if (code === 'PGRST202' || code === 'PGRST205') return 'Falta configurar Supabase (ejecuta los SQL de la carpeta supabase/)';
  return `Supabase respondió ${status}${msg ? `: ${msg}` : ''}`;
}

export class SupabaseError extends Error {}

async function request<T>(path: string, init: RequestInit, offlineMsg: string): Promise<T> {
  const isWrite = init.method !== 'GET';
  if (isWrite && typeof navigator !== 'undefined' && navigator.onLine === false) throw new SupabaseError(offlineMsg);
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, init);
  } catch {
    throw new SupabaseError(offlineMsg);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* sin cuerpo */
  }
  if (!res.ok) throw new SupabaseError(friendlyError(res.status, body as { message?: string; code?: string } | null));
  return body as T;
}

export function select<T>(table: string, query: string): Promise<T> {
  return request<T>(`/${table}?${query}`, { method: 'GET', headers: headers() }, 'No se pudo conectar (¿sin conexión?)');
}

export function insert<T>(table: string, row: unknown, offlineMsg: string): Promise<T> {
  return request<T>(
    `/${table}`,
    { method: 'POST', headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=representation' }), body: JSON.stringify(row) },
    offlineMsg,
  );
}

export function rpc<T>(fn: string, args: Record<string, unknown>, offlineMsg: string): Promise<T> {
  return request<T>(`/rpc/${fn}`, { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(args) }, offlineMsg);
}
