import { describe, expect, it } from 'vitest';
import { computeStats, overallStats, ELO_START, type RankMatch } from './rankings';
import { betPoints, leaderboard, winningPicks, type Bet, type BetPick } from './bets';

let t = 0;
const match = (results: [string, number][]): RankMatch => ({
  id: String(++t),
  game_id: 'g',
  results: results.map(([name, place]) => ({ name, place })),
  note: '',
  played_at: new Date(2026, 0, 1, 0, t).toISOString(),
  created_by: '',
  created_at: '',
});

describe('Elo', () => {
  it('el que gana sube y el que pierde baja lo mismo', () => {
    const [a, b] = computeStats([match([['Ana', 1], ['Bea', 2]])]);
    expect(a.name).toBe('Ana');
    expect(a.elo).toBe(ELO_START + 16);
    expect(b.elo).toBe(ELO_START - 16);
    expect(a.streak).toBe(1);
    expect(b.streak).toBe(-1);
  });
  it('parejas: mismo puesto = mismo equipo', () => {
    const s = computeStats([match([['A', 1], ['B', 1], ['C', 2], ['D', 2]])]);
    expect(s.find((p) => p.name === 'A')!.wins).toBe(1);
    expect(s.find((p) => p.name === 'B')!.wins).toBe(1);
    expect(s.reduce((x, p) => x + p.elo, 0)).toBe(4 * ELO_START);
  });
  it('general por victorias', () => {
    const o = overallStats([match([['A', 1], ['B', 2]]), match([['B', 1], ['A', 2]]), match([['B', 1], ['C', 2]])]);
    expect(o[0]).toEqual({ name: 'B', wins: 2, played: 3 });
  });
});

const bet = (over: Partial<Bet>): Bet => ({
  id: 'b',
  title: '',
  details: '',
  kind: 'options',
  options: ['Sí', 'No'],
  stake: '',
  closes_at: null,
  status: 'resolved',
  result_option: 0,
  result_number: null,
  created_by: '',
  created_at: '',
  resolved_at: null,
  ...over,
});
const pick = (author: string, o: number | null, n: number | null = null): BetPick => ({
  id: author,
  bet_id: 'b',
  author,
  option_index: o,
  number_value: n,
  created_at: '',
  updated_at: '',
});

describe('porras', () => {
  it('el bote se reparte entre los que aciertan', () => {
    const picks = [pick('a', 0), pick('b', 1), pick('c', 1), pick('d', 1)];
    const pts = betPoints(bet({}), picks);
    expect(pts.get('a')).toBe(3);
    expect(pts.get('b')).toBe(-1);
    expect([...pts.values()].reduce((x, y) => x + y, 0)).toBe(0);
  });
  it('número: gana el que más se acerca', () => {
    const b = bet({ kind: 'number', options: [], result_option: null, result_number: 23 });
    const w = winningPicks(b, [pick('a', null, 20), pick('b', null, 25), pick('c', null, 30)]);
    expect(w.map((p) => p.author)).toEqual(['b']);
  });
  it('clasificación', () => {
    const lb = leaderboard([bet({})], [pick('a', 0), pick('b', 1)]);
    expect(lb[0]).toMatchObject({ name: 'a', points: 1, won: 1 });
  });
});
