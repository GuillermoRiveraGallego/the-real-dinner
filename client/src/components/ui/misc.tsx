import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { colorForName, initials } from '../../lib/format';
import { haptic } from '../../lib/feedback';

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

export const inputClass =
  'w-full rounded-2xl border border-line bg-smoke px-4 py-3.5 text-[16px] text-white placeholder:text-white/30 outline-none transition focus:border-flame/70 focus:bg-ash';
