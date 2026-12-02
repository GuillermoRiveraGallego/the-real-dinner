import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { haptic } from '../../lib/feedback';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'light';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-flame text-ink shadow-[0_10px_30px_-10px_rgba(255,92,26,0.8)] active:bg-flame-600',
  secondary: 'bg-smoke text-white border border-line active:bg-ash',
  ghost: 'bg-transparent text-soft active:bg-white/5',
  danger: 'bg-nope/15 text-nope border border-nope/30 active:bg-nope/25',
  light: 'bg-white text-ink active:bg-white/90',
};
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-full',
  md: 'h-12 px-5 text-[15px] gap-2 rounded-2xl',
  lg: 'h-14 px-6 text-base gap-2.5 rounded-2xl',
  xl: 'h-16 px-7 text-lg gap-3 rounded-3xl',
};

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, block, className = '', children, disabled, onClick, ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={`inline-flex shrink-0 items-center justify-center font-bold [&_svg]:shrink-0 tracking-tight transition-colors disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`}
      disabled={disabled || loading}
      onClick={(e) => {
        haptic('tap');
        onClick?.(e);
      }}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" /> : icon}
      {children}
    </motion.button>
  );
});

export function IconButton({
  label,
  className = '',
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-full bg-white/[0.06] text-white backdrop-blur-md transition active:scale-90 active:bg-white/15 ${className}`}
      onClick={(e) => {
        haptic('tap');
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
