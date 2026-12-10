import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Trash2, Trophy } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SyncNotice } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Avatar, Chip, EmptyState, inputClass } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import { FriendPicker } from '../components/FriendPicker';
import { useEditGate } from '../components/restaurant/EditGate';
import { Segmented } from '../components/bills/ExpenseSheet';
import { addMatch, computeStats, createGame, deleteGame, deleteMatch, GAME_EMOJIS, gamesStore, matchesStore, overallStats, type PlayerStats, type RankGame, type RankMatch } from '../lib/rankings';
import { formatRelative } from '../lib/format';
import { haptic } from '../lib/feedback';
import { celebrate } from '../lib/celebrate';
import { storage } from '../lib/storage';

const ALL = '__all__';

export default function RankingsPage() {
  const games = gamesStore.use();
  const { rows: matches } = matchesStore.use();
  const gate = useEditGate();
  const toast = useToast();
  const fail = (e: Error) => toast.error(e.message);
  const [sel, setSel] = useState<string>(() => storage.get('dc:rank-game', ALL));
  const [sheet, setSheet] = useState<'match' | 'game' | null>(null);
  const [view, setView] = useState<'tabla' | 'partidas'>('tabla');

  useEffect(() => storage.set('dc:rank-game', sel), [sel]);
  const game = games.rows.find((g) => g.id === sel) ?? null;
  const gameMatches = useMemo(() => (game ? matches.filter((m) => m.game_id === game.id) : matches), [matches, game]);
  const stats = useMemo(() => (game ? computeStats(gameMatches) : []), [game, gameMatches]);
  const overall = useMemo(() => overallStats(matches), [matches]);
  const count = (id: string) => matches.filter((m) => m.game_id === id).length;

  return (
    <div className="pb-28">
      <PageHeader
        back="/juegos"
        kicker="Que hablen los números"
        title={
          <>
            Ran<span className="text-grape">kings</span>
          </>
        }
      />
      <SyncNotice status={games.status} error={games.error} />

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={sel === ALL} onClick={() => setSel(ALL)} emoji="🌍">
          General
        </Chip>
        {games.rows.map((g) => (
          <Chip key={g.id} active={sel === g.id} onClick={() => setSel(g.id)} emoji={g.emoji}>
            {g.name}
            {count(g.id) > 0 && <span className="opacity-60">{count(g.id)}</span>}
          </Chip>
        ))}
        <Chip onClick={() => gate.run(() => setSheet('game'))}>
          <Plus className="size-4" /> Juego
        </Chip>
      </div>

      <div className="mx-4 mt-4">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'tabla', label: '🏆 Clasificación' },
            { value: 'partidas', label: `Partidas (${gameMatches.length})` },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={sel + view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 px-4">
          {view === 'tabla' ? (
            game ? (
              stats.length ? (
                <GameTable stats={stats} />
              ) : (
                <EmptyState emoji={game.emoji} title={`Sin partidas de ${game.name}`} text="Apunta la primera y empieza el pique." />
              )
            ) : overall.length ? (
              <OverallTable rows={overall} />
            ) : (
              <EmptyState emoji="🏆" title="Aún no hay partidas" text="Elige un juego (o crea uno: FIFA, pádel, mus, cartas…) y apunta quién gana." />
            )
          ) : (
            <MatchList matches={gameMatches} games={games.rows} onDelete={(m) => gate.run(() => void deleteMatch(m.id).catch(fail))} />
          )}
          {game && view === 'tabla' && (
            <button
              className="mt-6 flex w-full items-center justify-center gap-1.5 py-2 text-sm font-bold text-mute"
              onClick={() =>
                gate.run(() => {
                  if (confirm(`¿Borrar «${game.name}» y sus ${count(game.id)} partidas?`)) void deleteGame(game.id).then(() => setSel(ALL), fail);
                })
              }
            >
              <Trash2 className="size-4" /> Borrar juego
            </button>
          )}
        </motion.div>
      </AnimatePresence>

      {games.rows.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] z-40 mx-auto flex max-w-lg justify-end px-4">
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              haptic('heavy');
              gate.run(() => setSheet('match'));
            }}
            className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-grape pr-6 pl-5 font-bold text-white shadow-[0_14px_30px_-8px_rgba(139,92,246,0.8)]"
          >
            <Plus className="size-6" strokeWidth={2.6} /> Partida
          </motion.button>
        </div>
      )}

      <MatchSheet open={sheet === 'match'} onClose={() => setSheet(null)} games={games.rows} initialGame={game?.id ?? games.rows[0]?.id} onSaved={(id) => setSel(id)} />
      <GameSheet open={sheet === 'game'} onClose={() => setSheet(null)} onCreated={(g) => setSel(g.id)} />
      {gate.sheet}
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const v = values.slice(-12);
  const min = Math.min(...v);
  const max = Math.max(...v);
  const span = max - min || 1;
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * 48},${16 - ((x - min) / span) * 14 - 1}`).join(' ');
  const up = v.at(-1)! >= v[0];
  return (
    <svg viewBox="0 0 48 16" className="h-4 w-12" aria-hidden>
      <polyline points={pts} fill="none" stroke={up ? '#22c55e' : '#ff4757'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GameTable({ stats }: { stats: PlayerStats[] }) {
  const podium = stats.slice(0, 3);
  const order = [1, 0, 2].filter((i) => podium[i]);
  const heights = ['h-28', 'h-20', 'h-14'];
  return (
    <>
      {/* Podio */}
      <div className="flex items-end justify-center gap-2 pt-2">
        {order.map((i) => {
          const p = podium[i];
          return (
            <motion.div key={p.name} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.12, type: 'spring', stiffness: 200, damping: 16 }} className="flex w-[30%] flex-col items-center">
              {i === 0 && <span className="text-2xl">👑</span>}
              <Avatar name={p.name} size={i === 0 ? 64 : 52} />
              <p className="mt-1 w-full truncate text-center text-sm font-bold">{p.name}</p>
              <p className="text-xs font-semibold text-mute tabular-nums">{p.elo}</p>
              <div className={`mt-1.5 w-full rounded-t-2xl ${heights[i]} grid place-items-start justify-center pt-2 font-display text-2xl font-extrabold ${['bg-gradient-to-b from-sun to-[#b45309] text-ink', 'bg-gradient-to-b from-[#e5e7eb] to-[#6b7280] text-ink', 'bg-gradient-to-b from-[#f59e0b] to-[#7c2d12]'][i]}`}>
                {i + 1}
              </div>
            </motion.div>
          );
        })}
      </div>

      <ol className="mt-4 overflow-hidden rounded-[1.5rem] border border-line bg-coal">
        {stats.map((p, i) => (
          <motion.li key={p.name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
            <span className="w-6 text-center font-display font-extrabold text-mute">{i + 1}</span>
            <Avatar name={p.name} size={34} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {p.name} {p.streak >= 3 && <span title={`${p.streak} victorias seguidas`}>🔥{p.streak}</span>}
                {p.streak <= -4 && <span title="Mala racha">🥶</span>}
              </p>
              <p className="text-xs text-mute">
                {p.wins}V · {p.played}P · {Math.round((p.wins / p.played) * 100)}%
              </p>
            </div>
            <Spark values={[1000, ...p.history]} />
            <div className="w-14 text-right">
              <p className="font-display text-lg leading-none font-extrabold tabular-nums">{p.elo}</p>
              {p.lastDelta !== 0 && <p className={`text-[11px] font-bold ${p.lastDelta > 0 ? 'text-mint' : 'text-nope'}`}>{p.lastDelta > 0 ? '▲' : '▼'} {Math.abs(p.lastDelta)}</p>}
            </div>
          </motion.li>
        ))}
      </ol>
      <p className="mt-2 text-center text-[11px] text-mute">Puntuación Elo: ganar a alguien mejor que tú da más puntos.</p>
    </>
  );
}

function OverallTable({ rows }: { rows: { name: string; wins: number; played: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.wins));
  return (
    <ol className="space-y-2">
      {rows.map((r, i) => (
        <motion.li key={r.name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-line bg-coal px-4 py-3">
          <motion.span className="absolute inset-y-0 left-0 bg-grape/20" initial={{ width: 0 }} animate={{ width: `${(r.wins / max) * 100}%` }} transition={{ type: 'spring', stiffness: 100, damping: 20, delay: i * 0.03 }} />
          <span className="relative w-7 text-center font-display text-lg font-extrabold">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
          <Avatar name={r.name} size={34} />
          <span className="relative min-w-0 flex-1 truncate font-semibold">{r.name}</span>
          <span className="relative text-right">
            <span className="font-display text-xl font-extrabold">{r.wins}</span>
            <span className="text-xs text-mute"> / {r.played}</span>
          </span>
        </motion.li>
      ))}
      <p className="pt-1 text-center text-[11px] text-mute">Victorias / partidas, sumando todos los juegos.</p>
    </ol>
  );
}

function MatchList({ matches, games, onDelete }: { matches: RankMatch[]; games: RankGame[]; onDelete: (m: RankMatch) => void }) {
  if (!matches.length) return <EmptyState emoji="📜" title="Sin partidas" />;
  return (
    <ul className="space-y-2">
      {matches.map((m) => {
        const g = games.find((x) => x.id === m.game_id);
        const sorted = [...m.results].sort((a, b) => a.place - b.place);
        const best = sorted[0]?.place;
        return (
          <li key={m.id} className="rounded-2xl border border-line bg-coal p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-mute">
              <span>{g?.emoji}</span>
              <span className="flex-1">
                {g?.name} · {formatRelative(m.played_at)}
                {m.created_by && ` · ${m.created_by}`}
              </span>
              <button aria-label="Borrar partida" className="p-1 active:scale-90" onClick={() => confirm('¿Borrar esta partida?') && onDelete(m)}>
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sorted.map((r) => (
                <span key={r.name} className={`flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 text-sm font-semibold ${r.place === best ? 'bg-sun/20 text-sun' : 'bg-white/5 text-soft'}`}>
                  <Avatar name={r.name} size={22} />
                  {r.place === best ? '🏆' : `${r.place}º`} {r.name}
                </span>
              ))}
            </div>
            {m.note && <p className="mt-2 text-xs text-mute">{m.note}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function MatchSheet({ open, onClose, games, initialGame, onSaved }: { open: boolean; onClose: () => void; games: RankGame[]; initialGame?: string; onSaved: (gameId: string) => void }) {
  const { name: me } = useUser();
  const toast = useToast();
  const [gameId, setGameId] = useState(initialGame ?? '');
  const [players, setPlayers] = useState<string[]>([]);
  const [mode, setMode] = useState<'winners' | 'places'>('winners');
  const [places, setPlaces] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setGameId(initialGame ?? games[0]?.id ?? '');
      setNote('');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeOf = (p: string) => places[p] ?? (mode === 'winners' ? 2 : 1);
  const results = players.map((p) => ({ name: p, place: placeOf(p) }));
  const winners = results.filter((r) => r.place === Math.min(...results.map((x) => x.place)));
  const allSame = results.length > 0 && winners.length === results.length;
  const problem = !gameId ? 'Elige juego' : players.length < 2 ? 'Mínimo 2 jugadores' : allSame ? (mode === 'winners' ? 'Marca quién ha ganado' : 'Todos empatados: cambia puestos') : '';

  const save = async () => {
    setBusy(true);
    try {
      await addMatch(gameId, results, note, me ?? '');
      celebrate();
      toast.success(`🏆 ${winners.map((w) => w.name).join(' y ')}`);
      onSaved(gameId);
      setPlaces({});
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={busy}
      title="Apuntar partida"
      footer={
        <Button block size="lg" loading={busy} disabled={!!problem} onClick={save} icon={<Trophy className="size-5" />}>
          {problem || 'Guardar'}
        </Button>
      }
    >
      <div className="space-y-5 pt-1 pb-2">
        <div className="flex flex-wrap gap-2">
          {games.map((g) => (
            <Chip key={g.id} size="sm" active={gameId === g.id} onClick={() => setGameId(g.id)} emoji={g.emoji}>
              {g.name}
            </Chip>
          ))}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-bold tracking-wide text-mute uppercase">¿Quién ha jugado?</p>
          <FriendPicker value={players} onChange={setPlayers} />
        </div>
        {players.length >= 2 && (
          <div>
            <Segmented
              value={mode}
              onChange={(m) => {
                setMode(m);
                setPlaces({});
              }}
              options={[
                { value: 'winners', label: '🏆 Quién gana' },
                { value: 'places', label: '🔢 Por puestos' },
              ]}
            />
            <p className="mt-2 text-xs text-mute">{mode === 'winners' ? 'Toca a los ganadores (si es por parejas, marca a los dos).' : 'Mismo puesto = empate o misma pareja.'}</p>
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-smoke/60">
              {players.map((p) => {
                const pl = placeOf(p);
                const won = pl === 1;
                return (
                  <li key={p} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={p} size={30} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p}</span>
                    {mode === 'winners' ? (
                      <button
                        onClick={() => {
                          haptic('tick');
                          setPlaces((x) => ({ ...x, [p]: won ? 2 : 1 }));
                        }}
                        className={`rounded-full px-3 py-1.5 text-sm font-bold transition ${won ? 'bg-sun text-ink' : 'bg-ash text-mute'}`}
                      >
                        {won ? '🏆 Gana' : 'Pierde'}
                      </button>
                    ) : (
                      <span className="flex items-center gap-1">
                        <button aria-label="Subir" className="grid size-8 place-items-center rounded-full bg-ash active:scale-90" onClick={() => setPlaces((x) => ({ ...x, [p]: Math.max(1, pl - 1) }))}>
                          <Minus className="size-4" />
                        </button>
                        <span className="w-8 text-center font-display text-lg font-extrabold">{pl}º</span>
                        <button aria-label="Bajar" className="grid size-8 place-items-center rounded-full bg-ash active:scale-90" onClick={() => setPlaces((x) => ({ ...x, [p]: Math.min(players.length, pl + 1) }))}>
                          <Plus className="size-4" />
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <input className={inputClass} placeholder="Nota (opcional): 6-4 6-3, remontada épica…" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Sheet>
  );
}

function GameSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (g: RankGame) => void }) {
  const { name: me } = useUser();
  const toast = useToast();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(GAME_EMOJIS[0]);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const g = await createGame(name, emoji, me ?? '');
      onCreated(g);
      setName('');
      onClose();
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(/duplicate|ya existe/i.test(msg) ? 'Ya existe un juego con ese nombre' : msg);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={busy}
      title="Nuevo juego"
      footer={
        <Button block size="lg" loading={busy} disabled={!name.trim()} onClick={save}>
          Crear
        </Button>
      }
    >
      <div className="space-y-4 pt-1 pb-2">
        <div className="flex gap-2">
          <span className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-smoke text-3xl">{emoji}</span>
          <input className={inputClass} autoFocus placeholder="FIFA, Catán, Futbolín…" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-8 gap-1.5">
          {GAME_EMOJIS.map((e) => (
            <button key={e} onClick={() => setEmoji(e)} className={`grid aspect-square place-items-center rounded-xl text-2xl ${emoji === e ? 'bg-white/15 ring-2 ring-grape' : 'bg-smoke'}`}>
              {e}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
