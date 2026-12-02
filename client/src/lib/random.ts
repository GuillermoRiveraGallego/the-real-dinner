/**
 * Aleatoriedad para los juegos. Usa `crypto.getRandomValues` (CSPRNG) con muestreo por rechazo
 * para evitar el sesgo del módulo. Todas las funciones aceptan un generador alternativo para tests.
 */
export type RandomSource = () => number; // devuelve un float en [0, 1)

const UINT32_RANGE = 0x1_0000_0000;

/** Entero uniforme en [0, maxExclusive). */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`maxExclusive no válido: ${maxExclusive}`);
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive); // mayor múltiplo de max que cabe
  const buf = new Uint32Array(1);
  let x: number;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % maxExclusive;
}

/** Float uniforme en [0, 1) con 32 bits de entropía criptográfica. */
export const secureRandom: RandomSource = () => secureRandomInt(UINT32_RANGE) / UINT32_RANGE;

export function randomInt(maxExclusive: number, rng?: RandomSource): number {
  if (!rng) return secureRandomInt(maxExclusive);
  if (maxExclusive <= 0) throw new RangeError('maxExclusive debe ser > 0');
  return Math.min(maxExclusive - 1, Math.floor(rng() * maxExclusive));
}

export function randomBetween(min: number, max: number, rng: RandomSource = secureRandom): number {
  return min + rng() * (max - min);
}

export function pickOne<T>(items: readonly T[], rng?: RandomSource): T {
  if (items.length === 0) throw new Error('No hay elementos entre los que elegir');
  return items[randomInt(items.length, rng)];
}

/** Fisher–Yates: devuelve una copia barajada uniformemente. */
export function shuffle<T>(items: readonly T[], rng?: RandomSource): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
