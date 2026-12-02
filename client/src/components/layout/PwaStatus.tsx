import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { WifiOff } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useOnline } from '../../hooks/useOnline';
import { useToast } from '../../context/ToastContext';

/** Banner de "sin conexión": avisa de que los datos pueden estar desactualizados y no se puede guardar. */
export function OfflineBanner() {
  const online = useOnline();
  return createPortal(
    <AnimatePresence>
      {!online && (
        <motion.div
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          className="fixed inset-x-0 top-0 z-[90] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]"
          role="status"
        >
          <div className="flex items-center gap-2 rounded-full border border-sun/30 bg-ink/90 px-4 py-2 text-sm font-semibold text-sun shadow-xl backdrop-blur">
            <WifiOff className="size-4" />
            Sin conexión · solo lectura
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Registro del service worker con aviso de nueva versión (el usuario decide cuándo recargar). */
export function UpdatePrompt() {
  const toast = useToast();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Comprueba si hay versión nueva cada hora mientras la app está abierta.
      if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (offlineReady) {
      toast.show('Lista para usarse sin conexión 📲', 'info');
      setOfflineReady(false);
    }
  }, [offlineReady, setOfflineReady, toast]);

  useEffect(() => {
    if (needRefresh) {
      toast.show('¡Hay una versión nueva de la app!', 'info', { label: 'Actualizar', onClick: () => void updateServiceWorker(true) }, 60_000);
      setNeedRefresh(false);
    }
  }, [needRefresh, setNeedRefresh, toast, updateServiceWorker]);

  return null;
}
