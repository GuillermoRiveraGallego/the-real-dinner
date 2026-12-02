import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** No cerrar al tocar fuera (p. ej. durante un guardado). */
  persistent?: boolean;
}

/** Hoja inferior estilo iOS: arrastrar hacia abajo para cerrar. */
export function Sheet({ open, onClose, title, children, footer, persistent }: SheetProps) {
  const drag = useDragControls();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !persistent && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, persistent]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true">
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !persistent && onClose()}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-lg flex-col rounded-t-[2rem] border-t border-line bg-coal shadow-[0_-20px_60px_rgba(0,0,0,0.6)]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (!persistent && (info.offset.y > 120 || info.velocity.y > 600)) onClose();
            }}
          >
            <div
              className="flex shrink-0 cursor-grab touch-none flex-col items-center px-5 pt-3 pb-2"
              onPointerDown={(e) => drag.start(e)}
            >
              <div className="h-1.5 w-11 rounded-full bg-white/20" />
              {title && (
                <div className="mt-3 flex w-full items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-extrabold tracking-tight">{title}</h2>
                  <button
                    aria-label="Cerrar"
                    className="grid size-9 place-items-center rounded-full bg-white/[0.07] active:scale-90"
                    onClick={onClose}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <X className="size-5" />
                  </button>
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
            {footer && <div className="shrink-0 border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.9rem)]">{footer}</div>}
            {!footer && <div className="pb-[env(safe-area-inset-bottom)]" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
