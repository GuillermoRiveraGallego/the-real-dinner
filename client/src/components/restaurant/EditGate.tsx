import { useCallback, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { KeyRound } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { inputClass } from '../ui/misc';
import { getSavedCode, unlockEditing } from '../../lib/restaurants';
import { haptic } from '../../lib/feedback';

/**
 * Pide el código del grupo (una sola vez por móvil) antes de crear, editar o borrar.
 * Uso: const gate = useEditGate(); gate.run(() => abrirFormulario()); y renderizar {gate.sheet}.
 */
export function useEditGate(): { run: (action: () => void) => void; sheet: ReactNode } {
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);

  const run = useCallback((action: () => void) => {
    if (getSavedCode()) return action();
    pending.current = action;
    setOpen(true);
  }, []);

  const sheet = (
    <CodeSheet
      open={open}
      onClose={() => {
        pending.current = null;
        setOpen(false);
      }}
      onUnlocked={() => {
        setOpen(false);
        const action = pending.current;
        pending.current = null;
        // Deja que se cierre esta hoja antes de abrir la siguiente.
        if (action) setTimeout(action, 250);
      }}
    />
  );
  return { run, sheet };
}

function CodeSheet({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [shake, setShake] = useState(0);

  const submit = async () => {
    if (!code.trim()) return;
    setChecking(true);
    setError('');
    try {
      if (await unlockEditing(code)) {
        haptic('success');
        setCode('');
        onUnlocked();
      } else {
        haptic('warning');
        setError('Código incorrecto');
        setShake((s) => s + 1);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} persistent={checking} title="Código del grupo">
      <form
        className="space-y-4 pt-1 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex items-center gap-3 rounded-2xl bg-smoke p-3.5 text-sm text-soft">
          <KeyRound className="size-5 shrink-0 text-flame" />
          Para guardar cambios del grupo (restaurantes, cuentas, porras, rankings…) hace falta el código del grupo. Solo te lo pediremos una vez en este móvil.
        </div>
        <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }}>
          <input
            className={`${inputClass} text-center text-lg tracking-widest`}
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="••••••••"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
            }}
            aria-label="Código del grupo"
          />
        </motion.div>
        {error && <p className="text-center text-sm font-semibold text-nope">{error}</p>}
        <Button type="submit" block size="lg" loading={checking} disabled={!code.trim()}>
          Desbloquear
        </Button>
      </form>
    </Sheet>
  );
}
