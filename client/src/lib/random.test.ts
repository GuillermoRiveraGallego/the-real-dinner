import { describe, expect, it } from 'vitest';
import { pickOne, secureRandomInt, shuffle, secureRandom } from './random';
import { indexAtRotation, planSpin, segmentColors, mod } from './wheel';
import { choose, createTournament, currentMatch, matchProgress, roundName, totalMatches } from './tournament';
import { computeMatches, matchWheelCandidates } from './swipe';
import { loserOrder, nextFingerColor, pickFinger, FINGER_COLORS } from './fingers';

/** Comprueba que una distribución de conteos es razonablemente uniforme (chi-cuadrado laxo). */
function expectUniform(counts: number[], samples: number) {
  const expected = samples / counts.length;
  const chi2 = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  // Umbral muy holgado (p ≪ 0,001 para gl ≤ 20) para evitar falsos positivos.
  expect(chi2).toBeLessThan(counts.length * 4 + 20);
  for (const c of counts) expect(c).toBeGreaterThan(0);
}

describe('random', () => {
  it('secureRandomInt devuelve enteros en rango y uniformes', () => {
    const n = 7;
    const counts = Array(n).fill(0);
    const samples = 70_000;
    for (let i = 0; i < samples; i++) {
      const x = secureRandomInt(n);
      expect(Number.isInteger(x)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(n);
      counts[x]++;
    }
    expectUniform(counts, samples);
  });

  it('rechaza rangos no válidos', () => {
    expect(() => secureRandomInt(0)).toThrow();
    expect(() => secureRandomInt(2.5)).toThrow();
    expect(() => pickOne([])).toThrow();
  });

  it('secureRandom está en [0,1)', () => {
    for (let i = 0; i < 1000; i++) {
      const x = secureRandom();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('shuffle es una permutación y no muta el original', () => {
    const src = [1, 2, 3, 4, 5, 6];
    const out = shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(src);
  });

  it('shuffle reparte uniformemente las posiciones', () => {
    const samples = 30_000;
    const firstCounts = [0, 0, 0, 0];
    for (let i = 0; i < samples; i++) firstCounts[shuffle([0, 1, 2, 3])[0]]++;
    expectUniform(firstCounts, samples);
  });
});

describe('ruleta', () => {
  it('el segmento bajo el puntero coincide SIEMPRE con el ganador elegido', () => {
    for (let count = 1; count <= 24; count++) {
      let rotation = 0;
      for (let k = 0; k < 300; k++) {
        const plan = planSpin(count, rotation);
        expect(indexAtRotation(plan.rotation, count)).toBe(plan.index);
        expect(plan.rotation).toBeGreaterThan(rotation + 5 * 360 - 1);
        rotation = plan.rotation; // la ruleta se acumula giro tras giro
      }
    }
  });

  it('se detiene dentro del segmento, lejos de los bordes', () => {
    const count = 8;
    const a = 360 / count;
    for (let k = 0; k < 2000; k++) {
      const plan = planSpin(count, k * 37.3);
      const pointerAngle = mod(-plan.rotation, 360);
      const within = pointerAngle - plan.index * a;
      expect(within).toBeGreaterThanOrEqual(0.15 * a - 1e-9);
      expect(within).toBeLessThanOrEqual(0.85 * a + 1e-9);
    }
  });

  it('el ganador es uniforme entre los segmentos', () => {
    const count = 6;
    const counts = Array(count).fill(0);
    const samples = 36_000;
    let rot = 0;
    for (let i = 0; i < samples; i++) {
      const plan = planSpin(count, rot);
      counts[indexAtRotation(plan.rotation, count)]++;
      rot = plan.rotation % 360;
    }
    expectUniform(counts, samples);
  });

  it('indexAtRotation conoce la geometría (segmento 0 arriba a la derecha)', () => {
    expect(indexAtRotation(0, 4)).toBe(0);
    expect(indexAtRotation(-10, 4)).toBe(0); // girar al revés 10º → el puntero ve 10º
    expect(indexAtRotation(-100, 4)).toBe(1);
    expect(indexAtRotation(10, 4)).toBe(3); // girar 10º horario → el puntero ve 350º
    expect(indexAtRotation(720 + 180 + 1, 4)).toBe(1);
  });

  it('los colores vecinos nunca se repiten', () => {
    for (let n = 2; n <= 30; n++) {
      const c = segmentColors(n);
      for (let i = 0; i < n; i++) expect(c[i]).not.toBe(c[(i + 1) % n]);
    }
  });
});

describe('torneo de eliminación', () => {
  const play = (ids: string[], pick: (a: string, b: string) => string) => {
    let t = createTournament(ids);
    let matches = 0;
    while (!t.champion) {
      const m = currentMatch(t)!;
      expect(m[0]).not.toBe(m[1]);
      t = choose(t, pick(m[0], m[1]));
      matches++;
    }
    return { t, matches };
  };

  it('siempre corona a un único campeón con n−1 duelos', () => {
    for (let n = 2; n <= 17; n++) {
      const ids = Array.from({ length: n }, (_, i) => `r${i}`);
      const { t, matches } = play(ids, (a) => a);
      expect(matches).toBe(totalMatches(n));
      expect(ids).toContain(t.champion);
      expect(t.eliminated).toHaveLength(n - 1);
      expect(new Set([...t.eliminated, t.champion]).size).toBe(n);
    }
  });

  it('el campeón es quien el grupo elige', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const { t } = play(ids, (a, b) => (a === 'c' ? a : b === 'c' ? b : a));
    expect(t.champion).toBe('c');
  });

  it('no permite elegir a alguien que no está en el duelo', () => {
    const t = createTournament(['a', 'b', 'c']);
    const m = currentMatch(t)!;
    const outsider = ['a', 'b', 'c'].find((x) => !m.includes(x))!;
    expect(() => choose(t, outsider)).toThrow();
    expect(() => createTournament(['solo'])).toThrow();
  });

  it('nombra las rondas y el progreso', () => {
    expect(roundName(2, 3)).toBe('Final');
    expect(roundName(4, 1)).toBe('Semifinales');
    expect(roundName(7, 1)).toBe('Cuartos de final');
    const t = createTournament(['a', 'b', 'c', 'd']);
    expect(matchProgress(t)).toEqual({ current: 1, total: 2 });
  });

  it('el sorteo de emparejamientos es aleatorio', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(currentMatch(createTournament(['a', 'b', 'c', 'd']))!.slice().sort().join());
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('tinder de restaurantes', () => {
  it('ordena coincidencias por votos positivos y detecta las unánimes', () => {
    const votes = {
      Ana: { goiko: true, dalay: true, zizpi: false },
      Luis: { goiko: true, dalay: false, zizpi: false },
      Marta: { goiko: true, dalay: true, zizpi: true },
    };
    const res = computeMatches(['zizpi', 'dalay', 'goiko', 'maxi'], votes);
    expect(res.map((r) => r.id)).toEqual(['goiko', 'dalay', 'zizpi']);
    expect(res[0]).toMatchObject({ yes: 3, unanimous: true });
    expect(res[1]).toMatchObject({ yes: 2, no: 1, unanimous: false, fans: ['Ana', 'Marta'] });
    expect(res.find((r) => r.id === 'maxi')).toBeUndefined();
  });

  it('la ruleta de coincidencias usa las unánimes si hay al menos dos', () => {
    const votes = { A: { x: true, y: true, z: true }, B: { x: true, y: true, z: false } };
    const m = computeMatches(['x', 'y', 'z'], votes);
    expect(matchWheelCandidates(m)).toEqual(['x', 'y']);
    const m2 = computeMatches(['x', 'y', 'z'], { A: { x: true, y: true, z: false }, B: { x: true, y: false, z: true } });
    expect(matchWheelCandidates(m2)).toEqual(['x', 'y', 'z']);
  });

  it('sin votos no hay coincidencias', () => {
    expect(computeMatches(['a'], {})).toEqual([]);
  });
});

describe('selector de dedos', () => {
  it('elige uniformemente entre los dedos activos', () => {
    const ids = [3, 7, 11, 12, 20];
    const counts = new Map(ids.map((i) => [i, 0]));
    const samples = 25_000;
    for (let i = 0; i < samples; i++) {
      const w = pickFinger(ids);
      counts.set(w, counts.get(w)! + 1);
    }
    expectUniform([...counts.values()], samples);
  });

  it('exige al menos dos dedos', () => {
    expect(() => pickFinger([1])).toThrow();
  });

  it('los perdedores son todos menos el ganador', () => {
    const order = loserOrder([1, 2, 3, 4], 3);
    expect(order.sort()).toEqual([1, 2, 4]);
  });

  it('asigna colores distintos mientras queden libres', () => {
    const used: string[] = [];
    for (let i = 0; i < FINGER_COLORS.length; i++) used.push(nextFingerColor(used));
    expect(new Set(used).size).toBe(FINGER_COLORS.length);
    expect(FINGER_COLORS).toContain(nextFingerColor(used));
  });
});
