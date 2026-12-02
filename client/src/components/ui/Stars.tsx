import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { haptic } from '../../lib/feedback';

/** Estrellas de solo lectura (admite medias, p. ej. 3,5). */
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

const LABELS = ['Sin estrellas (solo comentario)', 'Mal', 'Regular', 'Bien', 'Muy bien', '¡Brutal!'];

/** Selector de 1–5 estrellas. Tocar la estrella elegida otra vez la quita (comentario sin nota). */
export function StarInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const v = value ?? 0;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex gap-1.5" role="radiogroup" aria-label="Valoración">
        {[1, 2, 3, 4, 5].map((i) => (
          <motion.button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} estrellas`}
            whileTap={{ scale: 0.8 }}
            animate={{ scale: v >= i ? 1 : 0.9 }}
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            onClick={() => {
              haptic(i === 5 ? 'success' : 'tick');
              onChange(value === i ? null : i);
            }}
            className="grid size-12 place-items-center"
          >
            <Star className={`size-10 ${v >= i ? 'text-sun drop-shadow-[0_0_12px_rgba(255,201,60,0.55)]' : 'text-white/15'}`} fill="currentColor" strokeWidth={0} />
          </motion.button>
        ))}
      </div>
      <p className={`h-5 text-sm font-bold ${value ? 'font-display text-base text-sun' : 'text-mute'}`}>{LABELS[v]}</p>
    </div>
  );
}
