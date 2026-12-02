import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Sparkles } from 'lucide-react';
import type { Restaurant } from '../../types';
import { CATEGORY_MAP } from '../../lib/categories';
import { formatPrice, formatRelative, plural } from '../../lib/format';
import { RestaurantCover } from './RestaurantCover';
import { Stars } from '../ui/misc';

export function PendingBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-sun px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-ink uppercase ${className}`}>
      <Sparkles className="size-3" /> Por probar
    </span>
  );
}

/** Fila de la lista de restaurantes. */
export function RestaurantCard({ r, index = 0 }: { r: Restaurant; index?: number }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: Math.min(index, 8) * 0.03, type: 'spring', stiffness: 400, damping: 34 }}
    >
      <Link
        to={`/restaurantes/${r.id}`}
        className="flex gap-3.5 rounded-[var(--radius-card)] border border-line bg-coal p-2.5 transition active:scale-[0.98] active:bg-smoke"
      >
        <RestaurantCover restaurant={r} className="size-[92px] shrink-0" emojiSize="text-4xl" rounded="rounded-[1.1rem]" />
        <div className="flex min-w-0 flex-1 flex-col justify-center py-0.5 pr-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-display text-lg leading-tight font-extrabold tracking-tight">{r.name}</h3>
            {r.pricePerPerson !== null && <span className="shrink-0 text-sm font-bold text-flame-300">{formatPrice(r.pricePerPerson)}</span>}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[13px] text-mute">
            {r.avgRating !== null ? (
              <>
                <Stars value={r.avgRating} size={12} />
                <span className="font-semibold text-soft">{r.avgRating.toFixed(1)}</span>
                <span>({r.reviewCount})</span>
              </>
            ) : (
              <span>Sin valoraciones</span>
            )}
          </div>
          <div className="mt-1.5 flex min-w-0 items-center gap-1.5 overflow-hidden">
            {r.pending && <PendingBadge />}
            {r.categories.slice(0, 2).map((c) => (
              <span key={c} className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-soft">
                {CATEGORY_MAP[c]?.emoji} {CATEGORY_MAP[c]?.label}
              </span>
            ))}
          </div>
          <p className="mt-1.5 flex items-center gap-1 truncate text-xs text-mute">
            {r.neighborhood && (
              <>
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{r.neighborhood}</span>
                <span>·</span>
              </>
            )}
            <span className="truncate">
              {r.visitCount > 0 ? `${plural(r.visitCount, 'visita', 'visitas')} · ${formatRelative(r.lastVisitAt!)}` : 'Nunca hemos ido'}
            </span>
          </p>
        </div>
      </Link>
    </motion.div>
  );
}

/** Tarjeta vertical para carruseles horizontales. */
export function RestaurantTile({ r, badge }: { r: Restaurant; badge?: React.ReactNode }) {
  return (
    <Link to={`/restaurantes/${r.id}`} className="block w-40 shrink-0 snap-start transition active:scale-95">
      <div className="relative">
        <RestaurantCover restaurant={r} className="aspect-[4/5] w-full" emojiSize="text-5xl" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 rounded-b-[var(--radius-card)] bg-gradient-to-t from-black/75 to-transparent" />
        {badge && <div className="absolute top-2.5 left-2.5">{badge}</div>}
        {r.avgRating !== null && (
          <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/55 px-2 py-0.5 text-xs font-bold text-sun backdrop-blur">
            ★ {r.avgRating.toFixed(1)}
          </span>
        )}
      </div>
      <p className="mt-2 truncate px-0.5 font-display text-[15px] leading-tight font-bold">{r.name}</p>
      <p className="truncate px-0.5 text-xs text-mute">
        {[r.categories[0] && CATEGORY_MAP[r.categories[0]]?.label, r.neighborhood].filter(Boolean).join(' · ') || 'Por completar'}
      </p>
    </Link>
  );
}
