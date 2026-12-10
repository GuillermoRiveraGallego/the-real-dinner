import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from './ui/Button';
import { inputClass } from './ui/misc';
import { unlockEditing } from '../lib/restaurants';
import { haptic } from '../lib/feedback';

/** Pantalla de entrada: sin el código del grupo no se ve nada de la app. */
export function AccessGate({ onUnlocked, reason }: { onUnlocked: () => void; reason?: string }) {
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(reason ?? '');
  const [shake, setShake] = useState(0);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setErr('');
    try {
      if (await unlockEditing(code)) {
        haptic('success');
        onUnlocked();
      } else {
        haptic('warning');
        setShake((s) => s + 1);
        setErr('Ese no es el código del grupo');
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-ink">
      <div className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-flame/30 blur-[100px]" />
      <div className="pointer-events-none absolute top-1/2 -left-32 size-80 rounded-full bg-grape/20 blur-[100px]" />
      <div className="relative mx-auto flex min-h-full max-w-lg flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="grid size-20 place-items-center rounded-[1.75rem] bg-gradient-to-br from-flame to-[#c42d0a] text-ink shadow-[0_20px_50px_-15px_rgba(255,92,26,0.9)]">
          <Lock className="size-9" strokeWidth={2.5} />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-8 font-display text-[42px] leading-[0.95] font-extrabold tracking-tight">
          Solo para
          <br />
          <span className="text-flame">la peña</span> 🤫
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-4 text-lg text-soft">
          Escribe el código del grupo para entrar. Solo hace falta una vez en cada móvil.
        </motion.p>
        <motion.form
          key={shake}
          animate={shake ? { x: [0, -12, 12, -8, 8, 0] } : undefined}
          transition={{ duration: 0.4 }}
          className="mt-8"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="relative">
            <input
              className={`${inputClass} pr-12 text-center font-display text-xl tracking-widest`}
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              autoFocus
              placeholder="Código del grupo"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="button" aria-label={show ? 'Ocultar' : 'Mostrar'} onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full text-mute">
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          {err && <p className="mt-3 text-center text-sm font-semibold text-nope">{err}</p>}
          <Button type="submit" block size="xl" className="mt-4" loading={busy} disabled={!code.trim()}>
            Entrar
          </Button>
          <p className="mt-4 text-center text-xs text-mute">¿No lo tienes? Pídeselo a alguien del grupo.</p>
        </motion.form>
      </div>
    </div>
  );
}
