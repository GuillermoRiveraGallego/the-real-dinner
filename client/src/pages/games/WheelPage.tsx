import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { animate, motion, useAnimationControls, useMotionValue, useMotionValueEvent } from 'framer-motion';
import { Heart, SlidersHorizontal, Users } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { Wheel } from '../../components/games/Wheel';
import { WinnerOverlay } from '../../components/games/WinnerOverlay';
import { DrawSettings, useCandidates } from '../../components/games/DrawSettings';
import { Sheet } from '../../components/ui/Sheet';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/misc';
import { useDraw } from '../../context/DrawContext';
import { indexAtRotation, planSpin, WHEEL_EASE } from '../../lib/wheel';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import type { Restaurant } from '../../types';

export default function WheelPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { participants } = useDraw();
  const { candidates: filtered, all, isPending, error, refetch } = useCandidates();

  // Modo "ruleta de coincidencias" (viene del Swipe): candidatos fijados.
  const presetIds = (location.state as { candidateIds?: string[] } | null)?.candidateIds;
  const preset = useMemo(() => (presetIds ? all.filter((r) => presetIds.includes(r.id)) : null), [presetIds, all]);
  const candidates = preset ?? filtered;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [showWinner, setShowWinner] = useState(false);
  // Instantánea de los segmentos durante el giro: no puede cambiar a mitad.
  const [wheelItems, setWheelItems] = useState<Restaurant[]>([]);
  const rotation = useMotionValue(0);
  const pointer = useAnimationControls();
  const lastIdx = useRef<number | null>(null);
  const spinningRef = useRef(false);

  useEffect(() => {
    if (!spinning) {
      setWheelItems(candidates);
      setWinnerIdx(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidates]);

  const n = wheelItems.length;

  // "Tic" al cruzar cada separador: sonido, vibración y golpe del puntero.
  useMotionValueEvent(rotation, 'change', (v) => {
    if (!spinningRef.current || n < 2) return;
    const idx = indexAtRotation(v, n);
    if (idx !== lastIdx.current) {
      lastIdx.current = idx;
      sounds.tick();
      haptic('tick');
      void pointer.start({ rotate: [0, -22, 0], transition: { duration: 0.12 } });
    }
  });

  const spin = useCallback(async () => {
    if (spinningRef.current || candidates.length < 2) return;
    spinningRef.current = true;
    unlockAudio();
    haptic('heavy');
    sounds.whoosh();
    const items = candidates;
    setWheelItems(items);
    setWinnerIdx(null);
    setSpinning(true);
    // 1) Se decide el ganador con aleatoriedad criptográfica…
    const plan = planSpin(items.length, rotation.get());
    lastIdx.current = indexAtRotation(rotation.get(), items.length);
    // 2) …y la animación está calculada para terminar exactamente en él.
    await animate(rotation, rotation.get() - 14, { duration: 0.22, ease: 'easeOut' });
    await animate(rotation, plan.rotation, { duration: plan.duration, ease: WHEEL_EASE });
    const landed = indexAtRotation(rotation.get(), items.length);
    if (landed !== plan.index) console.warn('La ruleta visual no coincide con el plan', { landed, plan });
    setWinnerIdx(landed);
    spinningRef.current = false;
    setSpinning(false);
    haptic('success');
    setTimeout(() => setShowWinner(true), 650);
  }, [candidates, rotation]);

  const winner = winnerIdx !== null ? wheelItems[winnerIdx] ?? null : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <GameHeader
        title={preset ? 'Ruleta de matches' : 'La ruleta'}
        subtitle={`${candidates.length} restaurantes en juego`}
        right={
          !preset && (
            <button
              onClick={() => setSettingsOpen(true)}
              disabled={spinning}
              className="flex h-11 items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-sm font-bold disabled:opacity-40 active:scale-95"
            >
              <SlidersHorizontal className="size-4" /> Ajustes
            </button>
          )
        }
      />

      {preset && (
        <div className="mx-4 mt-1 flex items-center justify-between gap-3 rounded-2xl bg-bubble/15 px-4 py-2.5 text-sm">
          <span className="flex items-center gap-2 font-semibold text-bubble">
            <Heart className="size-4" fill="currentColor" /> Solo las coincidencias del swipe
          </span>
          <button className="font-bold text-white underline-offset-2 active:underline" onClick={() => navigate('/decidir/ruleta', { replace: true, state: null })}>
            Quitar
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-4">
        {isPending ? (
          <Skeleton className="aspect-square w-[min(86vw,400px)] rounded-full" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : n < 2 && !spinning ? (
          <EmptyState
            emoji="🎡"
            title={n === 1 ? 'Solo queda uno…' : 'No hay restaurantes en juego'}
            text={n === 1 ? `Con un único candidato (${wheelItems[0].name}) no hay ruleta que valga. Afloja los filtros.` : 'Ajusta los filtros para meter al menos dos restaurantes.'}
            action={!preset && <Button onClick={() => setSettingsOpen(true)}>Ajustar filtros</Button>}
          />
        ) : (
          <>
            <div className="relative aspect-square w-[min(88vw,420px,calc(100dvh-330px))] min-w-[240px]">
              {/* Halo */}
              <div className="absolute inset-[-8%] rounded-full bg-flame/20 blur-3xl" />
              {/* Puntero */}
              <motion.div animate={pointer} className="absolute -top-3 left-1/2 z-10 -ml-[18px] origin-[50%_20%]" style={{ width: 36 }}>
                <svg viewBox="0 0 36 46" className="w-9 drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]">
                  <path d="M18 44 L3 10 A16 16 0 1 1 33 10 Z" fill="#fff" stroke="#0b0b0c" strokeWidth="3" strokeLinejoin="round" />
                  <circle cx="18" cy="14" r="5" fill="#FF5C1A" />
                </svg>
              </motion.div>
              <motion.div
                className="relative size-full touch-none"
                onPanEnd={(_, info) => {
                  if (Math.hypot(info.velocity.x, info.velocity.y) > 250) void spin();
                }}
                whileTap={spinning ? undefined : { scale: 0.985 }}
              >
                <Wheel names={wheelItems.map((r) => r.name)} rotation={rotation} highlight={spinning ? null : winnerIdx} />
              </motion.div>
            </div>

            <p className="mt-4 h-5 text-center text-sm font-semibold text-mute">
              {spinning ? 'Girando… que nadie respire 🤞' : winner ? `🎉 ${winner.name}` : 'Pulsa el botón o lanza la ruleta con el dedo'}
            </p>
          </>
        )}
      </div>

      <div className="sticky bottom-0 space-y-3 bg-gradient-to-t from-ink via-ink to-transparent px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {participants.length > 0 && (
          <button onClick={() => !preset && setSettingsOpen(true)} className="mx-auto flex items-center gap-2 text-xs font-semibold text-mute">
            <Users className="size-4" /> {participants.join(', ')}
          </button>
        )}
        <Button block size="xl" disabled={candidates.length < 2 || spinning} onClick={spin} className="font-display text-xl tracking-wide uppercase">
          {spinning ? 'Girando…' : winner ? '¡Otra vez!' : '¡Girar!'}
        </Button>
      </div>

      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Ajustes del sorteo" footer={<Button block size="lg" onClick={() => setSettingsOpen(false)}>Listo · {filtered.length} en juego</Button>}>
        <DrawSettings />
      </Sheet>

      <WinnerOverlay
        restaurant={showWinner ? winner : null}
        method="ruleta"
        onClose={() => setShowWinner(false)}
        onAgain={() => {
          setShowWinner(false);
          setTimeout(() => void spin(), 350);
        }}
      />
    </div>
  );
}
