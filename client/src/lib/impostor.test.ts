import { describe, expect, it } from 'vitest';
import { CATEGORIES, checkOutcome, deal, DEFAULT_SETTINGS, maxImpostors } from './impostor';

const players = ['Ana', 'Bea', 'Carlos', 'Dani', 'Eva'];

describe('impostor', () => {
  it('reparte impostores y un orden con todos', () => {
    for (let i = 0; i < 50; i++) {
      const d = deal({ ...DEFAULT_SETTINGS, players, impostors: 2 }, CATEGORIES);
      expect(d.impostors).toHaveLength(2);
      expect([...d.order].sort()).toEqual([...players].sort());
      expect(d.impostors).not.toContain(d.order[0]);
      expect(d.word).toBeTruthy();
    }
  });
  it('limita los impostores a menos de la mitad', () => {
    expect(maxImpostors(3)).toBe(1);
    expect(maxImpostors(5)).toBe(2);
    const d = deal({ ...DEFAULT_SETTINGS, players: ['a', 'b', 'c'], impostors: 3 }, CATEGORIES);
    expect(d.impostors).toHaveLength(1);
  });
  it('no repite palabras recientes', () => {
    const one = [{ ...CATEGORIES[0], words: CATEGORIES[0].words.slice(0, 2) }];
    const d = deal({ ...DEFAULT_SETTINGS, players, categories: [one[0].key] }, one, [one[0].words[0].word]);
    expect(d.word).toBe(one[0].words[1].word);
  });
  it('fin de partida', () => {
    expect(checkOutcome(['a', 'b', 'c'], ['x'])).toBe('group');
    expect(checkOutcome(['a', 'x'], ['x'])).toBe('impostors');
    expect(checkOutcome(['a', 'b', 'x'], ['x'])).toBeNull();
  });
  it('todas las palabras tienen pista', () => {
    for (const c of CATEGORIES) if (c.key !== 'pena') for (const e of c.words) expect(e.hint, e.word).toBeTruthy();
  });
});
