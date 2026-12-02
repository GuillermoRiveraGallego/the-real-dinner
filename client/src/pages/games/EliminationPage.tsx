import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal, Swords, Undo2 } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { DrawSettings, useCandidates } from '../../components/games/DrawSettings';
import { WinnerOverlay } from '../../components/games/WinnerOverlay';
import { RestaurantCover } from '../../components/restaurant/RestaurantCover';
import { Button } from '../../components/ui/Button';
import { ErrorState, Skeleton } from '../../components/ui/misc';
import { Sheet } from '../../components/ui/Sheet';
import { choose, createTournament, currentMatch, matchProgress, roundName, totalMatches, type Tournament } from '../../lib/tournament';
import { CATEGORY_MAP } from '../../lib/categories';
import { formatPrice } from '../../lib/format';
import { haptic, sounds } from '../../lib/feedback';
import type { Restaurant } from '../../types';

export default function EliminationPage() {
  const { candidates, isPending, error, refetch } = useCandidates();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pool, setPool] = useState<Restaurant[]>([]);
  const [history, setHistory] = useState<Tournament[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [showWinner, setShowWinner] = useState(false);

  const t = history[history.length - 1] ?? null;
  const byId = useMemo(() => new Map(pool.map((r) => [r.id, r])), [pool]);

  const start = () => {
    setPool(candidates);
    setHistory([createTournament(candidates.map((r) => r.id))]);
    setPicked(null);
    haptic('heavy');
    sounds.whoosh();
  };

  const pick = (id: string) => {
    if (!t || picked) return;
    setPicked(id);
    haptic('heavy');
    sounds.nope();
    setTimeout(() => {
      const next = choose(t, id);
      setHistory((h) => [...h, next]);
      setPicked(null);
      if (next.champion) setTimeout(() => setShowWinner(true), 300);
      else sounds.pop();
    }, 750);
  };

  const undo = () => {
    if (history.length <= 1 || picked) return;
    haptic('tick');
    setHistory((h) => h.slice(0, -1));
  };

  // ---------- Preparación ----------
  if (!t) {
    return (
      <div className="flex min-h-dvh flex-col">
        <GameHeader title="Eliminación" subtitle="Solo puede quedar uno" />
        <div className="flex-1 px-4">
          <div className="mt-2 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-grape to-[#3b0764] p-5">
            <Swords className="size-9 text-sun" />
            <p className="mt-2 font-display text-2xl leading-tight font-extrabold">Duelos a muerte</p>
            <p className="mt-1 text-[15px] text-white/85">Dos restaurantes cara a cara. El grupo elige uno y el otro, fuera. Así hasta coronar al campeón de la noche.</p>
          </div>
          {isPending ? (
            <Skeleton className="mt-4 h-24" />
          ) : error ? (
            <div className="mt-4"><ErrorState error={error} onRetry={refetch} /></div>
          ) : (
            <button onClick={() => setSettingsOpen(true)} className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-line bg-coal p-4 text-left active:bg-smoke">
              <SlidersHorizontal className="size-5 text-flame" />
              <span className="flex-1">
                <span className="block font-bold">{candidates.length} aspirantes</span>
                <span className="block text-sm text-mute">{candidates.length >= 2 ? `${totalMatches(candidates.length)} duelos en total · toca para filtrar` : 'Toca para ajustar los filtros'}</span>
              </span>
            </button>
          )}
        </div>
        <div className="px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <Button block size="xl" disabled={candidates.length < 2} onClick={start} icon={<Swords className="size-6" />}>
            {candidates.length < 2 ? 'Necesitas al menos 2' : '¡Que empiece el torneo!'}
          </Button>
        </div>
        <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Aspirantes" footer={<Button block size="lg" onClick={() => setSettingsOpen(false)}>Listo · {candidates.length}</Button>}>
          <DrawSettings />
        </Sheet>
      </div>
    );
  }

  const match = currentMatch(t);
  const progress = matchProgress(t);
  const champion = t.champion ? byId.get(t.champion) ?? null : null;
  const roundByes = t.byes.filter((id) => !t.history.some((h) => h.round === t.round && (h.winner === id || h.loser === id)));
  const played = history.length - 1;

  return (
    <div className="flex min-h-dvh flex-col overflow-hidden">
      <GameHeader
        title={champion ? '¡Tenemos campeón!' : roundName(t.roundSize, t.round)}
        subtitle={champion ? `${played} duelos` : `Duelo ${progress.current} de ${progress.total} · ${played}/${totalMatches(pool.length)} en total`}
        onBack={() => setHistory([])}
        right={
          <button onClick={undo} disabled={history.length <= 1 || !!picked} aria-label="Deshacer" className="grid size-11 place-items-center rounded-full bg-white/[0.08] text-sun disabled:opacity-30 active:scale-90">
            <Undo2 className="size-5" />
          </button>
        }
      />

      {/* Supervivientes */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 py-2">
        {pool.map((r) => {
          const out = t.eliminated.includes(r.id);
          const fighting = match?.includes(r.id);
          return (
            <motion.div key={r.id} layout animate={{ opacity: out ? 0.25 : 1, scale: fighting ? 1.08 : 1 }} className={`relative shrink-0 rounded-xl ${fighting ? 'ring-2 ring-sun' : ''}`}>
              <RestaurantCover restaurant={r} className={`size-10 ${out ? 'grayscale' : ''}`} emojiSize="text-lg" rounded="rounded-xl" />
              {out && <span className="absolute inset-0 grid place-items-center text-lg font-black text-nope">✕</span>}
            </motion.div>
          );
        })}
      </div>

      {roundByes.length > 0 && !champion && (
        <p className="px-4 text-center text-xs font-semibold text-mute">🍀 {roundByes.map((id) => byId.get(id)?.name).join(', ')} pasa directo a la siguiente ronda</p>
      )}

      {/* Duelo */}
      <div className="relative flex flex-1 flex-col gap-3 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <AnimatePresence mode="popLayout">
          {match &&
            match.map((id, i) => {
              const r = byId.get(id)!;
              const state = picked === null ? 'idle' : picked === id ? 'win' : 'lose';
              return (
                <DuelCard key={`${t.round}-${played}-${id}`} r={r} side={i === 0 ? 'top' : 'bottom'} state={state} onPick={() => pick(id)} disabled={!!picked} />
              );
            })}
        </AnimatePresence>
        {match && (
          <motion.div
            key={`vs-${played}`}
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: picked ? 0 : 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.15 }}
            className="pointer-events-none absolute top-1/2 left-1/2 z-20 -mt-1 grid size-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-sun font-display text-2xl font-black text-ink shadow-[0_0_0_6px_#0b0b0c,0_10px_40px_rgba(255,201,60,0.5)]"
          >
            VS
          </motion.div>
        )}
        {champion && !showWinner && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <p className="text-6xl">🏆</p>
            <p className="font-display text-3xl font-extrabold">{champion.name}</p>
            <Button onClick={() => setShowWinner(true)}>Ver celebración</Button>
          </div>
        )}
      </div>

      <WinnerOverlay
        restaurant={showWinner ? champion : null}
        method="eliminacion"
        title="🏆 El campeón de la noche es…"
        onClose={() => setShowWinner(false)}
        onAgain={() => {
          setShowWinner(false);
          start();
        }}
      />
    </div>
  );
}

function DuelCard({ r, side, state, onPick, disabled }: { r: Restaurant; side: 'top' | 'bottom'; state: 'idle' | 'win' | 'lose'; onPick: () => void; disabled: boolean }) {
  const from = side === 'top' ? -1 : 1;
  return (
    <motion.button
      layout
      onClick={onPick}
      disabled={disabled}
      className="relative min-h-0 flex-1 overflow-hidden rounded-[1.75rem] border border-white/10 text-left"
      initial={{ opacity: 0, x: from * 300, rotate: from * 8 }}
      animate={
        state === 'lose'
          ? { x: [0, -10, 10, -6, 0], filter: 'grayscale(1) brightness(0.5)', scale: 0.94, opacity: 1, rotate: 0 }
          : state === 'win'
            ? { scale: 1.03, opacity: 1, x: 0, rotate: 0, filter: 'grayscale(0) brightness(1.1)' }
            : { opacity: 1, x: 0, rotate: 0, scale: 1, filter: 'grayscale(0) brightness(1)' }
      }
      exit={state === 'lose' || state === 'idle' ? { y: from * -40 + 600, rotate: from * 25, opacity: 0, transition: { duration: 0.45, ease: 'backIn' } } : { opacity: 0, scale: 1.1, transition: { duration: 0.25 } }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
    >
      <RestaurantCover restaurant={r} className="absolute inset-0" emojiSize="text-8xl" rounded="rounded-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      {state === 'win' && <motion.div className="absolute inset-0 rounded-[1.75rem] ring-4 ring-sun ring-inset" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.6, 1] }} transition={{ duration: 0.5 }} />}
      <AnimatePresence>
        {state === 'lose' && (
          <motion.span
            initial={{ scale: 3, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[5px] border-nope px-4 py-1 font-display text-4xl font-black text-nope"
          >
            ELIMINADO
          </motion.span>
        )}
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 p-4">
        <h2 className="font-display text-[30px] leading-none font-extrabold tracking-tight">{r.name}</h2>
        <p className="mt-1 truncate text-sm font-semibold text-white/75">
          {[r.categories.map((c) => `${CATEGORY_MAP[c]?.emoji} ${CATEGORY_MAP[c]?.label}`).join(' '), formatPrice(r.pricePerPerson), r.avgRating !== null ? `★ ${r.avgRating.toFixed(1)}` : null]
            .filter(Boolean)
            .join(' · ') || 'Toca para salvarlo'}
        </p>
      </div>
    </motion.button>
  );
}
