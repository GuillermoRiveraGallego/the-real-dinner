import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Info, RotateCcw, X } from 'lucide-react';
import type { DecisionMethod, Restaurant } from '../../types';
import { RestaurantCover } from '../restaurant/RestaurantCover';
import { Button } from '../ui/Button';
import { celebrate } from '../../lib/celebrate';
import { haptic, sounds } from '../../lib/feedback';
import { whatsappShareUrl } from '../../lib/share';
import { METHODS, CATEGORY_MAP } from '../../lib/categories';
import { formatPrice } from '../../lib/format';
import { useDraw } from '../../context/DrawContext';

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.07c-.24.68-1.42 1.3-1.95 1.35-.5.05-1.13.07-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.2.72-.84.92-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.21.55.33.07.12.07.7-.17 1.37Z" />
    </svg>
  );
}

/** Pantalla de celebración con el restaurante ganador. Confirmar abre el registro de cena (no se registra solo). */
export function WinnerOverlay({
  restaurant,
  method,
  onAgain,
  onClose,
  title = '¡Esta noche cenamos en…',
  extra,
}: {
  restaurant: Restaurant | null;
  method: DecisionMethod;
  onAgain: () => void;
  onClose: () => void;
  title?: string;
  extra?: ReactNode;
}) {
  const { confirmVisit } = useDraw();

  useEffect(() => {
    if (!restaurant) return;
    celebrate();
    sounds.win();
    haptic('success');
  }, [restaurant]);

  return createPortal(
    <AnimatePresence>
      {restaurant && (
        <motion.div className="fixed inset-0 z-[75] overflow-y-auto bg-ink/95 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Resultado">
          <div className="rays pointer-events-none fixed top-1/2 left-1/2 size-[180vmax] -translate-x-1/2 -translate-y-1/2" />
          <div className="relative mx-auto flex min-h-full max-w-lg flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            <div className="flex justify-end">
              <button onClick={onClose} aria-label="Cerrar" className="grid size-11 place-items-center rounded-full bg-white/10 active:scale-90">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
              <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="font-display text-xl font-bold text-flame-200">
                {title}
              </motion.p>
              <motion.div
                initial={{ scale: 0.2, rotate: -25, opacity: 0 }}
                animate={{ scale: 1, rotate: -3, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.15 }}
                className="mt-5 w-[min(78vw,300px)] rounded-[2rem] bg-white p-2.5 pb-4 text-ink shadow-[0_30px_80px_-10px_rgba(255,92,26,0.7)]"
              >
                <RestaurantCover restaurant={restaurant} className="aspect-[4/3] w-full" emojiSize="text-7xl" rounded="rounded-[1.6rem]" />
                <h2 className="mt-3 px-2 font-display text-[34px] leading-[0.95] font-extrabold tracking-tight text-balance">{restaurant.name}</h2>
                <p className="mt-1.5 px-2 text-sm font-semibold text-black/55">
                  {[restaurant.categories.map((c) => `${CATEGORY_MAP[c]?.emoji} ${CATEGORY_MAP[c]?.label}`).join(' '), restaurant.neighborhood, formatPrice(restaurant.pricePerPerson)].filter(Boolean).join(' · ') ||
                    '¡A la aventura!'}
                </p>
              </motion.div>
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-soft">
                {METHODS[method].emoji} Decidido con {METHODS[method].label.toLowerCase()}
              </motion.span>
              {extra}
            </div>

            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, type: 'spring', stiffness: 260, damping: 24 }} className="space-y-2.5">
              <Button
                block
                size="xl"
                icon={<CalendarCheck className="size-6" />}
                onClick={() => {
                  confirmVisit({ restaurant, method });
                  onClose();
                }}
              >
                ¡Vamos! Confirmar cena
              </Button>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="secondary" size="lg" icon={<RotateCcw className="size-5" />} onClick={onAgain} className="px-2 text-sm">
                  Repetir
                </Button>
                <Link to={`/restaurantes/${restaurant.id}`} onClick={onClose} className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-line bg-smoke px-2 text-sm font-bold active:scale-95">
                  <Info className="size-5" /> Ver
                </Link>
                <a
                  href={whatsappShareUrl(restaurant, METHODS[method].label)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-2 text-sm font-bold text-ink active:scale-95"
                >
                  <WhatsAppIcon /> Enviar
                </a>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
