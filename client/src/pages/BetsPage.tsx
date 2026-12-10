import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Clock, Lock, LockOpen, Plus, Trash2, Trophy, X } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SyncNotice } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Avatar, Chip, EmptyState, inputClass } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import { useEditGate } from '../components/restaurant/EditGate';
import { Segmented } from '../components/bills/ExpenseSheet';
import {
  betPoints,
  betsStore,
  closeBet,
  createBet,
  deleteBet,
  groupPicks,
  isOpen,
  leaderboard,
  myPick,
  picksStore,
  placePick,
  reopenBet,
  resolveBet,
  winningPicks,
  type Bet,
  type BetDraft,
  type BetPick,
} from '../lib/bets';
import { formatRelative } from '../lib/format';
import { haptic, sounds } from '../lib/feedback';
import { celebrate } from '../lib/celebrate';

const BAR_COLORS = ['#FFC93C', '#FF3D7F', '#3B82F6', '#22C55E', '#8B5CF6', '#FF5C1A', '#06B6D4', '#F43F5E'];
const IDEAS = ['¿Llega Nacho a su hora?', '¿Quién liga esta noche?', '¿A qué hora nos vamos a casa?', '¿Gana el Zaragoza el domingo?', '¿Cuántas cañas se toma Dani?'];

export default function BetsPage() {
  const bets = betsStore.use();
  const { rows: picks } = picksStore.use();
  const gate = useEditGate();
  const [tab, setTab] = useState<'abiertas' | 'resueltas' | 'tabla'>('abiertas');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const byBet = useMemo(() => groupPicks(picks), [picks]);
  const open = bets.rows.filter((b) => b.status !== 'resolved');
  const resolved = bets.rows.filter((b) => b.status === 'resolved').sort((a, b) => (b.resolved_at ?? '').localeCompare(a.resolved_at ?? ''));
  const table = useMemo(() => leaderboard(bets.rows, picks), [bets.rows, picks]);
  const selected = bets.rows.find((b) => b.id === openId) ?? null;

  return (
    <div className="pb-8">
      <PageHeader
        back="/juegos"
        kicker="Apuesta puntos, no dinero (o sí)"
        title={
          <>
            Po<span className="text-sun">rras</span>
          </>
        }
        right={
          <Button size="sm" variant="light" icon={<Plus className="size-4" />} onClick={() => gate.run(() => setCreating(true))}>
            Nueva
          </Button>
        }
      />
      <SyncNotice status={bets.status} error={bets.error} />

      <div className="mx-4 mt-5">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'abiertas', label: `En juego (${open.length})` },
            { value: 'resueltas', label: 'Resueltas' },
            { value: 'tabla', label: '🏆 Tabla' },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 space-y-3 px-4">
          {tab === 'abiertas' &&
            (open.length ? (
              open.map((b, i) => <BetCard key={b.id} bet={b} picks={byBet.get(b.id) ?? []} index={i} onOpen={() => setOpenId(b.id)} />)
            ) : (
              <EmptyState
                emoji="🎯"
                title="No hay porras en juego"
                text={`Ideas: «${IDEAS[0]}», «${IDEAS[2]}»…`}
                action={
                  <Button icon={<Plus className="size-5" />} onClick={() => gate.run(() => setCreating(true))}>
                    Crear porra
                  </Button>
                }
              />
            ))}
          {tab === 'resueltas' &&
            (resolved.length ? resolved.map((b, i) => <BetCard key={b.id} bet={b} picks={byBet.get(b.id) ?? []} index={i} onOpen={() => setOpenId(b.id)} />) : <EmptyState emoji="⏳" title="Ninguna resuelta todavía" />)}
          {tab === 'tabla' && <Table rows={table} />}
        </motion.div>
      </AnimatePresence>

      <NewBetSheet open={creating} onClose={() => setCreating(false)} />
      <BetSheet bet={selected} picks={selected ? (byBet.get(selected.id) ?? []) : []} onClose={() => setOpenId(null)} gate={gate.run} />
      {gate.sheet}
    </div>
  );
}

function BetCard({ bet, picks, index, onOpen }: { bet: Bet; picks: BetPick[]; index: number; onOpen: () => void }) {
  const { name: me } = useUser();
  const mine = me ? myPick(picks, me) : undefined;
  const live = isOpen(bet);
  const winners = new Set(winningPicks(bet, picks).map((p) => p.author));
  const pts = me ? betPoints(bet, picks).get(mine?.author ?? '') : undefined;

  return (
    <motion.button
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => {
        haptic('tap');
        onOpen();
      }}
      className="block w-full rounded-[1.5rem] border border-line bg-coal p-4 text-left"
    >
      <div className="flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl text-2xl ${bet.status === 'resolved' ? 'bg-mint/15' : live ? 'bg-sun/15' : 'bg-white/5'}`}>
          {bet.status === 'resolved' ? '🏁' : live ? '🎯' : '🔒'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight font-extrabold text-balance">{bet.title}</p>
          <p className="mt-1 text-xs font-semibold text-mute">
            {picks.length} {picks.length === 1 ? 'apuesta' : 'apuestas'} · {bet.created_by || 'alguien'} · {formatRelative(bet.created_at)}
            {bet.stake && <span className="text-sun"> · 🍺 {bet.stake}</span>}
          </p>
        </div>
      </div>
      {bet.status === 'resolved' ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-mint/10 px-3 py-2 text-sm">
          <Trophy className="size-4 shrink-0 text-mint" />
          <span className="min-w-0 flex-1 truncate font-semibold">
            {bet.kind === 'options' ? bet.options[bet.result_option ?? 0] : `Resultado: ${bet.result_number}`}
            {winners.size > 0 ? <span className="text-mute"> · {[...winners].join(', ')}</span> : <span className="text-mute"> · nadie acertó</span>}
          </span>
          {pts !== undefined && <span className={`font-bold ${pts > 0 ? 'text-mint' : 'text-nope'}`}>{pts > 0 ? '+' : ''}{pts}</span>}
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <span className="flex -space-x-2">
            {picks.slice(0, 8).map((p) => (
              <Avatar key={p.id} name={p.author} size={24} ring />
            ))}
          </span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${mine ? 'bg-white/10 text-soft' : live ? 'bg-sun text-ink' : 'bg-white/5 text-mute'}`}>
            {mine ? `Tú: ${bet.kind === 'options' ? bet.options[mine.option_index ?? 0] : mine.number_value}` : live ? '¡Apuesta!' : 'Cerrada'}
          </span>
        </div>
      )}
    </motion.button>
  );
}

function Table({ rows }: { rows: ReturnType<typeof leaderboard> }) {
  if (!rows.length) return <EmptyState emoji="🏆" title="Aún no hay clasificación" text="Cuando se resuelva la primera porra, aquí saldrá quién es el mejor porrero del grupo." />;
  return (
    <>
      <div className="rounded-2xl bg-sun/10 p-3 text-xs text-sun ring-1 ring-sun/20">
        Cada uno pone 1 punto por porra y los que aciertan se reparten el bote: acertar lo que nadie veía venir da muchos puntos.
      </div>
      <ol className="overflow-hidden rounded-[1.5rem] border border-line bg-coal">
        {rows.map((r, i) => (
          <motion.li key={r.name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
            <span className="w-7 text-center font-display text-lg font-extrabold">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
            <Avatar name={r.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.name}</p>
              <p className="text-xs text-mute">
                {r.won}/{r.played} acertadas
              </p>
            </div>
            <span className={`font-display text-xl font-extrabold tabular-nums ${r.points > 0 ? 'text-mint' : r.points < 0 ? 'text-nope' : 'text-mute'}`}>
              {r.points > 0 ? '+' : ''}
              {r.points}
            </span>
          </motion.li>
        ))}
      </ol>
    </>
  );
}

// ---------------------------------------------------------------------------
function BetSheet({ bet, picks, onClose, gate }: { bet: Bet | null; picks: BetPick[]; onClose: () => void; gate: (fn: () => void) => void }) {
  const { name: me } = useUser();
  const toast = useToast();
  const [num, setNum] = useState('');
  const [busy, setBusy] = useState('');
  const [resolving, setResolving] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [resultNum, setResultNum] = useState('');

  if (!bet) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const mine = me ? myPick(picks, me) : undefined;
  const live = isOpen(bet);
  const winners = new Set(winningPicks(bet, picks).map((p) => p.id));
  const pts = betPoints(bet, picks);

  const act = (what: string, fn: () => Promise<unknown>, ok?: string) =>
    gate(async () => {
      setBusy(what);
      try {
        await fn();
        if (ok) toast.success(ok);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy('');
      }
    });

  const pickOption = (i: number) => {
    if (!me || !live) return;
    haptic('tap');
    act(`o${i}`, () => placePick(bet, me, { option_index: i }), mine ? 'Apuesta cambiada' : 'Apuesta hecha 🎯');
  };

  const counts = bet.options.map((_, i) => picks.filter((p) => p.option_index === i));

  return (
    <Sheet
      open
      onClose={() => {
        setResolving(false);
        onClose();
      }}
      persistent={!!busy}
      title={bet.status === 'resolved' ? '🏁 Resuelta' : live ? '🎯 En juego' : '🔒 Cerrada'}
    >
      <div className="space-y-5 pt-1 pb-4">
        <div>
          <h3 className="font-display text-2xl leading-tight font-extrabold text-balance">{bet.title}</h3>
          {bet.details && <p className="mt-1 text-sm text-soft">{bet.details}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
            {bet.stake && <span className="rounded-full bg-sun/15 px-2.5 py-1 text-sun">🍺 Se juega: {bet.stake}</span>}
            {bet.closes_at && (
              <span className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-mute">
                <Clock className="size-3" /> Cierra {new Date(bet.closes_at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>

        {bet.kind === 'options' ? (
          <div className="space-y-2">
            {bet.options.map((o, i) => {
              const share = picks.length ? counts[i].length / picks.length : 0;
              const isMine = mine?.option_index === i;
              const isResult = bet.status === 'resolved' && bet.result_option === i;
              const color = BAR_COLORS[i % BAR_COLORS.length];
              return (
                <motion.button
                  key={i}
                  whileTap={live ? { scale: 0.98 } : undefined}
                  disabled={!live || !!busy}
                  onClick={() => pickOption(i)}
                  className={`relative block w-full overflow-hidden rounded-2xl border-2 p-3.5 text-left transition-colors ${isResult ? 'border-mint' : isMine ? 'border-white' : 'border-line'} bg-smoke`}
                >
                  <motion.span className="absolute inset-y-0 left-0 opacity-25" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
                  <span className="relative flex items-center gap-2">
                    <span className="min-w-0 flex-1 font-bold">
                      {isResult && '✅ '}
                      {o}
                    </span>
                    {isMine && <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-ink">TÚ</span>}
                    <span className="text-sm font-bold text-soft tabular-nums">{Math.round(share * 100)}%</span>
                  </span>
                  {counts[i].length > 0 && (
                    <span className="relative mt-1.5 flex flex-wrap gap-1">
                      {counts[i].map((p) => (
                        <span key={p.id} className="flex items-center gap-1 rounded-full bg-black/30 py-0.5 pr-2 pl-0.5 text-[11px] font-semibold">
                          <Avatar name={p.author} size={16} /> {p.author}
                          {bet.status === 'resolved' && <b className={winners.has(p.id) ? 'text-mint' : 'text-nope'}>{(pts.get(p.author) ?? 0) > 0 ? '+' : ''}{pts.get(p.author) ?? 0}</b>}
                        </span>
                      ))}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {live && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = Number(num.replace(',', '.'));
                  if (!me || !Number.isFinite(v) || !num.trim()) return;
                  act(
                    'num',
                    async () => {
                      await placePick(bet, me, { number_value: v });
                      setNum('');
                    },
                    'Apuesta hecha 🎯',
                  );
                }}
              >
                <input className={inputClass} inputMode="decimal" placeholder={mine ? `Tu apuesta: ${mine.number_value}` : 'Tu número'} value={num} onChange={(e) => setNum(e.target.value)} />
                <Button type="submit" size="lg" loading={busy === 'num'} disabled={!num.trim()}>
                  {mine ? 'Cambiar' : 'Apostar'}
                </Button>
              </form>
            )}
            <ul className="space-y-1.5">
              {[...picks]
                .sort((a, b) => Number(a.number_value) - Number(b.number_value))
                .map((p) => (
                  <li key={p.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${winners.has(p.id) ? 'bg-mint/15 ring-1 ring-mint/40' : 'bg-smoke'}`}>
                    <Avatar name={p.author} size={28} />
                    <span className="flex-1 font-semibold">{p.author}</span>
                    <span className="font-display text-lg font-extrabold">{p.number_value}</span>
                    {bet.status === 'resolved' && <b className={`w-10 text-right text-sm ${winners.has(p.id) ? 'text-mint' : 'text-nope'}`}>{(pts.get(p.author) ?? 0) > 0 ? '+' : ''}{pts.get(p.author) ?? 0}</b>}
                  </li>
                ))}
            </ul>
            {bet.status === 'resolved' && <p className="text-center text-sm font-bold text-mint">Resultado: {bet.result_number}</p>}
          </div>
        )}

        {!picks.length && <p className="text-center text-sm text-mute">Nadie ha apostado todavía. ¡Estrénala!</p>}

        {/* Resolver */}
        {bet.status !== 'resolved' &&
          (resolving ? (
            <div className="space-y-3 rounded-2xl border border-mint/30 bg-mint/5 p-4">
              <p className="font-display text-lg font-extrabold">¿Qué ha pasado al final?</p>
              {bet.kind === 'options' ? (
                <div className="flex flex-wrap gap-2">
                  {bet.options.map((o, i) => (
                    <Chip key={i} active={result === i} onClick={() => setResult(i)}>
                      {o}
                    </Chip>
                  ))}
                </div>
              ) : (
                <input className={inputClass} inputMode="decimal" placeholder="Resultado real" value={resultNum} onChange={(e) => setResultNum(e.target.value)} />
              )}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setResolving(false)} icon={<X className="size-4" />}>
                  Cancelar
                </Button>
                <Button
                  block
                  loading={busy === 'resolve'}
                  disabled={bet.kind === 'options' ? result === null : !Number.isFinite(Number(resultNum.replace(',', '.'))) || !resultNum.trim()}
                  icon={<Check className="size-5" />}
                  onClick={() =>
                    act('resolve', async () => {
                      await resolveBet(bet, bet.kind === 'options' ? { option: result! } : { number: Number(resultNum.replace(',', '.')) });
                      celebrate();
                      sounds.win();
                      setResolving(false);
                    })
                  }
                >
                  Resolver
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" loading={busy === 'lock'} icon={live ? <Lock className="size-4" /> : <LockOpen className="size-4" />} onClick={() => act('lock', () => (live ? closeBet(bet) : reopenBet(bet)), live ? 'Porra cerrada: ya no se puede apostar' : 'Porra reabierta')}>
                {live ? 'Cerrar' : 'Reabrir'}
              </Button>
              <Button onClick={() => setResolving(true)} icon={<Trophy className="size-4" />}>
                Resolver
              </Button>
            </div>
          ))}

        <div className="flex justify-between border-t border-line pt-3">
          {bet.status === 'resolved' ? (
            <button className="text-sm font-bold text-mute" onClick={() => confirm('¿Deshacer el resultado y reabrir la porra?') && act('reopen', () => reopenBet(bet))}>
              Deshacer resultado
            </button>
          ) : (
            <span />
          )}
          <button
            className="flex items-center gap-1 text-sm font-bold text-nope"
            onClick={() =>
              confirm(`¿Borrar la porra «${bet.title}»?`) &&
              act('del', async () => {
                await deleteBet(bet.id);
                onClose();
              })
            }
          >
            <Trash2 className="size-4" /> Borrar
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function NewBetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { name: me } = useUser();
  const toast = useToast();
  const empty: BetDraft = { title: '', details: '', kind: 'options', options: ['Sí', 'No'], stake: '', closes_at: null };
  const [d, setD] = useState<BetDraft>(empty);
  const [busy, setBusy] = useState(false);
  const opts = d.options.map((o) => o.trim()).filter(Boolean);
  const valid = d.title.trim() && (d.kind === 'number' || (opts.length >= 2 && new Set(opts.map((o) => o.toLowerCase())).size === opts.length));

  const save = async () => {
    setBusy(true);
    try {
      await createBet(d, me ?? '');
      toast.success('¡Porra creada! Que apueste el grupo');
      setD(empty);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // datetime-local quiere la hora local sin zona.
  const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={busy}
      title="Nueva porra"
      footer={
        <Button block size="lg" loading={busy} disabled={!valid} onClick={save}>
          Crear porra
        </Button>
      }
    >
      <div className="space-y-4 pt-1 pb-2">
        <div>
          <input className={inputClass} autoFocus placeholder="¿Sobre qué apostamos?" maxLength={120} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
          <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
            {IDEAS.map((i) => (
              <button key={i} type="button" onClick={() => setD({ ...d, title: i })} className="shrink-0 rounded-full border border-line bg-smoke px-3 py-1.5 text-xs font-semibold text-soft">
                {i}
              </button>
            ))}
          </div>
        </div>
        <Segmented
          value={d.kind}
          onChange={(k) => setD({ ...d, kind: k })}
          options={[
            { value: 'options', label: '🔘 Opciones' },
            { value: 'number', label: '🔢 Número (el más cercano)' },
          ]}
        />
        {d.kind === 'options' ? (
          <div className="space-y-2">
            {d.options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input className={`${inputClass} py-2.5`} placeholder={`Opción ${i + 1}`} maxLength={60} value={o} onChange={(e) => setD({ ...d, options: d.options.map((x, j) => (j === i ? e.target.value : x)) })} />
                {d.options.length > 2 && (
                  <button aria-label="Quitar" className="grid w-11 shrink-0 place-items-center rounded-2xl bg-smoke text-mute" onClick={() => setD({ ...d, options: d.options.filter((_, j) => j !== i) })}>
                    <X className="size-4" />
                  </button>
                )}
              </div>
            ))}
            {d.options.length < 12 && (
              <button className="flex items-center gap-1.5 text-sm font-bold text-flame" onClick={() => setD({ ...d, options: [...d.options, ''] })}>
                <Plus className="size-4" /> Añadir opción
              </button>
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-smoke p-3 text-sm text-soft">Cada uno pone un número (hora, goles, cañas…). Gana quien más se acerque.</p>
        )}
        <input className={inputClass} placeholder="¿Qué se juega? (opcional: una ronda, un kebab…)" maxLength={80} value={d.stake} onChange={(e) => setD({ ...d, stake: e.target.value })} />
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold tracking-wide text-mute uppercase">Cierre de apuestas (opcional)</span>
          <input type="datetime-local" className={`${inputClass} [color-scheme:dark]`} value={toLocal(d.closes_at)} onChange={(e) => setD({ ...d, closes_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        </label>
        <textarea className={`${inputClass} min-h-20`} placeholder="Detalles o normas (opcional)" maxLength={500} value={d.details} onChange={(e) => setD({ ...d, details: e.target.value })} />
      </div>
    </Sheet>
  );
}
