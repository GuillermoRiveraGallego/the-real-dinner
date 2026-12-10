/**
 * Porras (Supabase: bets + bet_picks).
 *
 * Puntuación tipo bote: en cada porra resuelta cada participante pone 1 punto y los que
 * aciertan se reparten el bote. Acertar lo que casi nadie veía venir da muchos puntos;
 * acertar lo obvio, pocos. Si nadie acierta, nadie pierde.
 * En las porras de número gana quien más se acerque (empates, a medias).
 */
import { createTableStore, deleteRow, insertRow, updateRow, upsertRow } from './groupData';

export interface Bet {
  id: string;
  title: string;
  details: string;
  kind: 'options' | 'number';
  options: string[];
  stake: string;
  closes_at: string | null;
  status: 'open' | 'closed' | 'resolved';
  result_option: number | null;
  result_number: number | null;
  created_by: string;
  created_at: string;
  resolved_at: string | null;
}

export interface BetPick {
  id: string;
  bet_id: string;
  author: string;
  option_index: number | null;
  number_value: number | null;
  created_at: string;
  updated_at: string;
}

export const betsStore = createTableStore<Bet>('bets', 'select=*&order=created_at.desc&limit=500', (a, b) => b.created_at.localeCompare(a.created_at));
export const picksStore = createTableStore<BetPick>('bet_picks', 'select=id,bet_id,author,option_index,number_value,created_at,updated_at&limit=10000');

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** ¿Se puede apostar todavía? */
export function isOpen(bet: Bet, now = Date.now()): boolean {
  return bet.status === 'open' && (!bet.closes_at || new Date(bet.closes_at).getTime() > now);
}

/** Apuestas ganadoras de una porra resuelta. */
export function winningPicks(bet: Bet, picks: readonly BetPick[]): BetPick[] {
  if (bet.status !== 'resolved') return [];
  if (bet.kind === 'options') return picks.filter((p) => p.option_index === bet.result_option);
  const target = Number(bet.result_number);
  const valid = picks.filter((p) => p.number_value !== null);
  if (!valid.length) return [];
  const dist = (p: BetPick) => Math.abs(Number(p.number_value) - target);
  const best = Math.min(...valid.map(dist));
  return valid.filter((p) => dist(p) === best);
}

/** Puntos ganados/perdidos por persona en una porra (suma 0). */
export function betPoints(bet: Bet, picks: readonly BetPick[]): Map<string, number> {
  const out = new Map<string, number>();
  const winners = winningPicks(bet, picks);
  if (!winners.length) return out;
  const prize = picks.length / winners.length;
  for (const p of picks) out.set(p.author, -1);
  for (const w of winners) out.set(w.author, Math.round((prize - 1) * 100) / 100);
  return out;
}

export interface BettorStats {
  name: string;
  points: number;
  played: number;
  won: number;
}

/** Clasificación de porreros (porras resueltas). */
export function leaderboard(bets: readonly Bet[], picks: readonly BetPick[]): BettorStats[] {
  const stats = new Map<string, BettorStats>();
  const byBet = groupPicks(picks);
  for (const bet of bets) {
    if (bet.status !== 'resolved') continue;
    const bp = byBet.get(bet.id) ?? [];
    const winners = new Set(winningPicks(bet, bp).map((p) => p.id));
    const pts = betPoints(bet, bp);
    for (const p of bp) {
      const key = p.author.trim().toLowerCase();
      const s = stats.get(key) ?? { name: p.author.trim(), points: 0, played: 0, won: 0 };
      s.played++;
      if (winners.has(p.id)) s.won++;
      s.points = Math.round((s.points + (pts.get(p.author) ?? 0)) * 100) / 100;
      stats.set(key, s);
    }
  }
  return [...stats.values()].sort((a, b) => b.points - a.points || b.won - a.won || a.name.localeCompare(b.name, 'es'));
}

export function groupPicks(picks: readonly BetPick[]): Map<string, BetPick[]> {
  const m = new Map<string, BetPick[]>();
  for (const p of picks) m.set(p.bet_id, [...(m.get(p.bet_id) ?? []), p]);
  return m;
}

export const myPick = (picks: readonly BetPick[], me: string) => picks.find((p) => same(p.author, me));

// ---------- Escrituras ----------

export interface BetDraft {
  title: string;
  details: string;
  kind: Bet['kind'];
  options: string[];
  stake: string;
  closes_at: string | null;
}

export async function createBet(d: BetDraft, author: string): Promise<Bet> {
  const bet = await insertRow<Bet>('bets', {
    title: d.title.trim(),
    details: d.details.trim(),
    kind: d.kind,
    options: d.kind === 'options' ? d.options.map((o) => o.trim()).filter(Boolean) : [],
    stake: d.stake.trim(),
    closes_at: d.closes_at,
    created_by: author,
  });
  betsStore.put(bet);
  return bet;
}

export async function placePick(bet: Bet, author: string, value: { option_index?: number; number_value?: number }): Promise<BetPick> {
  const pick = await upsertRow<BetPick>(
    'bet_picks',
    { bet_id: bet.id, author: author.trim(), option_index: value.option_index ?? null, number_value: value.number_value ?? null },
    'bet_id,author_key',
  );
  picksStore.drop((p) => p.bet_id === bet.id && same(p.author, author));
  picksStore.put(pick);
  return pick;
}

export async function setBetStatus(bet: Bet, patch: Partial<Pick<Bet, 'status' | 'result_option' | 'result_number' | 'resolved_at'>>): Promise<Bet> {
  const saved = await updateRow<Bet>('bets', bet.id, patch);
  betsStore.put(saved);
  return saved;
}

export const closeBet = (bet: Bet) => setBetStatus(bet, { status: 'closed' });
export const reopenBet = (bet: Bet) => setBetStatus(bet, { status: 'open', result_option: null, result_number: null, resolved_at: null });
export const resolveBet = (bet: Bet, result: { option?: number; number?: number }) =>
  setBetStatus(bet, { status: 'resolved', result_option: result.option ?? null, result_number: result.number ?? null, resolved_at: new Date().toISOString() });

export async function deleteBet(id: string): Promise<void> {
  await deleteRow('bets', id);
  betsStore.drop((b) => b.id === id);
  picksStore.drop((p) => p.bet_id === id);
}
