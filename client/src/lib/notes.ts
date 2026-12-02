/**
 * Comentarios y valoraciones del grupo, guardados en Supabase.
 * Se usa directamente la API REST de Supabase (PostgREST) con fetch: sin dependencias extra.
 */
import { useSyncExternalStore } from 'react';
import { insert, select, SUPABASE_ENABLED } from './supabase';

export interface Note {
  id: string;
  restaurant_id: string;
  author: string;
  body: string;
  rating: number | null;
  created_at: string;
}

export interface NoteDraft {
  restaurant_id: string;
  author: string;
  body: string;
  rating: number | null;
}

export const NOTES_ENABLED = SUPABASE_ENABLED;

export const LIMITS = { author: 40, body: 500 };

// ---------- Funciones puras ----------

/** Limpia y valida un borrador. Devuelve el texto del error o null si es válido. */
export function validateDraft(d: NoteDraft): string | null {
  if (!d.author.trim()) return 'Dinos quién eres';
  if (d.author.trim().length > LIMITS.author) return `El nombre admite ${LIMITS.author} caracteres como máximo`;
  if (d.body.length > LIMITS.body) return `El comentario admite ${LIMITS.body} caracteres como máximo`;
  if (d.rating !== null && !(Number.isInteger(d.rating) && d.rating >= 1 && d.rating <= 5)) return 'La valoración va de 1 a 5 estrellas';
  if (d.rating === null && !d.body.trim()) return 'Escribe algo o pon estrellas';
  return null;
}

export function cleanDraft(d: NoteDraft): NoteDraft {
  return { restaurant_id: d.restaurant_id, author: d.author.trim(), body: d.body.trim(), rating: d.rating };
}

export interface RatingSummary {
  /** Media de las valoraciones con estrellas (null si no hay). */
  avg: number | null;
  ratingCount: number;
  noteCount: number;
}

/**
 * Resumen por restaurante. Si alguien valora varias veces el mismo sitio, cuenta solo su
 * última valoración (así nadie infla la media repitiendo).
 */
export function summarize(notes: readonly Note[]): Map<string, RatingSummary> {
  const latestByAuthor = new Map<string, Note>(); // `${restaurant}|${autor}` → última nota con estrellas
  const counts = new Map<string, number>();
  for (const n of notes) {
    counts.set(n.restaurant_id, (counts.get(n.restaurant_id) ?? 0) + 1);
    if (n.rating === null) continue;
    const key = `${n.restaurant_id}|${n.author.trim().toLowerCase()}`;
    const prev = latestByAuthor.get(key);
    if (!prev || prev.created_at < n.created_at) latestByAuthor.set(key, n);
  }
  const sums = new Map<string, { total: number; count: number }>();
  for (const n of latestByAuthor.values()) {
    const s = sums.get(n.restaurant_id) ?? { total: 0, count: 0 };
    s.total += n.rating!;
    s.count += 1;
    sums.set(n.restaurant_id, s);
  }
  const out = new Map<string, RatingSummary>();
  for (const [id, noteCount] of counts) {
    const s = sums.get(id);
    out.set(id, { avg: s ? Math.round((s.total / s.count) * 10) / 10 : null, ratingCount: s?.count ?? 0, noteCount });
  }
  return out;
}

// ---------- API ----------

export function fetchNotes(): Promise<Note[]> {
  return select<Note[]>('notes', 'select=id,restaurant_id,author,body,rating,created_at&order=created_at.desc&limit=2000');
}

export async function insertNote(draft: NoteDraft): Promise<Note> {
  const rows = await insert<Note[]>('notes', cleanDraft(draft), 'Sin conexión: el comentario NO se ha guardado.');
  return rows[0];
}

// ---------- Store compartido (una sola descarga para toda la app) ----------

interface State {
  status: 'disabled' | 'idle' | 'loading' | 'ready' | 'error';
  notes: Note[];
  error: string | null;
  summary: Map<string, RatingSummary>;
}

let state: State = { status: NOTES_ENABLED ? 'idle' : 'disabled', notes: [], error: null, summary: new Map() };
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  if (next.notes) state.summary = summarize(state.notes);
  listeners.forEach((l) => l());
};

let inflight: Promise<void> | null = null;
export function loadNotes(): Promise<void> {
  if (!NOTES_ENABLED) return Promise.resolve();
  if (inflight) return inflight;
  if (state.status !== 'ready') emit({ status: 'loading', error: null });
  inflight = fetchNotes()
    .then((notes) => emit({ status: 'ready', notes, error: null }))
    .catch((e: Error) => emit({ status: state.notes.length ? 'ready' : 'error', error: e.message }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function addNote(draft: NoteDraft): Promise<Note> {
  const err = validateDraft(draft);
  if (err) throw new Error(err);
  const note = await insertNote(draft);
  emit({ notes: [note, ...state.notes] });
  return note;
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1 && NOTES_ENABLED) {
    if (state.status === 'idle') void loadNotes();
    // Al volver a la app, trae los comentarios nuevos del resto del grupo.
    const onVisible = () => document.visibilityState === 'visible' && void loadNotes();
    document.addEventListener('visibilitychange', onVisible);
    cleanup = () => document.removeEventListener('visibilitychange', onVisible);
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) cleanup?.();
  };
}
let cleanup: (() => void) | undefined;

export function useNotes() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
