import confetti from 'canvas-confetti';

const COLORS = ['#FF5C1A', '#FFC93C', '#FF3D7F', '#FFFFFF', '#8B5CF6', '#22C55E'];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Confeti de celebración. `origin` en coordenadas relativas (0–1). */
export function celebrate(origin: { x: number; y: number } = { x: 0.5, y: 0.55 }) {
  if (reduced()) return;
  const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 9999 };
  confetti({ ...base, particleCount: 120, spread: 80, startVelocity: 48, origin, scalar: 1.05 });
  setTimeout(() => {
    confetti({ ...base, particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } });
    confetti({ ...base, particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } });
  }, 220);
  setTimeout(() => confetti({ ...base, particleCount: 60, spread: 120, startVelocity: 30, origin: { x: 0.5, y: 0.3 }, shapes: ['star'] }), 520);
}

export function miniBurst(origin: { x: number; y: number }) {
  if (reduced()) return;
  confetti({ colors: COLORS, particleCount: 30, spread: 55, startVelocity: 28, origin, scalar: 0.8, ticks: 120, zIndex: 9999 });
}
