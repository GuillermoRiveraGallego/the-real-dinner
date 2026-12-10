/**
 * Rankings de los piques del grupo (Supabase: rank_games + rank_matches).
 * Cada partida guarda el puesto de cada jugador (empates = mismo puesto; en juegos por
 * parejas, los de la misma pareja comparten puesto). La clasificación usa Elo multijugador:
 * cada partida se trata como duelos entre todos los pares de jugadores.
 */
import { createTableStore, deleteRow, insertRow } from './groupData';

export interface RankGame {
  id: string;
  name: string;
  emoji: string;
  created_by: string;
  created_at: string;
}

export interface MatchResult {
  name: string;
  place: number;
}

export interface RankMatch {
  id: string;
  game_id: string;
  results: MatchResult[];
  note: string;
  played_at: string;
  created_by: string;
  created_at: string;
}

export const gamesStore = createTableStore<RankGame>('rank_games', 'select=*&order=created_at.asc', (a, b) => a.created_at.localeCompare(b.created_at));
export const matchesStore = createTableStore<RankMatch>('rank_matches', 'select=*&order=played_at.desc&limit=5000', (a, b) => b.played_at.localeCompare(a.played_at));

export const ELO_START = 1000;
const K = 32;

export interface PlayerStats {
  name: string;
  elo: number;
  played: number;
  wins: number;
  podiums: number;
  /** Racha actual: >0 victorias seguidas, <0 partidas seguidas sin ganar. */
  streak: number;
  /** Variación de Elo en la última partida. */
  lastDelta: number;
  /** Elo tras cada partida (para el mini gráfico). */
  history: number[];
}

const key = (n: string) => n.trim().toLowerCase();

export function computeStats(matches: readonly RankMatch[]): PlayerStats[] {
  const players = new Map<string, PlayerStats>();
  const sorted = [...matches].sort((a, b) => a.played_at.localeCompare(b.played_at) || a.created_at.localeCompare(b.created_at));
  for (const m of sorted) {
    const rs = m.results.filter((r) => r.name.trim());
    if (rs.length < 2) continue;
    for (const r of rs) {
      if (!players.has(key(r.name))) players.set(key(r.name), { name: r.name.trim(), elo: ELO_START, played: 0, wins: 0, podiums: 0, streak: 0, lastDelta: 0, history: [] });
    }
    const deltas = new Map<string, number>();
    for (const a of rs) {
      const pa = players.get(key(a.name))!;
      let d = 0;
      for (const b of rs) {
        if (a === b) continue;
        const pb = players.get(key(b.name))!;
        const expected = 1 / (1 + 10 ** ((pb.elo - pa.elo) / 400));
        const actual = a.place < b.place ? 1 : a.place === b.place ? 0.5 : 0;
        d += (K / (rs.length - 1)) * (actual - expected);
      }
      deltas.set(key(a.name), d);
    }
    const best = Math.min(...rs.map((r) => r.place));
    for (const r of rs) {
      const p = players.get(key(r.name))!;
      const d = deltas.get(key(r.name))!;
      p.elo += d;
      p.lastDelta = Math.round(d);
      p.played++;
      const won = r.place === best;
      if (won) p.wins++;
      if (r.place <= 3) p.podiums++;
      p.streak = won ? Math.max(1, p.streak + 1) : Math.min(-1, p.streak - 1);
      p.history.push(Math.round(p.elo));
    }
  }
  return [...players.values()]
    .map((p) => ({ ...p, elo: Math.round(p.elo) }))
    .sort((a, b) => b.elo - a.elo || b.wins - a.wins || a.name.localeCompare(b.name, 'es'));
}

/** Clasificación general (todos los juegos): por victorias. */
export function overallStats(matches: readonly RankMatch[]): { name: string; wins: number; played: number }[] {
  const m = new Map<string, { name: string; wins: number; played: number }>();
  for (const match of matches) {
    const best = Math.min(...match.results.map((r) => r.place));
    for (const r of match.results) {
      const s = m.get(key(r.name)) ?? { name: r.name.trim(), wins: 0, played: 0 };
      s.played++;
      if (r.place === best) s.wins++;
      m.set(key(r.name), s);
    }
  }
  return [...m.values()].sort((a, b) => b.wins - a.wins || a.played - b.played || a.name.localeCompare(b.name, 'es'));
}

export async function createGame(name: string, emoji: string, author: string): Promise<RankGame> {
  const g = await insertRow<RankGame>('rank_games', { name: name.trim(), emoji, created_by: author });
  gamesStore.put(g);
  return g;
}

export async function deleteGame(id: string): Promise<void> {
  await deleteRow('rank_games', id);
  gamesStore.drop((g) => g.id === id);
  matchesStore.drop((m) => m.game_id === id);
}

export async function addMatch(gameId: string, results: MatchResult[], note: string, author: string): Promise<RankMatch> {
  const m = await insertRow<RankMatch>('rank_matches', {
    game_id: gameId,
    results: results.map((r) => ({ name: r.name.trim(), place: r.place })),
    note: note.trim(),
    created_by: author,
  });
  matchesStore.put(m);
  return m;
}

export async function deleteMatch(id: string): Promise<void> {
  await deleteRow('rank_matches', id);
  matchesStore.drop((m) => m.id === id);
}

/** Busca (o crea) un juego por nombre; lo usa el Impostor para guardar partidas. */
export async function ensureGame(name: string, emoji: string, author: string): Promise<RankGame> {
  await gamesStore.load();
  const found = gamesStore.get().rows.find((g) => key(g.name) === key(name));
  return found ?? createGame(name, emoji, author);
}

export const GAME_EMOJIS = ['🎮', '⚽', '🎾', '🃏', '🎱', '🏓', '🎯', '♟️', '🎲', '🏀', '🕵️', '🍺', '🎳', '🏎️', '🧠', '🎤'];
