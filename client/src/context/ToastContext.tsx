import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, CircleAlert, Info, WifiOff } from 'lucide-react';
import { haptic } from '../lib/feedback';

type Kind = 'success' | 'error' | 'info' | 'offline';
interface Toast {
  id: number;
  kind: Kind;
  message: string;
  action?: { label: string; onClick: () => void };
}

interface ToastCtx {
  show: (message: string, kind?: Kind, action?: Toast['action'], durationMs?: number) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const Ctx = createContext<ToastCtx | null>(null);

const ICONS = { success: CheckCircle2, error: CircleAlert, info: Info, offline: WifiOff };
const TONES = {
  success: 'text-mint',
  error: 'text-nope',
  info: 'text-flame',
  offline: 'text-sun',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback<ToastCtx['show']>(
    (message, kind = 'info', action, durationMs) => {
      const id = ++seq.current;
      setToasts((t) => [...t.slice(-2), { id, kind, message, action }]);
      if (kind === 'error') haptic('warning');
      if (kind === 'success') haptic('tap');
      setTimeout(() => dismiss(id), durationMs ?? (action ? 10_000 : kind === 'error' ? 5000 : 3000));
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({ show, success: (m: string) => show(m, 'success'), error: (m: string) => show(m, 'error') }),
    [show],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {createPortal(
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = ICONS[t.kind];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -24, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-smoke/95 px-4 py-3 shadow-2xl shadow-black/60 backdrop-blur-xl"
                role={t.kind === 'error' ? 'alert' : 'status'}
                onClick={() => dismiss(t.id)}
              >
                <Icon className={`size-5 shrink-0 ${TONES[t.kind]}`} />
                <p className="flex-1 text-[15px] leading-snug font-medium">{t.message}</p>
                {t.action && (
                  <button
                    className="rounded-full bg-flame px-3 py-1.5 text-sm font-bold text-ink"
                    onClick={(e) => {
                      e.stopPropagation();
                      t.action!.onClick();
                      dismiss(t.id);
                    }}
                  >
                    {t.action.label}
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast fuera de ToastProvider');
  return ctx;
}
