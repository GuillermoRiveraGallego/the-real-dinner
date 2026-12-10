import { describe, expect, it } from 'vitest';
import { countdown, daysUntil, guessPlanEmoji, nextPlan, normalizeLink, sortPlans, type Plan } from './plans';

const plan = (o: Partial<Plan>): Plan => ({
  id: Math.random().toString(36),
  title: 'x',
  emoji: '📍',
  place: '',
  lat: null,
  lng: null,
  plan_date: null,
  link: '',
  note: '',
  people: [],
  done: false,
  done_at: null,
  created_by: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...o,
});

describe('planes', () => {
  it('días y cuenta atrás', () => {
    expect(daysUntil('2026-12-25', '2026-12-10')).toBe(15);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
    expect(countdown('2026-12-10', '2026-12-10')).toBe('¡Hoy!');
    expect(countdown('2026-12-11', '2026-12-10')).toBe('Mañana');
    expect(countdown('2026-12-20', '2026-12-10')).toBe('Faltan 10 días');
    expect(countdown('2026-12-05', '2026-12-10')).toBe('Hace 5 días');
  });

  it('orden: con fecha primero, luego sin fecha (nuevos antes), hechos al final', () => {
    const a = plan({ title: 'sin fecha viejo', created_at: '2026-01-01T00:00:00Z' });
    const b = plan({ title: 'sin fecha nuevo', created_at: '2026-06-01T00:00:00Z' });
    const c = plan({ title: 'marzo', plan_date: '2027-03-01' });
    const d = plan({ title: 'enero', plan_date: '2027-01-15' });
    const e = plan({ title: 'hecho', done: true, done_at: '2026-11-01' });
    expect(sortPlans([a, e, c, b, d]).map((p) => p.title)).toEqual(['enero', 'marzo', 'sin fecha nuevo', 'sin fecha viejo', 'hecho']);
  });

  it('próximo plan ignora pasados y hechos', () => {
    const list = [plan({ title: 'pasado', plan_date: '2026-12-01' }), plan({ title: 'hecho', plan_date: '2026-12-12', done: true }), plan({ title: 'este', plan_date: '2026-12-20' })];
    expect(nextPlan(list, '2026-12-10')?.title).toBe('este');
  });

  it('enlaces sin https', () => {
    expect(normalizeLink('entradas.com/ice-cube')).toBe('https://entradas.com/ice-cube');
    expect(normalizeLink('http://a.es')).toBe('http://a.es');
    expect(normalizeLink('  ')).toBe('');
  });

  it('sugiere el tipo por el nombre', () => {
    expect(guessPlanEmoji('La modelo de Barcelona')).toBe('🏛️');
    expect(guessPlanEmoji('Monasterio de Veruela')).toBe('🏛️');
    expect(guessPlanEmoji('Mirador del Moncayo')).toBe('⛰️');
    expect(guessPlanEmoji('Ice Cube en el Rumore')).toBe('🎤');
    expect(guessPlanEmoji('Panillo templo budista')).toBe('🏛️');
    expect(guessPlanEmoji('Escapada a Lisboa')).toBe('✈️');
    expect(guessPlanEmoji('Marta')).toBeNull();
    expect(guessPlanEmoji('Cena en el Tubo')).toBe('🍽️');
    expect(guessPlanEmoji('Barbacoa')).toBeNull();
  });
});
