import { describe, expect, it, vi } from 'vitest';
import {
  BOMB_TOPICS,
  drawFresh,
  drawStopCategories,
  drawStopLetter,
  fuseMs,
  FUSE_RANGE,
  placesFromScores,
  SPECTRUMS,
  splitTeams,
  STOP_CLASSIC,
  STOP_EASY_LETTERS,
  TABOO_CARDS,
  thermoPoints,
  thermoTarget,
} from './partyGames';

describe('juegos de sobremesa', () => {
  it('puestos con empates compartidos', () => {
    expect(placesFromScores({ a: 5, b: 9, c: 5, d: 1 })).toEqual([
      { name: 'b', score: 9, place: 1 },
      { name: 'a', score: 5, place: 2 },
      { name: 'c', score: 5, place: 2 },
      { name: 'd', score: 1, place: 4 },
    ]);
    expect(placesFromScores({ a: 3, b: 1 }, false)[0].name).toBe('b');
  });

  it('equipos equilibrados y sin perder a nadie', () => {
    const [a, b] = splitTeams(['1', '2', '3', '4', '5']);
    expect(a.length).toBe(3);
    expect(b.length).toBe(2);
    expect([...a, ...b].sort()).toEqual(['1', '2', '3', '4', '5']);
  });

  it('drawFresh no repite hasta agotar el mazo reciente', () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const seen = new Set<string>();
    for (let i = 0; i < 7; i++) seen.add(drawFresh(items, (x) => x, 'test-recent')[0]);
    expect(seen.size).toBe(7);
    vi.unstubAllGlobals();
  });

  it('mecha dentro del rango', () => {
    for (let i = 0; i < 50; i++) {
      const ms = fuseMs('short');
      expect(ms).toBeGreaterThanOrEqual(FUSE_RANGE.short[0] * 1000);
      expect(ms).toBeLessThanOrEqual(FUSE_RANGE.short[1] * 1000);
    }
  });

  it('termómetro: bandas y objetivo', () => {
    expect(thermoPoints(50, 50)).toBe(4);
    expect(thermoPoints(50, 54)).toBe(4);
    expect(thermoPoints(50, 60)).toBe(3);
    expect(thermoPoints(50, 33)).toBe(2);
    expect(thermoPoints(50, 80)).toBe(0);
    for (let i = 0; i < 100; i++) {
      const t = thermoTarget();
      expect(t).toBeGreaterThanOrEqual(8);
      expect(t).toBeLessThanOrEqual(92);
    }
  });

  it('cartas de palabra prohibida bien formadas y sin duplicados', () => {
    expect(TABOO_CARDS.length).toBeGreaterThan(100);
    const words = new Set(TABOO_CARDS.map((c) => c.word.toLowerCase()));
    expect(words.size).toBe(TABOO_CARDS.length);
    for (const c of TABOO_CARDS) {
      expect(c.banned, c.word).toHaveLength(4);
      for (const b of c.banned) expect(b, c.word).toBeTruthy();
    }
  });

  it('datos sin duplicados', () => {
    expect(new Set(BOMB_TOPICS).size).toBe(BOMB_TOPICS.length);
    expect(new Set(SPECTRUMS.map((s) => s.join('|'))).size).toBe(SPECTRUMS.length);
  });

  it('stop: letras sin repetir y categorías', () => {
    const used: string[] = [];
    for (let i = 0; i < STOP_EASY_LETTERS.length; i++) used.push(drawStopLetter(used, false));
    expect(new Set(used).size).toBe(STOP_EASY_LETTERS.length);
    expect(drawStopCategories(6, true)).toEqual(STOP_CLASSIC.slice(0, 6));
    expect(new Set(drawStopCategories(8, false)).size).toBe(8);
  });
});
