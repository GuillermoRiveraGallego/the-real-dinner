import { shuffle, type RandomSource } from './random';

/**
 * Torneo de eliminación directa. Las parejas se sortean al empezar; si una ronda tiene
 * un número impar de participantes, el último del sorteo pasa directamente (bye).
 */
export interface Tournament {
  round: number;
  /** Participantes de la ronda actual que aún no se han enfrentado (en orden de sorteo). */
  pending: string[];
  /** Clasificados para la siguiente ronda. */
  advanced: string[];
  /** Participantes que pasaron sin jugar en cada ronda. */
  byes: string[];
  eliminated: string[];
  /** Tamaño de la ronda actual al empezar. */
  roundSize: number;
  champion: string | null;
  history: Array<{ round: number; winner: string; loser: string }>;
}

function normalize(t: Tournament): Tournament {
  const s: Tournament = { ...t, pending: [...t.pending], advanced: [...t.advanced], byes: [...t.byes] };
  for (;;) {
    if (s.champion) return s;
    if (s.pending.length >= 2) return s;
    if (s.pending.length === 1) {
      const bye = s.pending.shift()!;
      // Si es el único que queda y no hay nadie clasificado, es campeón.
      if (s.advanced.length === 0) {
        s.champion = bye;
        return s;
      }
      s.advanced.push(bye);
      s.byes.push(bye);
      continue;
    }
    // pending vacío
    if (s.advanced.length <= 1) {
      s.champion = s.advanced[0] ?? null;
      return s;
    }
    s.pending = s.advanced;
    s.advanced = [];
    s.round += 1;
    s.roundSize = s.pending.length;
  }
}

export function createTournament(ids: readonly string[], rng?: RandomSource): Tournament {
  const unique = [...new Set(ids)];
  if (unique.length < 2) throw new Error('Se necesitan al menos dos participantes');
  return normalize({
    round: 1,
    pending: shuffle(unique, rng),
    advanced: [],
    byes: [],
    eliminated: [],
    roundSize: unique.length,
    champion: null,
    history: [],
  });
}

export function currentMatch(t: Tournament): [string, string] | null {
  if (t.champion || t.pending.length < 2) return null;
  return [t.pending[0], t.pending[1]];
}

export function choose(t: Tournament, winner: string): Tournament {
  const match = currentMatch(t);
  if (!match) throw new Error('No hay ningún duelo en curso');
  if (!match.includes(winner)) throw new Error('El ganador debe ser uno de los dos del duelo');
  const loser = match[0] === winner ? match[1] : match[0];
  return normalize({
    ...t,
    pending: t.pending.slice(2),
    advanced: [...t.advanced, winner],
    eliminated: [...t.eliminated, loser],
    history: [...t.history, { round: t.round, winner, loser }],
  });
}

/** Nombre de la ronda según cuántos participantes quedan al empezarla. */
export function roundName(roundSize: number, round: number): string {
  if (roundSize <= 2) return 'Final';
  if (roundSize <= 4) return 'Semifinales';
  if (roundSize <= 8) return 'Cuartos de final';
  if (roundSize <= 16) return 'Octavos de final';
  return `Ronda ${round}`;
}

/** Número de duelos de la ronda actual y cuál se está jugando (1-based). */
export function matchProgress(t: Tournament): { current: number; total: number } {
  const total = Math.floor(t.roundSize / 2);
  const played = t.history.filter((h) => h.round === t.round).length;
  return { current: Math.min(total, played + 1), total };
}

/** Total de duelos que tendrá el torneo: siempre n − 1. */
export const totalMatches = (n: number) => Math.max(0, n - 1);
