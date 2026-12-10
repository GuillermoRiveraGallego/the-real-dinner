import { describe, expect, it } from 'vitest';
import { balances, parseMoney, settle, splitEqual, splitWeighted, sumShares, type Expense } from './split';

const exp = (payer: string, amount: number, shares: Record<string, number>, kind: Expense['kind'] = 'expense'): Expense => ({
  id: Math.random().toString(),
  tab_id: 't',
  title: 'x',
  amount_cents: amount,
  payer,
  shares,
  kind,
  spent_at: '',
  created_by: '',
  created_at: '',
});

describe('parseMoney', () => {
  it('entiende comas, puntos y miles', () => {
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('12,5')).toBe(1250);
    expect(parseMoney('12.50')).toBe(1250);
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('1,234.56')).toBe(123456);
    expect(parseMoney('1.234')).toBe(123400);
    expect(parseMoney('7 €')).toBe(700);
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('1,234')).toBeNull();
    expect(parseMoney('')).toBeNull();
  });
});

describe('repartos', () => {
  it('a partes iguales cuadra al céntimo', () => {
    const s = splitEqual(1000, ['a', 'b', 'c']);
    expect(s).toEqual({ a: 334, b: 333, c: 333 });
    expect(sumShares(s)).toBe(1000);
  });
  it('por partes cuadra al céntimo', () => {
    const s = splitWeighted(1001, { a: 2, b: 1, c: 1 });
    expect(sumShares(s)).toBe(1001);
    expect(s.a).toBeGreaterThan(s.b);
  });
});

describe('saldos y liquidación', () => {
  it('alguien que se suma más tarde no paga lo de antes', () => {
    // 10 € entre 5, luego se suma Fer y 12 € entre 6.
    const five = ['a', 'b', 'c', 'd', 'e'];
    const e1 = exp('a', 1000, splitEqual(1000, five));
    const e2 = exp('b', 1200, splitEqual(1200, [...five, 'fer']));
    const bal = balances([...five, 'fer'], [e1, e2]);
    expect(bal.get('fer')).toBe(-200);
    expect([...bal.values()].reduce((x, y) => x + y, 0)).toBe(0);
  });

  it('liquidar deja a todos a cero', () => {
    const e = [exp('a', 3000, splitEqual(3000, ['a', 'b', 'c'])), exp('b', 1500, splitEqual(1500, ['b', 'c']))];
    const bal = balances(['a', 'b', 'c'], e);
    const transfers = settle(bal);
    const after = new Map(bal);
    for (const t of transfers) {
      after.set(t.from, after.get(t.from)! + t.cents);
      after.set(t.to, after.get(t.to)! - t.cents);
    }
    expect([...after.values()].every((v) => v === 0)).toBe(true);
    expect(transfers.length).toBeLessThanOrEqual(2);
  });

  it('un pago entre amigos salda la deuda', () => {
    const e = [exp('a', 2000, { a: 1000, b: 1000 }), exp('b', 1000, { a: 1000 }, 'transfer')];
    expect(settle(balances(['a', 'b'], e))).toEqual([]);
  });
});
