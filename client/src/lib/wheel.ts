import { randomBetween, randomInt, secureRandom, type RandomSource } from './random';

/**
 * Geometría de la ruleta.
 * - El segmento i ocupa [i·a, (i+1)·a) grados medidos en sentido horario desde las 12 en punto
 *   (en el sistema de la propia ruleta), con a = 360 / n.
 * - La ruleta se dibuja girada `rotation` grados en sentido horario.
 * - El puntero está fijo arriba, así que señala el ángulo (−rotation) mod 360 de la ruleta.
 */
export const segmentAngle = (count: number) => 360 / count;

export const mod = (x: number, m: number) => ((x % m) + m) % m;

/** Índice del segmento que queda bajo el puntero superior para una rotación dada. */
export function indexAtRotation(rotation: number, count: number): number {
  const a = segmentAngle(count);
  const pointerAngle = mod(-rotation, 360);
  return Math.min(count - 1, Math.floor(pointerAngle / a));
}

export interface SpinPlan {
  /** Segmento ganador, elegido de forma uniforme ANTES de animar. */
  index: number;
  /** Rotación final absoluta (grados) que deja ese segmento bajo el puntero. */
  rotation: number;
  /** Duración recomendada de la animación en segundos. */
  duration: number;
}

/**
 * Elige un ganador uniformemente y calcula la rotación final para que la ruleta se detenga
 * exactamente sobre él (en una posición aleatoria dentro del segmento, lejos de los bordes).
 */
export function planSpin(count: number, currentRotation: number, rng?: RandomSource): SpinPlan {
  if (count < 1) throw new Error('La ruleta necesita al menos un segmento');
  const index = randomInt(count, rng);
  const a = segmentAngle(count);
  const src = rng ?? secureRandom;
  // Posición dentro del segmento: entre el 15 % y el 85 % para que no haya dudas visuales.
  const within = randomBetween(0.15, 0.85, src) * a;
  const targetPointerAngle = index * a + within;
  // Rotación (mod 360) necesaria: −rotation ≡ target  ⇒  rotation ≡ −target
  const desired = mod(-targetPointerAngle, 360);
  const delta = mod(desired - currentRotation, 360);
  const fullTurns = 5 + randomInt(3, rng); // 5–7 vueltas completas
  const rotation = currentRotation + fullTurns * 360 + delta;
  const duration = 5.2 + randomBetween(0, 1.2, src);
  return { index, rotation, duration };
}

/** Curva de desaceleración "natural" (ease-out con cola larga). */
export const WHEEL_EASE: [number, number, number, number] = [0.12, 0.72, 0.1, 1];

export const WHEEL_COLORS = ['#FF5C1A', '#FFC93C', '#FF3D7F', '#8B5CF6', '#22C55E', '#FF8A3D', '#06B6D4', '#F43F5E', '#A3E635', '#F59E0B'];

/** Colores por segmento evitando que dos vecinos (incluido último–primero) coincidan. */
export function segmentColors(count: number): string[] {
  const colors = Array.from({ length: count }, (_, i) => WHEEL_COLORS[i % WHEEL_COLORS.length]);
  if (count > 1 && colors[count - 1] === colors[0]) {
    colors[count - 1] = WHEEL_COLORS.find((c) => c !== colors[0] && c !== colors[count - 2])!;
  }
  return colors;
}

/** Punto en la circunferencia para un ángulo medido en sentido horario desde arriba. */
export function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

export function segmentPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  if (endDeg - startDeg >= 359.999) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const p0 = polar(cx, cy, r, startDeg);
  const p1 = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}
