import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useFriends, useRegisterFriend } from '../api/hooks';
import { useUser } from '../context/UserContext';
import { Button } from './ui/Button';
import { Avatar, inputClass } from './ui/misc';
import { Sheet } from './ui/Sheet';
import { haptic } from '../lib/feedback';

function NamePicker({ onDone, compact }: { onDone?: () => void; compact?: boolean }) {
  const { name, setName, recentNames } = useUser();
  const friends = useFriends();
  const register = useRegisterFriend();
  const [draft, setDraft] = useState('');

  const known = [...new Set([...recentNames, ...(friends.data?.map((f) => f.name) ?? [])])].filter((n) => n !== name);

  const choose = (n: string) => {
    const clean = n.trim();
    if (!clean) return;
    haptic('success');
    setName(clean);
    // Registrar el nombre es "best effort": si no hay red, se guarda igualmente en el dispositivo.
    register.mutate(clean);
    onDone?.();
  };

  return (
    <div className="space-y-6">
      {known.length > 0 && (
        <div>
          <p className="mb-3 text-[13px] font-bold tracking-wide text-mute uppercase">¿Eres alguno de estos?</p>
          <div className="flex flex-wrap gap-2.5">
            {known.slice(0, 16).map((n, i) => (
              <motion.button
                key={n}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: compact ? 0 : 0.3 + i * 0.04 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => choose(n)}
                className="flex items-center gap-2 rounded-full border border-line bg-smoke py-1.5 pr-4 pl-1.5 font-semibold active:bg-ash"
              >
                <Avatar name={n} size={32} />
                {n}
              </motion.button>
            ))}
          </div>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          choose(draft);
        }}
      >
        <p className="mb-3 text-[13px] font-bold tracking-wide text-mute uppercase">{known.length ? 'O escribe tu nombre' : '¿Cómo te llamas?'}</p>
        <div className="flex gap-2">
          <input className={inputClass} placeholder="Tu nombre o mote" value={draft} maxLength={40} autoComplete="given-name" onChange={(e) => setDraft(e.target.value)} />
          <Button type="submit" size="lg" disabled={!draft.trim()} aria-label="Continuar" icon={<ArrowRight className="size-5" />} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-mute">
          Sin cuentas ni contraseñas: tu nombre solo se guarda en este móvil y sirve para firmar valoraciones. Cualquiera del grupo puede usar cualquier nombre.
        </p>
      </form>
    </div>
  );
}

/** Pantalla de bienvenida cuando aún no hay nombre guardado. */
export function NameGate() {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-ink">
      <div className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-flame/30 blur-[100px]" />
      <div className="pointer-events-none absolute top-1/2 -left-32 size-80 rounded-full bg-bubble/15 blur-[100px]" />
      <div className="relative mx-auto flex min-h-full max-w-lg flex-col px-6 pt-[calc(env(safe-area-inset-top)+3rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mb-8 flex gap-1 text-6xl">
          <span className="float" style={{ ['--r' as string]: '-10deg' }}>🍕</span>
          <span className="float" style={{ animationDelay: '.4s', ['--r' as string]: '6deg' }}>🍔</span>
          <span className="float" style={{ animationDelay: '.8s', ['--r' as string]: '-4deg' }}>🌮</span>
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="font-display text-[44px] leading-[0.95] font-extrabold tracking-tight"
        >
          Se acabó el
          <br />
          <span className="text-flame">«me da igual,</span>
          <br />
          <span className="text-flame">elige tú»</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 text-lg text-soft">
          Primero, ¿quién anda por aquí?
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-8">
          <NamePicker />
        </motion.div>
      </div>
    </div>
  );
}

export function NameSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { name } = useUser();
  return (
    <Sheet open={open} onClose={onClose} title="¿Quién eres?">
      <div className="pt-2 pb-4">
        {name && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl bg-smoke p-3">
            <Avatar name={name} size={44} />
            <div>
              <p className="text-xs text-mute">Ahora mismo eres</p>
              <p className="font-display text-xl font-extrabold">{name}</p>
            </div>
          </div>
        )}
        <NamePicker onDone={onClose} compact />
      </div>
    </Sheet>
  );
}
