import { describe, expect, it } from 'vitest';
import { cleanDraft, summarize, validateDraft, type Note } from './notes';
import { normalizeRestaurants } from './restaurants';
import { sortRestaurants } from './filters';

const note = (p: Partial<Note>): Note => ({
  id: Math.random().toString(36).slice(2),
  restaurant_id: 'goiko',
  author: 'Nacho',
  body: '',
  rating: null,
  created_at: '2026-12-01T20:00:00Z',
  ...p,
});

describe('validación de comentarios', () => {
  const base = { restaurant_id: 'goiko', author: 'Nacho', body: '', rating: null };

  it('exige nombre y texto o estrellas', () => {
    expect(validateDraft({ ...base, body: 'No pidáis las patatas' })).toBeNull();
    expect(validateDraft({ ...base, rating: 4 })).toBeNull();
    expect(validateDraft({ ...base })).toMatch(/Escribe algo o pon estrellas/);
    expect(validateDraft({ ...base, body: '   ' })).toMatch(/Escribe algo/);
    expect(validateDraft({ ...base, author: '  ', body: 'x' })).toMatch(/quién/);
  });

  it('respeta los límites', () => {
    expect(validateDraft({ ...base, body: 'x'.repeat(501) })).toMatch(/500/);
    expect(validateDraft({ ...base, author: 'x'.repeat(41), body: 'x' })).toMatch(/40/);
    expect(validateDraft({ ...base, rating: 6 })).toMatch(/1 a 5/);
    expect(validateDraft({ ...base, rating: 2.5 })).toMatch(/1 a 5/);
  });

  it('limpia espacios', () => {
    expect(cleanDraft({ ...base, author: ' Nacho ', body: '  hola  ' })).toEqual({ ...base, author: 'Nacho', body: 'hola' });
  });
});

describe('resumen de valoraciones', () => {
  it('media por restaurante y nº de comentarios', () => {
    const s = summarize([
      note({ author: 'Nacho', rating: 4 }),
      note({ author: 'Ana', rating: 5, body: 'Top' }),
      note({ author: 'Luis', body: 'No pidáis las patatas' }),
      note({ restaurant_id: 'nola', author: 'Ana', rating: 3 }),
    ]);
    expect(s.get('goiko')).toEqual({ avg: 4.5, ratingCount: 2, noteCount: 3 });
    expect(s.get('nola')).toEqual({ avg: 3, ratingCount: 1, noteCount: 1 });
    expect(s.get('dalay')).toBeUndefined();
  });

  it('si alguien valora varias veces, solo cuenta su última nota', () => {
    const s = summarize([
      note({ author: 'Nacho', rating: 1, created_at: '2026-11-01T20:00:00Z' }),
      note({ author: 'nacho ', rating: 5, created_at: '2026-12-01T20:00:00Z' }),
      note({ author: 'Ana', rating: 3 }),
    ]);
    expect(s.get('goiko')).toEqual({ avg: 4, ratingCount: 2, noteCount: 3 });
  });

  it('comentarios sin estrellas no tienen media', () => {
    expect(summarize([note({ body: 'hola' })]).get('goiko')).toEqual({ avg: null, ratingCount: 0, noteCount: 1 });
  });
});

describe('orden por valoración', () => {
  it('mejor valorados primero y sin valorar al final', () => {
    const list = normalizeRestaurants([
      { name: 'A', categories: [] },
      { name: 'B', categories: [] },
      { name: 'C', categories: [] },
    ]);
    const ratings = new Map<string, number | null>([
      ['a', 3],
      ['b', null],
      ['c', 4.5],
    ]);
    expect(sortRestaurants(list, 'rating', ratings).map((r) => r.name)).toEqual(['C', 'A', 'B']);
  });
});
