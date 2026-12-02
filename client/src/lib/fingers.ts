import { randomInt, type RandomSource } from './random';

export const FINGER_COLORS = ['#FF5C1A', '#3B82F6', '#22C55E', '#FF3D7F', '#FFC93C', '#8B5CF6', '#06B6D4', '#F43F5E', '#A3E635', '#F97316', '#E879F9', '#14B8A6'];

/** Primer color libre (o el que menos se repite) para un nuevo dedo. */
export function nextFingerColor(used: readonly string[]): string {
  const free = FINGER_COLORS.find((c) => !used.includes(c));
  if (free) return free;
  const counts = FINGER_COLORS.map((c) => used.filter((u) => u === c).length);
  return FINGER_COLORS[counts.indexOf(Math.min(...counts))];
}

/** Elige de forma uniforme uno de los identificadores táctiles activos. */
export function pickFinger<T>(activeIds: readonly T[], rng?: RandomSource): T {
  if (activeIds.length < 2) throw new Error('Hacen falta al menos dos dedos');
  return activeIds[randomInt(activeIds.length, rng)];
}

/** Orden en que desaparecen los perdedores (barajado para crear tensión). */
export function loserOrder<T>(activeIds: readonly T[], winner: T, rng?: RandomSource): T[] {
  const losers = activeIds.filter((id) => id !== winner);
  for (let i = losers.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [losers[i], losers[j]] = [losers[j], losers[i]];
  }
  return losers;
}

/** Tiempos del juego (ms). */
export const FINGER_TIMING = {
  /** Los dedos deben estar quietos (sin entrar/salir) este tiempo antes de la cuenta atrás. */
  stable: 900,
  countdownStep: 800,
  countdownFrom: 3,
  tension: 1800,
  loserStagger: 260,
};
