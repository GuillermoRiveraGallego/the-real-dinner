import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Check, Crown, Heart, RotateCcw, Undo2, X, Dices, SlidersHorizontal } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { DrawSettings, useCandidates } from '../../components/games/DrawSettings';
import { WinnerOverlay } from '../../components/games/WinnerOverlay';
import { RestaurantCover } from '../../components/restaurant/RestaurantCover';
import { Button } from '../../components/ui/Button';
import { Avatar, EmptyState, ErrorState, Skeleton, inputClass } from '../../components/ui/misc';
import { Sheet } from '../../components/ui/Sheet';
import { useDraw } from '../../context/DrawContext';
import { useFriends } from '../../api/hooks';
import { computeMatches, matchWheelCandidates, type Votes } from '../../lib/swipe';
import { CATEGORY_MAP } from '../../lib/categories';
import { formatPrice } from '../../lib/format';
import { haptic, sounds } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';
import { shuffle } from '../../lib/random';
import type { Restaurant } from '../../types';

type Stage = 'setup' | 'handoff' | 'voting' | 'results';

export default function SwipePage() {
  const navigate = useNavigate();
  const { candidates, isPending, error, refetch } = useCandidates();
  const { participants, setParticipants } = useDraw();
  const friends = useFriends();

  const [stage, setStage] = useState<Stage>('setup');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deck, setDeck] = useState<Restaurant[]>([]);
  const [votes, setVotes] = useState<Votes>({});
  const [voter, setVoter] = useState('');
  const [voterDraft, setVoterDraft] = useState('');
  const [position, setPosition] = useState(0);
  const [winner, setWinner] = useState<Restaurant | null>(null);
  /** Dirección de salida de la última tarjeta (1 = derecha, -1 = izquierda). */
  const [exitDir, setExitDir] = useState(1);

  const voters = Object.keys(votes);
  const suggestions = useMemo(() => {
    const names = [...participants, ...(friends.data?.map((f) => f.name) ?? [])];
    return [...new Set(names)].filter((n) => !voters.some((v) => v.toLowerCase() === n.toLowerCase())).slice(0, 10);
  }, [participants, friends.data, voters]);

  const start = () => {
    setDeck(candidates);
    setVotes({});
    setStage('handoff');
  };

  const beginVoting = (name: string) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return;
    if (voters.some((v) => v.toLowerCase() === clean.toLowerCase())) return;
    haptic('tap');
    setVoter(clean);
    setVoterDraft('');
    // Cada votante ve los restaurantes en un orden distinto (evita sesgo por posición).
    setDeck((d) => shuffle(d));
    setVotes((v) => ({ ...v, [clean]: {} }));
    setPosition(0);
    setStage('voting');
  };

  const vote = (like: boolean) => {
    const r = deck[position];
    if (!r) return;
    haptic(like ? 'tap' : 'tick');
    setExitDir(like ? 1 : -1);
    if (like) sounds.like();
    else sounds.nope();
    setVotes((v) => ({ ...v, [voter]: { ...v[voter], [r.id]: like } }));
    const next = position + 1;
    setPosition(next);
    if (next >= deck.length) {
      setTimeout(() => {
        // Añade al votante a los participantes de la cena.
        if (!participants.some((p) => p.toLowerCase() === voter.toLowerCase())) setParticipants([...participants, voter]);
        setStage('handoff');
      }, 350);
    }
  };

  const undo = () => {
    if (position === 0) return;
    const prev = deck[position - 1];
    setVotes((v) => {
      const mine = { ...v[voter] };
      delete mine[prev.id];
      return { ...v, [voter]: mine };
    });
    setPosition((p) => p - 1);
    haptic('tick');
  };

  const showResults = () => {
    setStage('results');
    celebrate({ x: 0.5, y: 0.3 });
    sounds.win();
  };

  const matches = useMemo(() => computeMatches(deck.map((r) => r.id), votes), [deck, votes]);
  const byId = useMemo(() => new Map(deck.map((r) => [r.id, r])), [deck]);
  const completedVoters = voters.filter((v) => Object.keys(votes[v]).length === deck.length);

  // ---------- Render ----------
  if (stage === 'setup') {
    return (
      <div className="flex min-h-dvh flex-col">
        <GameHeader title="Swipe" subtitle="Cada uno vota a escondidas" />
        <div className="flex-1 px-4">
          <div className="mt-2 rounded-[1.75rem] bg-gradient-to-br from-bubble to-[#9d174d] p-5">
            <p className="font-display text-2xl leading-tight font-extrabold">Cómo funciona</p>
            <ol className="mt-3 space-y-2 text-[15px] font-medium text-white/90">
              <li>📱 Os vais pasando el móvil.</li>
              <li>👉 Derecha: <b>me apetece</b>. 👈 Izquierda: <b>paso</b>.</li>
              <li>💘 Al final vemos en qué coincidís.</li>
            </ol>
          </div>
          {isPending ? (
            <Skeleton className="mt-4 h-24" />
          ) : error ? (
            <div className="mt-4"><ErrorState error={error} onRetry={refetch} /></div>
          ) : (
            <button onClick={() => setSettingsOpen(true)} className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-line bg-coal p-4 text-left active:bg-smoke">
              <SlidersHorizontal className="size-5 text-flame" />
              <span className="flex-1">
                <span className="block font-bold">{candidates.length} restaurantes en juego</span>
                <span className="block text-sm text-mute">Toca para filtrar por comida, precio…</span>
              </span>
            </button>
          )}
        </div>
        <div className="px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <Button block size="xl" disabled={candidates.length < 2} onClick={start}>
            {candidates.length < 2 ? 'Necesitas al menos 2 restaurantes' : '¡Empezar!'}
          </Button>
        </div>
        <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Restaurantes en juego" footer={<Button block size="lg" onClick={() => setSettingsOpen(false)}>Listo · {candidates.length}</Button>}>
          <DrawSettings showParticipants={false} />
        </Sheet>
      </div>
    );
  }

  if (stage === 'handoff') {
    return (
      <div className="flex min-h-dvh flex-col">
        <GameHeader title="Swipe" subtitle={`${completedVoters.length} ${completedVoters.length === 1 ? 'ha votado' : 'han votado'}`} onBack={() => setStage('setup')} />
        <div className="flex flex-1 flex-col justify-center px-6">
          <motion.div initial={{ scale: 0.6, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="text-center text-7xl">
            {completedVoters.length === 0 ? '🙋' : '🤝'}
          </motion.div>
          <h2 className="mt-4 text-center font-display text-[34px] leading-none font-extrabold tracking-tight">
            {completedVoters.length === 0 ? '¿Quién empieza?' : 'Pasa el móvil a…'}
          </h2>
          {completedVoters.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {completedVoters.map((v) => (
                <span key={v} className="flex items-center gap-1.5 rounded-full bg-mint/15 py-1 pr-3 pl-1 text-sm font-semibold text-mint">
                  <Avatar name={v} size={22} /> {v} <Check className="size-4" />
                </span>
              ))}
            </div>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {suggestions.map((n) => (
              <button key={n} onClick={() => beginVoting(n)} className="flex items-center gap-2 rounded-full border border-line bg-smoke py-1.5 pr-4 pl-1.5 font-semibold active:scale-95 active:bg-ash">
                <Avatar name={n} size={30} /> {n}
              </button>
            ))}
          </div>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              beginVoting(voterDraft);
            }}
          >
            <input className={inputClass} placeholder="Tu nombre" maxLength={40} value={voterDraft} onChange={(e) => setVoterDraft(e.target.value)} />
            <Button type="submit" size="lg" disabled={!voterDraft.trim()}>
              Votar
            </Button>
          </form>
          {voterDraft.trim() && voters.some((v) => v.toLowerCase() === voterDraft.trim().toLowerCase()) && <p className="mt-2 text-center text-sm text-nope">Esa persona ya ha votado</p>}
        </div>
        <div className="px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <Button block size="xl" variant={completedVoters.length ? 'light' : 'secondary'} disabled={completedVoters.length === 0} onClick={showResults}>
            {completedVoters.length ? `Ya estamos todos · Ver matches` : 'Aún no ha votado nadie'}
          </Button>
        </div>
      </div>
    );
  }

  if (stage === 'voting') {
    const remaining = deck.slice(position, position + 3);
    return (
      <div className="flex min-h-dvh flex-col overflow-hidden">
        <GameHeader
          title={voter}
          subtitle={`${Math.min(position + 1, deck.length)} de ${deck.length}`}
          onBack={() => {
            // Abandonar el turno descarta los votos a medias de esta persona.
            setVotes((v) => {
              const copy = { ...v };
              delete copy[voter];
              return copy;
            });
            setStage('handoff');
          }}
        />
        <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-bubble" animate={{ width: `${(position / deck.length) * 100}%` }} />
        </div>
        <div className="relative mx-4 mt-5 flex-1">
          <AnimatePresence custom={exitDir}>
            {remaining
              .map((r, i) => <SwipeCard key={r.id} r={r} depth={i} onVote={vote} />)
              .reverse()}
          </AnimatePresence>
          {remaining.length === 0 && (
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-6xl">✅</p>
                <p className="mt-3 font-display text-2xl font-extrabold">¡Listo, {voter}!</p>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-5 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <motion.button whileTap={{ scale: 0.85 }} onClick={() => vote(false)} disabled={!remaining.length} aria-label="No me apetece" className="grid size-[70px] place-items-center rounded-full border-2 border-nope/50 bg-nope/10 text-nope disabled:opacity-30">
            <X className="size-9" strokeWidth={3} />
          </motion.button>
          <motion.button whileTap={{ scale: 0.85 }} onClick={undo} disabled={position === 0} aria-label="Deshacer" className="grid size-12 place-items-center rounded-full bg-white/[0.08] text-sun disabled:opacity-30">
            <Undo2 className="size-5" />
          </motion.button>
          <motion.button whileTap={{ scale: 0.85 }} onClick={() => vote(true)} disabled={!remaining.length} aria-label="Me apetece" className="grid size-[70px] place-items-center rounded-full border-2 border-mint/50 bg-mint/10 text-mint disabled:opacity-30">
            <Heart className="size-9" fill="currentColor" />
          </motion.button>
        </div>
      </div>
    );
  }

  // Resultados
  const unanimous = matches.filter((m) => m.unanimous);
  const wheelIds = matchWheelCandidates(matches);
  return (
    <div className="flex min-h-dvh flex-col">
      <GameHeader title="Matches" subtitle={`${voters.length} ${voters.length === 1 ? 'votante' : 'votantes'}`} onBack={() => setStage('handoff')} />
      <div className="flex-1 px-4 pb-4">
        {matches.length === 0 ? (
          <EmptyState emoji="💔" title="Cero coincidencias" text="No os ha apetecido nada… ¿probamos con otros filtros o la ruleta?" />
        ) : (
          <>
            {unanimous.length > 0 && (
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-4 rounded-[1.75rem] bg-gradient-to-br from-bubble to-flame p-4">
                <p className="flex items-center gap-2 font-display text-lg font-extrabold">
                  <Crown className="size-5" /> {unanimous.length === 1 ? '¡Match total!' : `¡${unanimous.length} matches totales!`}
                </p>
                <p className="text-sm text-white/85">Gusta{unanimous.length === 1 ? '' : 'n'} a todo el mundo: {unanimous.map((m) => byId.get(m.id)?.name).join(', ')}</p>
              </motion.div>
            )}
            <div className="space-y-2.5">
              {matches.map((m, i) => {
                const r = byId.get(m.id)!;
                return (
                  <motion.button
                    key={m.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                    onClick={() => setWinner(r)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left active:scale-[0.98] ${m.unanimous ? 'border-bubble/60 bg-bubble/10' : 'border-line bg-coal'}`}
                  >
                    <RestaurantCover restaurant={r} className="size-14 shrink-0" emojiSize="text-2xl" rounded="rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg leading-tight font-extrabold">
                        {m.unanimous && '💘 '}
                        {r.name}
                      </p>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                        <motion.div className={`h-full rounded-full ${m.unanimous ? 'bg-bubble' : 'bg-mint'}`} initial={{ width: 0 }} animate={{ width: `${(m.yes / voters.length) * 100}%` }} transition={{ delay: 0.2 + i * 0.06 }} />
                      </div>
                      <p className="mt-1 truncate text-xs text-mute">{m.fans.join(', ')}</p>
                    </div>
                    <span className="shrink-0 text-right">
                      <span className="block font-display text-2xl font-black">{m.yes}</span>
                      <span className="block text-[10px] font-bold text-mute uppercase">de {voters.length}</span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-xs text-mute">Toca un restaurante para elegirlo directamente</p>
          </>
        )}
      </div>
      <div className="space-y-2 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {wheelIds.length >= 2 && (
          <Button block size="xl" icon={<Dices className="size-6" />} onClick={() => navigate('/decidir/ruleta', { state: { candidateIds: wheelIds } })}>
            Ruleta con {wheelIds.length === unanimous.length ? 'los matches totales' : 'las coincidencias'}
          </Button>
        )}
        {wheelIds.length === 1 && (
          <Button block size="xl" onClick={() => setWinner(byId.get(wheelIds[0])!)}>
            ¡Solo hay uno! Ver ganador
          </Button>
        )}
        <Button block variant="secondary" size="lg" icon={<RotateCcw className="size-5" />} onClick={() => setStage('setup')}>
          Volver a empezar
        </Button>
      </div>
      <WinnerOverlay restaurant={winner} method="tinder" onClose={() => setWinner(null)} onAgain={() => setWinner(null)} title="Habéis elegido…" />
    </div>
  );
}

function SwipeCard({ r, depth, onVote }: { r: Restaurant; depth: number; onVote: (like: boolean) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-18, 18]);
  const likeOpacity = useTransform(x, [20, 110], [0, 1]);
  const nopeOpacity = useTransform(x, [-110, -20], [1, 0]);
  const top = depth === 0;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const power = info.offset.x + info.velocity.x * 0.25;
    if (Math.abs(power) > 120) {
      onVote(power > 0);
    } else {
      void animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 });
    }
  };

  return (
    <motion.div
      className="absolute inset-0 touch-none"
      style={{ x: top ? x : 0, rotate: top ? rotate : 0, zIndex: 10 - depth }}
      initial={{ scale: 0.9, y: 30, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.05, y: depth * 14, opacity: depth > 1 ? 0.6 : 1 }}
      variants={{ gone: (dir: number) => ({ x: dir * 600, opacity: 0, rotate: dir * 25, transition: { duration: 0.35 } }) }}
      exit="gone"
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      drag={top ? 'x' : false}
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      dragSnapToOrigin={false}
      onDragEnd={top ? onDragEnd : undefined}
      whileDrag={{ cursor: 'grabbing' }}
    >
      <div className="relative size-full overflow-hidden rounded-[2rem] border border-white/10 bg-coal shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]">
        <RestaurantCover restaurant={r} className="absolute inset-0" emojiSize="text-[120px]" rounded="rounded-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
        {top && (
          <>
            <motion.span style={{ opacity: likeOpacity }} className="absolute top-8 left-6 rotate-[-16deg] rounded-xl border-4 border-mint px-3 py-1 font-display text-3xl font-black text-mint">
              ME APETECE
            </motion.span>
            <motion.span style={{ opacity: nopeOpacity }} className="absolute top-8 right-6 rotate-[16deg] rounded-xl border-4 border-nope px-3 py-1 font-display text-3xl font-black text-nope">
              PASO
            </motion.span>
          </>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5">
          <h2 className="font-display text-[38px] leading-[0.95] font-extrabold tracking-tight text-balance">{r.name}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {r.categories.map((c) => (
              <span key={c} className="rounded-full bg-white/15 px-2.5 py-1 text-sm font-semibold backdrop-blur">
                {CATEGORY_MAP[c]?.emoji} {CATEGORY_MAP[c]?.label}
              </span>
            ))}
            {r.pricePerPerson !== null && <span className="rounded-full bg-white/15 px-2.5 py-1 text-sm font-semibold backdrop-blur">{formatPrice(r.pricePerPerson)}</span>}
            {r.avgRating !== null && <span className="rounded-full bg-white/15 px-2.5 py-1 text-sm font-semibold text-sun backdrop-blur">★ {r.avgRating.toFixed(1)}</span>}
            {r.neighborhood && <span className="rounded-full bg-white/15 px-2.5 py-1 text-sm font-semibold backdrop-blur">📍 {r.neighborhood}</span>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
