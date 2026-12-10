/**
 * Cuentas tipo Tricount. Todo en céntimos (enteros) para que cuadre siempre al céntimo.
 *
 * Cada gasto guarda lo que le toca a cada uno (`shares`). Así, si a mitad de la cena se suma
 * alguien, los gastos anteriores no le afectan y los nuevos se reparten también con él.
 */

export type Shares = Record<string, number>;

export interface Expense {
  id: string;
  tab_id: string;
  title: string;
  amount_cents: number;
  payer: string;
  shares: Shares;
  kind: 'expense' | 'transfer';
  spent_at: string;
  created_by: string;
  created_at: string;
}

export interface Tab {
  id: string;
  name: string;
  emoji: string;
  members: string[];
  archived: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Transfer {
  from: string;
  to: string;
  cents: number;
}

/** "12,5" · "12.50" · "1.234,56" · "12€" → 1250 / 123456 céntimos. null si no es válido. */
export function parseMoney(input: string): number | null {
  let s = input.replace(/[€\s]/g, '');
  if (!s) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // El último separador es el decimal; el otro, de miles.
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = s.replace(',', '.');
  } else if (lastDot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ''); // 1.234 → miles
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return Number.isFinite(cents) ? cents : null;
}

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
/** 1250 → "12,50 €". */
export const formatMoney = (cents: number) => eur.format(cents / 100);
/** 1250 → "12,50" (para rellenar inputs). */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

/**
 * Reparte a partes iguales. Los céntimos sueltos van, uno a uno, a los primeros de la lista
 * (10 € entre 3 → 3,34 · 3,33 · 3,33).
 */
export function splitEqual(amountCents: number, names: readonly string[]): Shares {
  if (!names.length) return {};
  const base = Math.floor(amountCents / names.length);
  let rest = amountCents - base * names.length;
  const out: Shares = {};
  for (const n of names) {
    out[n] = base + (rest > 0 ? 1 : 0);
    if (rest > 0) rest--;
  }
  return out;
}

/** Reparte por partes (p. ej. alguien que ha pedido doble = 2 partes). */
export function splitWeighted(amountCents: number, weights: Readonly<Record<string, number>>): Shares {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (!total) return {};
  const out: Shares = {};
  let assigned = 0;
  const remainders: { n: string; r: number }[] = [];
  for (const [n, w] of entries) {
    const exact = (amountCents * w) / total;
    out[n] = Math.floor(exact);
    assigned += out[n];
    remainders.push({ n, r: exact - out[n] });
  }
  remainders.sort((a, b) => b.r - a.r);
  for (let i = 0; i < amountCents - assigned; i++) out[remainders[i % remainders.length].n] += 1;
  return out;
}

export const sumShares = (s: Shares) => Object.values(s).reduce((a, b) => a + b, 0);

/** Saldo de cada uno: lo que ha pagado − lo que le toca. Positivo = le deben; negativo = debe. */
export function balances(members: readonly string[], expenses: readonly Expense[]): Map<string, number> {
  const out = new Map<string, number>(members.map((m) => [m, 0]));
  for (const e of expenses) {
    out.set(e.payer, (out.get(e.payer) ?? 0) + e.amount_cents);
    for (const [n, c] of Object.entries(e.shares)) out.set(n, (out.get(n) ?? 0) - c);
  }
  return out;
}

/** Lo que ha consumido cada uno (sin contar los pagos entre amigos). */
export function spentBy(expenses: readonly Expense[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of expenses) {
    if (e.kind !== 'expense') continue;
    for (const [n, c] of Object.entries(e.shares)) out.set(n, (out.get(n) ?? 0) + c);
  }
  return out;
}

/**
 * Quién paga a quién para quedar en paz, con el mínimo de pagos razonable:
 * el que más debe paga al que más le deben, y se repite.
 */
export function settle(bal: ReadonlyMap<string, number>): Transfer[] {
  const debtors = [...bal].filter(([, v]) => v < 0).map(([n, v]) => ({ n, v: -v }));
  const creditors = [...bal].filter(([, v]) => v > 0).map(([n, v]) => ({ n, v }));
  const byAmount = (a: { n: string; v: number }, b: { n: string; v: number }) => b.v - a.v || a.n.localeCompare(b.n, 'es');
  const out: Transfer[] = [];
  debtors.sort(byAmount);
  creditors.sort(byAmount);
  while (debtors.length && creditors.length) {
    const d = debtors[0];
    const c = creditors[0];
    const cents = Math.min(d.v, c.v);
    if (cents > 0) out.push({ from: d.n, to: c.n, cents });
    d.v -= cents;
    c.v -= cents;
    if (d.v === 0) debtors.shift();
    if (c.v === 0) creditors.shift();
    debtors.sort(byAmount);
    creditors.sort(byAmount);
  }
  return out;
}
