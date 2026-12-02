import { useState } from 'react';
import { CATEGORY_MAP } from '../../lib/categories';
import type { Restaurant } from '../../types';

/**
 * Portada del restaurante: la foto si la hay; si no (o si falla), un degradado con el emoji
 * de su categoría a modo de "sticker", para que nunca quede un hueco gris.
 */
export function RestaurantCover({
  restaurant,
  className = '',
  emojiSize = 'text-5xl',
  rounded = 'rounded-[var(--radius-card)]',
}: {
  restaurant: Pick<Restaurant, 'name' | 'image' | 'categories'>;
  className?: string;
  emojiSize?: string;
  rounded?: string;
}) {
  const [failed, setFailed] = useState(false);
  const meta = restaurant.categories[0] ? CATEGORY_MAP[restaurant.categories[0]] : null;
  const from = meta?.from ?? '#3a3a40';
  const to = meta?.to ?? '#161618';
  const emoji = meta?.emoji ?? '🍽️';
  // Si el padre la posiciona (absolute/fixed), no forzamos `relative` (anularía su posición).
  const pos = /(^|\s)(absolute|fixed)(\s|$)/.test(className) ? '' : 'relative';

  if (restaurant.image && !failed) {
    return (
      <div className={`${pos} overflow-hidden bg-smoke ${rounded} ${className}`}>
        <img
          src={restaurant.image}
          alt={restaurant.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${pos} overflow-hidden ${rounded} ${className}`}
      style={{ background: `radial-gradient(120% 90% at 20% 10%, ${from}, ${to})` }}
      role="img"
      aria-label={restaurant.name}
    >
      <span className={`pointer-events-none absolute -right-3 -bottom-4 rotate-[-14deg] opacity-25 ${emojiSize} scale-[2.2]`} aria-hidden>
        {emoji}
      </span>
      <span className={`absolute inset-0 grid place-items-center ${emojiSize} drop-shadow-[0_8px_16px_rgba(0,0,0,0.35)]`} aria-hidden>
        {emoji}
      </span>
    </div>
  );
}
