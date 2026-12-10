/**
 * Planes por hacer del grupo (Supabase: tabla plans). Cualquiera con el código del grupo
 * puede añadir, editar, apuntarse o marcarlos como hechos.
 */
import { createTableStore, deleteRow, insertRow, updateRow } from './groupData';

export interface Plan {
  id: string;
  title: string;
  emoji: string;
  place: string;
  lat: number | null;
  lng: number | null;
  plan_date: string | null; // YYYY-MM-DD
  link: string;
  note: string;
  people: string[];
  done: boolean;
  done_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type PlanDraft = Pick<Plan, 'title' | 'emoji' | 'place' | 'lat' | 'lng' | 'plan_date' | 'link' | 'note'>;

export const PLAN_KINDS = [
  { emoji: '🏞️', label: 'Excursión' },
  { emoji: '✈️', label: 'Viaje' },
  { emoji: '🎤', label: 'Concierto' },
  { emoji: '🎉', label: 'Fiesta' },
  { emoji: '🍽️', label: 'Comida' },
  { emoji: '🏛️', label: 'Visita' },
  { emoji: '⚽', label: 'Deporte' },
  { emoji: '🎭', label: 'Espectáculo' },
  { emoji: '🏖️', label: 'Playa' },
  { emoji: '⛰️', label: 'Monte' },
  { emoji: '🎢', label: 'Parque' },
  { emoji: '📍', label: 'Otro' },
];

const GUESSES: [RegExp, string][] = [
  [/concierto|festival|gira|tour|live|directo|rumore|actuaci/i, '🎤'],
  [/monasterio|museo|catedral|castillo|iglesia|palacio|prisi[oó]n|c[aá]rcel|modelo|templo|ruinas|exposici|visita/i, '🏛️'],
  [/playa|cala|costa|mar\b/i, '🏖️'],
  [/mirador|monte|pico|moncayo|pirineo|ruta|senderismo|cumbre|sierra|ibón|ibon/i, '⛰️'],
  [/viaje|vuelo|escapada|finde en|semana en|isla|par[ií]s|londres|roma|lisboa|oporto/i, '✈️'],
  [/fiesta|discoteca|cumple|boda|despedida|nochevieja|verbena|fiestas/i, '🎉'],
  [/restaurante|cena|comida|comer|cenar|vermut|bar\b|tapas|asador|sidrer/i, '🍽️'],
  [/partido|f[uú]tbol|p[aá]del|tenis|esqu[ií]|surf|kayak|rafting|karting|estadio/i, '⚽'],
  [/teatro|musical|mon[oó]logo|circo|espect[aá]culo|cine/i, '🎭'],
  [/parque de atracciones|port aventura|warner|parque acu[aá]tico|aquapark|zoo/i, '🎢'],
  [/excursi[oó]n|naturaleza|cascada|lago|r[ií]o|bosque|cueva|nacimiento/i, '🏞️'],
];

/** Tipo de plan sugerido a partir del nombre («Concierto de…» → 🎤). null si no hay pista. */
export function guessPlanEmoji(text: string): string | null {
  return GUESSES.find(([re]) => re.test(text))?.[1] ?? null;
}

export const plansStore = createTableStore<Plan>('plans', 'select=*');

// ---------- Fechas ----------
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export { todayISO };

/** Días desde hoy hasta la fecha (negativo si ya pasó). */
export function daysUntil(date: string, today = todayISO()): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export function countdown(date: string, today = todayISO()): string {
  const d = daysUntil(date, today);
  if (d === 0) return '¡Hoy!';
  if (d === 1) return 'Mañana';
  if (d > 1) return `Faltan ${d} días`;
  if (d === -1) return 'Fue ayer';
  return `Hace ${-d} días`;
}

export function formatPlanDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const s = dt.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', ...(y !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  return s.replace(/\./g, '');
}

/** Por hacer: primero los que tienen fecha (más cercana antes), luego los demás (más nuevos antes). Hechos: más recientes antes. */
export function sortPlans(list: Plan[]): Plan[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done) return (b.done_at ?? b.updated_at).localeCompare(a.done_at ?? a.updated_at);
    if (a.plan_date && b.plan_date) return a.plan_date.localeCompare(b.plan_date);
    if (a.plan_date) return -1;
    if (b.plan_date) return 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

/** El próximo plan con fecha (hoy o futuro) que no esté hecho. */
export function nextPlan(list: Plan[], today = todayISO()): Plan | undefined {
  return sortPlans(list.filter((p) => !p.done && p.plan_date && p.plan_date >= today))[0];
}

// ---------- Escrituras ----------
const clean = (d: PlanDraft) => ({
  title: d.title.trim().slice(0, 80),
  emoji: d.emoji || '📍',
  place: d.place.trim().slice(0, 200),
  lat: d.lat,
  lng: d.lng,
  plan_date: d.plan_date || null,
  link: normalizeLink(d.link),
  note: d.note.trim().slice(0, 500),
});

export function normalizeLink(link: string): string {
  const l = link.trim().slice(0, 500);
  if (!l) return '';
  return /^https?:\/\//i.test(l) ? l : `https://${l}`;
}

export async function createPlan(d: PlanDraft, author: string): Promise<Plan> {
  const row = await insertRow<Plan>('plans', { ...clean(d), people: author ? [author] : [], created_by: author });
  plansStore.put(row);
  return row;
}

export async function updatePlan(id: string, patch: Partial<Plan>): Promise<Plan> {
  const row = await updateRow<Plan>('plans', id, patch);
  plansStore.put(row);
  return row;
}

export const savePlan = (id: string, d: PlanDraft) => updatePlan(id, clean(d));

export async function toggleJoin(plan: Plan, name: string): Promise<Plan> {
  await plansStore.load();
  const fresh = plansStore.get().rows.find((p) => p.id === plan.id) ?? plan;
  const people = fresh.people.includes(name) ? fresh.people.filter((p) => p !== name) : [...fresh.people, name];
  return updatePlan(plan.id, { people });
}

export const markDone = (plan: Plan, done: boolean) => updatePlan(plan.id, { done, done_at: done ? (plan.plan_date && plan.plan_date <= todayISO() ? plan.plan_date : todayISO()) : null });

export async function deletePlan(id: string): Promise<void> {
  await deleteRow('plans', id);
  plansStore.drop((p) => p.id === id);
}

// ---------- Mapa ----------
export const mapsUrl = (p: Pick<Plan, 'lat' | 'lng' | 'place' | 'title'>) =>
  p.lat != null && p.lng != null
    ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.place || p.title)}`;

export interface GeoResult {
  name: string;
  detail: string;
  lat: number;
  lng: number;
}

/** Busca un sitio por nombre en OpenStreetMap (Nominatim). Solo al pulsar «Buscar», nunca al teclear. */
export async function geocode(q: string): Promise<GeoResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&q=${encodeURIComponent(q.trim())}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new Error('Sin conexión para buscar el sitio');
  }
  if (!res.ok) throw new Error('El buscador de mapas no responde, prueba en un rato');
  const data = (await res.json()) as { name?: string; display_name: string; lat: string; lon: string }[];
  return data.map((r) => {
    const parts = r.display_name.split(', ');
    const name = r.name || parts[0];
    return { name, detail: parts.filter((x) => x !== name).slice(0, 3).join(', '), lat: Number(r.lat), lng: Number(r.lon) };
  });
}

/** Centro por defecto: Zaragoza. */
export const HOME: [number, number] = [41.6488, -0.8891];
