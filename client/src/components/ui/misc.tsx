import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, Star } from 'lucide-react';
import { colorForName, initials } from '../../lib/format';
import { haptic } from '../../lib/feedback';
import { Button } from './Button';

export function Chip({
  active,
  onClick,
  children,
  emoji,
  className = '',
  size = 'md',
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  emoji?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      aria-pressed={active}
      onClick={() => {
        haptic('tick');
        onClick?.();
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition-colors ${
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm'
      } ${active ? 'border-flame bg-flame text-ink' : 'border-line bg-smoke text-soft'} ${className}`}
    >
      {emoji && <span className="text-base leading-none">{emoji}</span>}
      {children}
    </motion.button>
  );
}

export function Stars({ value, size = 14, className = '' }: { value: number | null; size?: number; className?: string }) {
  const v = value ?? 0;
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={value === null ? 'Sin valoraciones' : `${v} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-white/15" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="text-sun" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

const STAR_LABELS = ['', 'Mal', 'Regular', 'Bien', 'Muy bien', '¡Brutal!'];

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-2" role="radiogroup" aria-label="Valoración">
        {[1, 2, 3, 4, 5].map((i) => (
          <motion.button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} estrellas`}
            whileTap={{ scale: 0.8 }}
            animate={{ scale: value >= i ? 1 : 0.9, rotate: value === i ? [0, -12, 8, 0] : 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            onClick={() => {
              haptic(i === 5 ? 'success' : 'tick');
              onChange(i);
            }}
            className="grid size-14 place-items-center"
          >
            <Star className={`size-11 ${value >= i ? 'text-sun drop-shadow-[0_0_12px_rgba(255,201,60,0.55)]' : 'text-white/15'}`} fill="currentColor" strokeWidth={0} />
          </motion.button>
        ))}
      </div>
      <p className="h-6 font-display text-lg font-bold text-sun">{STAR_LABELS[value]}</p>
    </div>
  );
}

export function Avatar({ name, size = 36, ring }: { name: string; size?: number; ring?: boolean }) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full font-display font-extrabold text-ink ${ring ? 'ring-2 ring-coal' : ''}`}
      style={{ width: size, height: size, background: colorForName(name), fontSize: size * 0.4 }}
      title={name}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ names, max = 4, size = 28 }: { names: string[]; max?: number; size?: number }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className="flex -space-x-2" aria-label={names.join(', ')}>
      {shown.map((n) => (
        <Avatar key={n} name={n} size={size} ring />
      ))}
      {extra > 0 && (
        <span className="inline-grid place-items-center rounded-full bg-ash text-xs font-bold ring-2 ring-coal" style={{ width: size, height: size }}>
          +{extra}
        </span>
      )}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} aria-hidden />;
}

export function EmptyState({ emoji, title, text, action }: { emoji: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-white/12 px-6 py-10 text-center"
    >
      <span className="float mb-3 text-5xl" style={{ ['--r' as string]: '-6deg' }}>
        {emoji}
      </span>
      <h3 className="font-display text-xl font-extrabold tracking-tight">{title}</h3>
      {text && <p className="mt-1.5 max-w-xs text-[15px] text-mute">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Algo ha salido mal';
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-nope/25 bg-nope/[0.06] px-6 py-8 text-center">
      <span className="mb-2 text-4xl">🫠</span>
      <h3 className="font-display text-lg font-extrabold">Vaya, no hemos podido cargar esto</h3>
      <p className="mt-1 text-sm text-mute">{msg}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" icon={<RefreshCw className="size-4" />} onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

export function SectionTitle({ children, action, emoji }: { children: ReactNode; action?: ReactNode; emoji?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="font-display text-[22px] leading-none font-extrabold tracking-tight">
        {emoji && <span className="mr-1.5">{emoji}</span>}
        {children}
      </h2>
      {action}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        haptic('tick');
        onChange(!checked);
      }}
      className="flex w-full items-center justify-between gap-4 py-2 text-left"
    >
      <span className="text-[15px] font-medium text-soft">{label}</span>
      <span className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${checked ? 'bg-flame' : 'bg-ash'}`}>
        <motion.span
          className="absolute top-1 left-1 size-6 rounded-full bg-white shadow"
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        />
      </span>
    </button>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold tracking-wide text-mute uppercase">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-mute">{hint}</span>}
      {error && <span className="mt-1 block text-sm font-medium text-nope">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-2xl border border-line bg-smoke px-4 py-3.5 text-[16px] text-white placeholder:text-white/30 outline-none transition focus:border-flame/70 focus:bg-ash';
