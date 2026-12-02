/** Votos del modo "Tinder": votante → (restaurante → me apetece sí/no). */
export type Votes = Record<string, Record<string, boolean>>;

export interface MatchResult {
  id: string;
  yes: number;
  no: number;
  /** Quién dijo que sí. */
  fans: string[];
  /** Gusta a todos los votantes. */
  unanimous: boolean;
}

/**
 * Calcula las coincidencias: restaurantes con al menos un "me apetece", ordenados por
 * votos positivos (desempate: menos votos negativos y orden original).
 */
export function computeMatches(candidateIds: readonly string[], votes: Votes): MatchResult[] {
  const voters = Object.keys(votes);
  const results = candidateIds.map((id, order) => {
    const fans = voters.filter((v) => votes[v]?.[id] === true);
    const no = voters.filter((v) => votes[v]?.[id] === false).length;
    return {
      id,
      yes: fans.length,
      no,
      fans,
      unanimous: voters.length > 0 && fans.length === voters.length,
      order,
    };
  });
  return results
    .filter((r) => r.yes > 0)
    .sort((a, b) => b.yes - a.yes || a.no - b.no || a.order - b.order)
    .map(({ order: _order, ...r }) => r);
}

/** Candidatos para la ruleta de coincidencias: los unánimes si hay ≥2; si no, todos los que tienen algún sí. */
export function matchWheelCandidates(matches: readonly MatchResult[]): string[] {
  const unanimous = matches.filter((m) => m.unanimous).map((m) => m.id);
  if (unanimous.length >= 2) return unanimous;
  return matches.map((m) => m.id);
}
