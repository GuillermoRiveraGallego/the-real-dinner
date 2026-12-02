import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Hand, RotateCcw, UtensilsCrossed } from 'lucide-react';
import { FINGER_COLORS, FINGER_TIMING, loserOrder, nextFingerColor, pickFinger } from '../../lib/fingers';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { miniBurst, celebrate } from '../../lib/celebrate';

type Phase = 'idle' | 'waiting' | 'countdown' | 'tension' | 'result';

interface Finger {
  id: number;
  x: number;
  y: number;
  color: string;
  bornAt: number;
}

/**
 * Selector de dedos (estilo Chwazi).
 * - Multitáctil real: Touch Events (identifier + lista `touches` autoritativa) y, si no existen,
 *   Pointer Events (pointerId). No hay simulación con ratón.
 * - Cada círculo sigue a su identificador táctil.
 * - Cualquier cambio en el número de dedos antes del resultado reinicia la cuenta atrás.
 */
export default function FingersPage() {
  const navigate = useNavigate();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Finger>());
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const raf = useRef(0);

  const [phase, setPhaseState] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const [count, setCount] = useState(FINGER_TIMING.countdownFrom);
  const [winner, setWinner] = useState<number | null>(null);
  const [eliminated, setEliminated] = useState<Set<number>>(new Set());
  /** Dedos congelados en el momento del sorteo (siguen visibles aunque se levanten). */
  const [snapshot, setSnapshot] = useState<Finger[]>([]);
  const timers = useRef<number[]>([]);
  const hasTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 1);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const scheduleRender = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      rerender();
    });
  }, []);

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // ---------- Secuencia del juego ----------
  const decide = useCallback(() => {
    const active = [...fingers.current.values()];
    if (active.length < 2) {
      setPhase(active.length ? 'waiting' : 'idle');
      return;
    }
    const ids = active.map((f) => f.id);
    const win = pickFinger(ids);
    const order = loserOrder(ids, win);
    setSnapshot(active.map((f) => ({ ...f })));
    setWinner(win);
    setEliminated(new Set());
    setPhase('result');

    // Los perdedores desaparecen de uno en uno.
    order.forEach((id, i) => {
      later(() => {
        setEliminated((prev) => new Set(prev).add(id));
        sounds.pop();
        haptic('tick');
      }, 150 + i * FINGER_TIMING.loserStagger);
    });
    later(
      () => {
        const w = active.find((f) => f.id === win)!;
        const origin = { x: w.x / window.innerWidth, y: w.y / window.innerHeight };
        miniBurst(origin);
        celebrate(origin);
        sounds.win();
        haptic('success');
      },
      250 + order.length * FINGER_TIMING.loserStagger,
    );
  }, []);

  const startTension = useCallback(() => {
    setPhase('tension');
    const beats = Math.floor(FINGER_TIMING.tension / 300);
    for (let i = 0; i < beats; i++) {
      // Latidos cada vez más rápidos.
      const t = FINGER_TIMING.tension * (1 - Math.pow(1 - i / beats, 1.6));
      later(() => {
        sounds.heartbeat();
        haptic('heavy');
      }, t);
    }
    later(decide, FINGER_TIMING.tension);
  }, [decide]);

  const startCountdown = useCallback(() => {
    setPhase('countdown');
    const from = FINGER_TIMING.countdownFrom;
    setCount(from);
    sounds.beep();
    haptic('tap');
    for (let i = 1; i < from; i++) {
      later(() => {
        setCount(from - i);
        sounds.beep();
        haptic('tap');
      }, i * FINGER_TIMING.countdownStep);
    }
    later(() => {
      sounds.beep(true);
      startTension();
    }, from * FINGER_TIMING.countdownStep);
  }, [startTension]);

  /** Se llama cada vez que cambia el conjunto de dedos. */
  const onSetChange = useCallback(() => {
    if (phaseRef.current === 'result') return;
    clearTimers();
    const n = fingers.current.size;
    if (n >= 2) {
      setPhase('waiting');
      later(startCountdown, FINGER_TIMING.stable);
    } else {
      setPhase('idle');
    }
  }, [startCountdown]);

  const reset = useCallback(() => {
    clearTimers();
    fingers.current.clear();
    setWinner(null);
    setSnapshot([]);
    setEliminated(new Set());
    setPhase('idle');
    rerender();
  }, []);

  // ---------- Entrada táctil ----------
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;

    const add = (id: number, x: number, y: number) => {
      const used = [...fingers.current.values()].map((f) => f.color);
      fingers.current.set(id, { id, x, y, color: nextFingerColor(used), bornAt: performance.now() });
      haptic('tap');
      sounds.pop();
    };

    // --- Touch Events: la lista `touches` es la fuente de verdad (elimina dedos "fantasma"). ---
    const syncTouches = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      if (phaseRef.current === 'result') return;
      const present = new Map<number, Touch>();
      for (const t of Array.from(e.touches)) {
        if (el.contains(t.target as Node)) present.set(t.identifier, t);
      }
      let changed = false;
      for (const id of [...fingers.current.keys()]) {
        if (!present.has(id)) {
          fingers.current.delete(id);
          changed = true;
        }
      }
      for (const [id, t] of present) {
        const f = fingers.current.get(id);
        if (f) {
          f.x = t.clientX;
          f.y = t.clientY;
        } else {
          add(id, t.clientX, t.clientY);
          changed = true;
        }
      }
      if (changed) onSetChange();
      scheduleRender();
    };

    // --- Pointer Events (alternativa si no hay Touch Events) ---
    const pDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return; // sin simulación con ratón
      e.preventDefault();
      if (phaseRef.current === 'result') return;
      add(e.pointerId, e.clientX, e.clientY);
      onSetChange();
      scheduleRender();
    };
    const pMove = (e: PointerEvent) => {
      const f = fingers.current.get(e.pointerId);
      if (!f || phaseRef.current === 'result') return;
      f.x = e.clientX;
      f.y = e.clientY;
      scheduleRender();
    };
    const pUp = (e: PointerEvent) => {
      if (!fingers.current.has(e.pointerId) || phaseRef.current === 'result') return;
      fingers.current.delete(e.pointerId);
      onSetChange();
      scheduleRender();
    };

    const useTouch = 'ontouchstart' in window;
    const opts: AddEventListenerOptions = { passive: false };
    if (useTouch) {
      el.addEventListener('touchstart', syncTouches, opts);
      el.addEventListener('touchmove', syncTouches, opts);
      el.addEventListener('touchend', syncTouches, opts);
      el.addEventListener('touchcancel', syncTouches, opts);
    } else {
      el.addEventListener('pointerdown', pDown, opts);
      el.addEventListener('pointermove', pMove);
      el.addEventListener('pointerup', pUp);
      el.addEventListener('pointercancel', pUp);
    }
    const prevent = (e: Event) => e.preventDefault();
    el.addEventListener('contextmenu', prevent);
    el.addEventListener('gesturestart', prevent as EventListener); // pellizco en Safari

    // Si la app pasa a segundo plano, iOS puede no avisar de los dedos levantados.
    const onHide = () => {
      if (document.visibilityState === 'hidden' && phaseRef.current !== 'result') reset();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);

    return () => {
      el.removeEventListener('touchstart', syncTouches);
      el.removeEventListener('touchmove', syncTouches);
      el.removeEventListener('touchend', syncTouches);
      el.removeEventListener('touchcancel', syncTouches);
      el.removeEventListener('pointerdown', pDown);
      el.removeEventListener('pointermove', pMove);
      el.removeEventListener('pointerup', pUp);
      el.removeEventListener('pointercancel', pUp);
      el.removeEventListener('contextmenu', prevent);
      el.removeEventListener('gesturestart', prevent as EventListener);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onHide);
      cancelAnimationFrame(raf.current);
      clearTimers();
    };
  }, [onSetChange, reset, scheduleRender]);

  // Desbloquear audio en el primer toque (iOS).
  useEffect(() => {
    const once = () => unlockAudio();
    window.addEventListener('touchstart', once, { once: true });
    return () => window.removeEventListener('touchstart', once);
  }, []);

  const live = [...fingers.current.values()];
  const shown = phase === 'result' ? snapshot : live;
  const winnerFinger = snapshot.find((f) => f.id === winner);
  const allLosersGone = phase === 'result' && eliminated.size >= snapshot.length - 1;
  const messageOnTop = winnerFinger ? winnerFinger.y > window.innerHeight * 0.5 : false;

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink select-none" style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}>
      {/* Fondo que reacciona a la fase */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        animate={{
          background:
            phase === 'tension'
              ? ['radial-gradient(circle at 50% 50%, rgba(255,61,127,0.25), #0b0b0c 70%)', 'radial-gradient(circle at 50% 50%, rgba(255,92,26,0.35), #0b0b0c 60%)']
              : phase === 'result' && winnerFinger
                ? `radial-gradient(circle at ${winnerFinger.x}px ${winnerFinger.y}px, ${winnerFinger.color}55, #0b0b0c 65%)`
                : 'radial-gradient(circle at 50% 50%, rgba(255,92,26,0.08), #0b0b0c 70%)',
        }}
        transition={phase === 'tension' ? { duration: 0.35, repeat: Infinity, repeatType: 'reverse' } : { duration: 0.6 }}
      />

      {/* Superficie de juego: SOLO aquí se desactivan scroll y zoom */}
      <div ref={surfaceRef} className="absolute inset-0 z-10" style={{ touchAction: 'none' }} aria-label="Superficie para poner los dedos" />

      {/* Indicaciones centrales */}
      <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center px-8 text-center">
        <AnimatePresence mode="popLayout">
          {phase === 'idle' && (
            <motion.div key="idle" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }}>
              <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 1.6, repeat: Infinity }} className="mx-auto mb-5 grid size-24 place-items-center rounded-full border-2 border-dashed border-white/20">
                <Hand className="size-11 text-flame" />
              </motion.div>
              <h2 className="font-display text-[32px] leading-none font-extrabold tracking-tight">Un dedo cada uno</h2>
              <p className="mt-3 text-soft">{live.length === 1 ? '¡Bien! Falta al menos otra persona…' : 'Poned el dedo en la pantalla y no lo mováis'}</p>
              {!hasTouch && <p className="mt-6 rounded-2xl bg-sun/10 px-4 py-3 text-sm font-semibold text-sun">Este juego necesita una pantalla multitáctil. Ábrelo desde el móvil 📱</p>}
            </motion.div>
          )}
          {phase === 'waiting' && (
            <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-display text-2xl font-extrabold text-soft">
              {live.length} dedos… ¡quietos!
            </motion.p>
          )}
          {phase === 'countdown' && (
            <motion.span
              key={`c${count}`}
              initial={{ scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.9, transition: { type: 'spring', stiffness: 500, damping: 22, opacity: { duration: 0.15 } } }}
              exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.2 } }}
              className="font-display text-[160px] leading-none font-black text-white/90"
            >
              {count}
            </motion.span>
          )}
          {phase === 'tension' && (
            <motion.p key="tension" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: [0.6, 1, 0.6], scale: [1, 1.08, 1] }} transition={{ duration: 0.5, repeat: Infinity }} className="font-display text-3xl font-black tracking-tight text-flame">
              ¿Quién será…?
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Círculos de los dedos */}
      <div className="pointer-events-none absolute inset-0 z-20">
        <AnimatePresence>
          {shown.map((f) => {
            const isWinner = phase === 'result' && f.id === winner;
            const gone = phase === 'result' && eliminated.has(f.id);
            if (gone) return null;
            const size = isWinner && allLosersGone ? 210 : 116;
            return (
              <motion.div
                key={f.id}
                className="absolute"
                style={{ left: f.x, top: f.y, width: 0, height: 0 }}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0, transition: { duration: 0.35, ease: 'backIn' } }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              >
                <motion.div
                  className="absolute rounded-full"
                  style={{ border: `8px solid ${f.color}`, boxShadow: `0 0 40px ${f.color}, inset 0 0 30px ${f.color}66` }}
                  animate={{
                    width: size,
                    height: size,
                    left: -size / 2,
                    top: -size / 2,
                    scale: phase === 'tension' ? [1, 1.15, 0.95, 1] : phase === 'countdown' ? [1, 1.07, 1] : isWinner ? [1, 1.08, 1] : 1,
                    rotate: phase === 'tension' ? [0, 8, -8, 0] : 0,
                  }}
                  transition={{
                    width: { type: 'spring', stiffness: 200, damping: 14 },
                    height: { type: 'spring', stiffness: 200, damping: 14 },
                    left: { type: 'spring', stiffness: 200, damping: 14 },
                    top: { type: 'spring', stiffness: 200, damping: 14 },
                    scale: { duration: phase === 'tension' ? 0.32 : 0.8, repeat: phase === 'idle' || phase === 'waiting' ? 0 : Infinity },
                    rotate: { duration: 0.32, repeat: phase === 'tension' ? Infinity : 0 },
                  }}
                />
                <motion.div className="absolute size-12 rounded-full" style={{ left: -24, top: -24, background: f.color }} animate={{ opacity: [0.85, 0.5, 0.85] }} transition={{ duration: 1, repeat: Infinity }} />
                {/* Anillo de progreso durante la cuenta atrás */}
                {phase === 'countdown' && (
                  <svg className="absolute -rotate-90" style={{ left: -75, top: -75, width: 150, height: 150 }} viewBox="0 0 150 150">
                    <motion.circle
                      cx="75"
                      cy="75"
                      r="70"
                      fill="none"
                      stroke={f.color}
                      strokeWidth="4"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: (FINGER_TIMING.countdownFrom * FINGER_TIMING.countdownStep) / 1000, ease: 'linear' }}
                    />
                  </svg>
                )}
                {/* Partículas del ganador */}
                {isWinner && allLosersGone &&
                  Array.from({ length: 14 }, (_, i) => {
                    const ang = (i / 14) * Math.PI * 2;
                    return (
                      <motion.span
                        key={i}
                        className="absolute size-3 rounded-full"
                        style={{ left: -6, top: -6, background: FINGER_COLORS[i % FINGER_COLORS.length] }}
                        initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                        animate={{ x: Math.cos(ang) * 170, y: Math.sin(ang) * 170, opacity: 0, scale: 0.3 }}
                        transition={{ duration: 1.1, ease: 'easeOut', repeat: Infinity, repeatDelay: 0.6 }}
                      />
                    );
                  })}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Resultado */}
      <AnimatePresence>
        {phase === 'result' && allLosersGone && (
          <motion.div
            className={`absolute inset-x-0 z-30 flex flex-col items-center px-6 text-center ${messageOnTop ? 'top-[calc(env(safe-area-inset-top)+4.5rem)]' : 'bottom-[calc(env(safe-area-inset-bottom)+1.5rem)]'}`}
            initial={{ opacity: 0, y: messageOnTop ? -30 : 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.2 }}
          >
            <p className="font-display text-[34px] leading-[0.95] font-black tracking-tight text-balance drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)]">
              ¡Te toca elegir
              <br />
              dónde cenamos!
            </p>
            <div className="mt-5 flex gap-2.5">
              <button onClick={reset} className="flex h-14 items-center gap-2 rounded-2xl bg-white px-6 font-bold text-ink shadow-xl active:scale-95">
                <RotateCcw className="size-5" /> Otra vez
              </button>
              <button onClick={() => navigate('/restaurantes')} className="flex h-14 items-center gap-2 rounded-2xl bg-white/15 px-5 font-bold backdrop-blur active:scale-95">
                <UtensilsCrossed className="size-5" /> Ver sitios
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cabecera mínima (fuera de la superficie táctil) */}
      <div className="absolute top-0 left-0 z-40 flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <button onClick={() => navigate('/decidir')} aria-label="Volver" className="grid size-11 place-items-center rounded-full bg-white/[0.08] backdrop-blur active:scale-90">
          <ArrowLeft className="size-5" />
        </button>
        {phase !== 'idle' && phase !== 'result' && <span className="rounded-full bg-white/[0.08] px-3 py-1.5 text-sm font-bold backdrop-blur">{live.length} jugadores</span>}
      </div>
    </div>
  );
}
