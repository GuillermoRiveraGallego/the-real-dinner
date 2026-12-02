const rtf = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' });

/** "hoy", "ayer", "hace 3 días", "hace 2 semanas"… */
export function formatRelative(iso: string | Date, now = new Date()): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86_400_000);
  if (Math.abs(days) < 7) return rtf.format(days, 'day');
  if (Math.abs(days) < 35) return rtf.format(Math.round(days / 7), 'week');
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), 'month');
  return rtf.format(Math.round(days / 365), 'year');
}

const priceFmt = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const priceFmtCents = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 15 → "15 €", 14.5 → "14,50 €". */
export const formatPrice = (p: number | null) => (p === null ? null : `${(Number.isInteger(p) ? priceFmt : priceFmtCents).format(p)} €`);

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
