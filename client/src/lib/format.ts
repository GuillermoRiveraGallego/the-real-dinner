const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const longFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFmt = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const monthShortFmt = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const rtf = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' });

export const formatDate = (iso: string | Date) => dateFmt.format(new Date(iso));
export const formatShortDate = (iso: string | Date) => shortFmt.format(new Date(iso));
export const formatLongDate = (iso: string | Date) => longFmt.format(new Date(iso));
export const formatMonth = (iso: string | Date) => {
  const s = monthFmt.format(new Date(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const formatMonthShort = (yyyyMm: string) => monthShortFmt.format(new Date(`${yyyyMm}-15T12:00:00`)).replace('.', '');

export function formatRelative(iso: string | Date): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(new Date())) / 86_400_000);
  if (Math.abs(days) < 7) return rtf.format(days, 'day');
  if (Math.abs(days) < 35) return rtf.format(Math.round(days / 7), 'week');
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), 'month');
  return rtf.format(Math.round(days / 365), 'year');
}

export const formatPrice = (p: number | null) => (p === null ? null : `${Number.isInteger(p) ? p : p.toFixed(2)} €`);

export const priceLevel = (p: number | null) => (p === null ? null : p < 12 ? '€' : p < 22 ? '€€' : p < 35 ? '€€€' : '€€€€');

/** "YYYY-MM-DD" en hora local, para <input type="date">. */
export function toDateInput(d: Date | string = new Date()): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Convierte "YYYY-MM-DD" a ISO a las 21:00 locales (hora típica de cena). */
export function fromDateInput(v: string): string {
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d, 21, 0, 0).toISOString();
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

const AVATAR_COLORS = ['#FF5C1A', '#3B82F6', '#22C55E', '#FF3D7F', '#EAB308', '#8B5CF6', '#06B6D4', '#F43F5E', '#14B8A6', '#F97316'];
export function colorForName(name: string) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function mapsSearchUrl(name: string, address: string) {
  const q = [name, address, 'Zaragoza'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
