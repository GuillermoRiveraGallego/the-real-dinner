/** Piezas compartidas por los juegos de sobremesa (Bomba, Frente, Termómetro, Prohibida, Stop). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Check, Minus, Plus, Trophy } from 'lucide-react';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/misc';
import { Sheet } from '../ui/Sheet';
import { useEditGate } from '../restaurant/EditGate';
import { useUser } from '../../context/UserContext';
import { useToast } from '../../context/ToastContext';
import { addMatch, ensureGame } from '../../lib/rankings';
import { GROUP_ENABLED } from '../../lib/groupData';
import { placesFromScores } from '../../lib/partyGames';
import { haptic, sounds } from '../../lib/feedback';

/** Fondo con un brillo que respira, del color del juego. */
export function GlowBackdrop({ color }: { color: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <motion.div
        className="absolute top-[-20%] left-1/2 size-[140vmax] -translate-x-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${color}33 0%, transparent 55%)` }}
        animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2.5 flex items-end justify-between gap-2">
        <h2 className="font-display text-xl leading-none font-extrabold tracking-tight">{title}</h2>
        {hint && <span className="text-sm text-mute">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Cabecera de portada de cada juego, con botón de reglas. */
export function GameHero({ gradient, title, emoji, onRules }: { gradient: string; title: string; emoji: string; onRules: () => void }) {
  return (
    <div className={`relative mt-2 overflow-hidden rounded-[2rem] bg-gradient-to-br ${gradient} p-5`}>
      <div className="relative z-10 max-w-[66%]">
        <p className="font-display text-[28px] leading-[0.95] font-extrabold tracking-tight">{title}</p>
        <button onClick={onRules} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-xs font-bold active:scale-95">
          <BookOpen className="size-3.5" /> Cómo se juega
        </button>
      </div>
      <motion.span
        className="absolute top-1/2 right-4 -translate-y-1/2 text-[88px] leading-none drop-shadow-xl"
        animate={{ rotate: [-8, 8, -8], y: [0, -6, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        {emoji}
      </motion.span>
    </div>
  );
}

export interface Rule {
  emoji: string;
  title: string;
  text: string;
}

export function RulesSheet({ open, onClose, rules, footer }: { open: boolean; onClose: () => void; rules: Rule[]; footer?: ReactNode }) {
  return (
    <Sheet open={open} onClose={onClose} title="Cómo se juega">
      <ol className="space-y-3 pt-1 pb-4">
        {rules.map((r, i) => (
          <li key={r.title} className="flex gap-3 rounded-2xl bg-smoke p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ash text-xl">{r.emoji}</span>
            <div>
              <p className="font-display font-extrabold">
                {i + 1}. {r.title}
              </p>
              <p className="mt-0.5 text-sm text-soft">{r.text}</p>
            </div>
          </li>
        ))}
        {footer && <li className="rounded-2xl border border-sun/30 bg-sun/10 p-3.5 text-sm text-sun">{footer}</li>}
      </ol>
    </Sheet>
  );
}

export function Stepper({ value, min, max, onChange, render }: { value: number; min: number; max: number; onChange: (v: number) => void; render?: (v: number) => ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <button aria-label="Menos" disabled={value <= min} onClick={() => (haptic('tick'), onChange(value - 1))} className="grid size-11 place-items-center rounded-xl bg-ash disabled:opacity-30 active:scale-90">
        <Minus className="size-5" />
      </button>
      <span className="min-w-10 text-center font-display text-2xl font-extrabold">{render ? render(value) : value}</span>
      <button aria-label="Más" disabled={value >= max} onClick={() => (haptic('tick'), onChange(value + 1))} className="grid size-11 place-items-center rounded-xl bg-ash disabled:opacity-30 active:scale-90">
        <Plus className="size-5" />
      </button>
    </div>
  );
}

/** Fila de opciones tipo segmento dentro de una tarjeta de ajustes. */
export function OptionRow<T extends string | number>({ label, value, options, onChange, accent }: { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; accent: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="text-[15px] font-medium text-soft">{label}</span>
      <div className="flex shrink-0 gap-1 rounded-full bg-ink/60 p-1">
        {options.map((o) => {
          const on = o.v === value;
          return (
            <button
              key={String(o.v)}
              onClick={() => (haptic('tick'), onChange(o.v))}
              className={`h-8 rounded-full px-3 text-[13px] font-bold transition-colors ${on ? 'text-ink' : 'text-mute'}`}
              style={on ? { background: accent } : undefined}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Cuenta atrás en segundos que no deriva aunque el móvil vaya lento. */
export function useCountdown(seconds: number, running: boolean, onEnd: () => void, beeps = 5) {
  const [left, setLeft] = useState(seconds);
  const end = useRef(0);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    if (!running) return;
    end.current = Date.now() + left * 1000;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft((prev) => {
        if (l !== prev) {
          if (l > 0 && l <= beeps) sounds.beep();
          if (l === 0) {
            sounds.beep(true);
            haptic('warning');
            setTimeout(() => cb.current(), 0);
          }
        }
        return l;
      });
    }, 150);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const reset = (s = seconds) => setLeft(s);
  return { left, reset };
}

/** Barra de tiempo grande. */
export function TimeBar({ left, total, color }: { left: number; total: number; color: string }) {
  const danger = left <= 5;
  return (
    <div className="flex items-center gap-3">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full rounded-full" style={{ background: danger ? '#ff3d5a' : color }} animate={{ width: `${(left / total) * 100}%` }} transition={{ duration: 0.3, ease: 'linear' }} />
      </div>
      <span className={`w-12 text-right font-display text-3xl font-extrabold tabular-nums ${danger ? 'text-[#ff3d5a]' : ''}`}>{left}</span>
    </div>
  );
}

/** Pantalla «pásale el móvil a…». */
export function PassPhone({ name, title, text, cta, onReady, color }: { name?: string; title: ReactNode; text?: ReactNode; cta: string; onReady: () => void; color: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center">
      {name && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
          <Avatar name={name} size={104} ring />
        </motion.div>
      )}
      <h2 className="mt-5 font-display text-[34px] leading-[0.95] font-extrabold tracking-tight">{title}</h2>
      {text && <p className="mt-3 max-w-xs text-[15px] text-soft">{text}</p>}
      <Button size="xl" onClick={onReady} className="mt-10 w-full max-w-xs !text-ink" style={{ background: color }}>
        {cta}
      </Button>
    </div>
  );
}

/** Marcador en chips, ordenado. */
export function ScoreChips({ scores, unit = '', lowerIsBetter }: { scores: Record<string, number>; unit?: string; lowerIsBetter?: boolean }) {
  const rows = placesFromScores(scores, !lowerIsBetter);
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {rows.map((r) => (
        <span key={r.name} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pr-3 pl-1 text-sm font-semibold">
          <Avatar name={r.name} size={24} />
          {r.place === 1 ? '👑 ' : ''}
          {r.name}{' '}
          <b className="text-sun">
            {r.score}
            {unit}
          </b>
        </span>
      ))}
    </div>
  );
}

/** Botón para guardar la partida en Rankings (pide el código del grupo una vez). */
export function SaveToRankings({ game, emoji, scores, lowerIsBetter, note }: { game: string; emoji: string; scores: Record<string, number>; lowerIsBetter?: boolean; note: string }) {
  const { name: me } = useUser();
  const toast = useToast();
  const gate = useEditGate();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!GROUP_ENABLED || Object.keys(scores).length < 2) return null;
  const save = () =>
    gate.run(async () => {
      setSaving(true);
      try {
        const g = await ensureGame(game, emoji, me ?? '');
        await addMatch(
          g.id,
          placesFromScores(scores, !lowerIsBetter).map(({ name, place }) => ({ name, place })),
          note,
          me ?? '',
        );
        setSaved(true);
        haptic('success');
        toast.success('Guardado en Rankings 🏆');
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setSaving(false);
      }
    });
  return (
    <>
      <Button variant="secondary" loading={saving} disabled={saved} onClick={save} icon={saved ? <Check className="size-5" /> : <Trophy className="size-5" />}>
        {saved ? 'Guardada' : 'A Rankings'}
      </Button>
      {gate.sheet}
    </>
  );
}

/** Botón principal con degradado del juego. */
export function BigButton({ gradient, children, ...rest }: { gradient: string; children: ReactNode; onClick?: () => void; disabled?: boolean; icon?: ReactNode; className?: string }) {
  return (
    <Button block size="xl" {...rest} className={`!bg-gradient-to-r ${gradient} !text-white shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] ${rest.className ?? ''}`}>
      {children}
    </Button>
  );
}
