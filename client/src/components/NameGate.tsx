import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { Button } from './ui/Button';
import { Avatar, inputClass } from './ui/misc';
import { Sheet } from './ui/Sheet';
import { haptic } from '../lib/feedback';
import { useToast } from '../context/ToastContext';
import { addMember, membersStore, removeMember, sameName, useMemberNames } from '../lib/members';

/** Elegir quién eres de la lista del grupo (o, si aún no hay lista, escribirlo). */
function NamePicker({ onDone, compact }: { onDone?: () => void; compact?: boolean }) {
  const { names, ready } = useMemberNames();
  if (ready && names.length) return <MemberPicker names={names} onDone={onDone} compact={compact} />;
  return <FreeNamePicker onDone={onDone} compact={compact} />;
}

function MemberPicker({ names, onDone, compact }: { names: string[]; onDone?: () => void; compact?: boolean }) {
  const { name, setName } = useUser();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const choose = (n: string) => {
    haptic('success');
    setName(n);
    onDone?.();
  };

  const addMe = async () => {
    setBusy(true);
    try {
      const m = await addMember(draft);
      choose(m.name);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        {names.map((n, i) => {
          const me = !!name && sameName(n, name);
          return (
            <motion.button
              key={n}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: compact ? 0 : 0.3 + i * 0.03 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => choose(n)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border py-3 font-bold ${me ? 'border-flame bg-flame/15' : 'border-line bg-smoke active:bg-ash'}`}
            >
              <Avatar name={n} size={44} />
              <span className="max-w-full truncate px-1 text-sm">{n}</span>
            </motion.button>
          );
        })}
      </div>
      {adding ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void addMe();
          }}
        >
          <input className={inputClass} placeholder="Tu nombre" value={draft} maxLength={40} autoFocus onChange={(e) => setDraft(e.target.value)} />
          <Button type="submit" size="lg" loading={busy} disabled={!draft.trim()} aria-label="Añadirme" icon={<ArrowRight className="size-5" />} />
        </form>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full text-center text-sm font-bold text-mute">
          ¿No estás en la lista? <span className="text-flame">Añádete al grupo</span>
        </button>
      )}
    </div>
  );
}

/** Sin lista de miembros (Supabase sin configurar): se escribe el nombre a mano. */
function FreeNamePicker({ onDone, compact }: { onDone?: () => void; compact?: boolean }) {
  const { name, setName, knownNames } = useUser();
  const [draft, setDraft] = useState('');

  const known = knownNames.filter((n) => n !== name);

  const choose = (n: string) => {
    const clean = n.trim();
    if (!clean) return;
    haptic('success');
    setName(clean);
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
          Sin cuentas ni contraseñas: tu nombre solo se guarda en este móvil.
        </p>
      </form>
    </div>
  );
}

/** Pantalla de bienvenida cuando aún no hay nombre guardado. */
export function NameGate({ message }: { message?: string } = {}) {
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
          {message ?? 'Primero, ¿quién anda por aquí?'}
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
        <MembersEditor />
      </div>
    </Sheet>
  );
}

/** Quitar a alguien de la lista del grupo (añadir se hace desde «Añádete al grupo»). */
function MembersEditor() {
  const { rows, status } = membersStore.use();
  const { name } = useUser();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (status !== 'ready' || !rows.length) return null;
  return (
    <div className="mt-8 border-t border-line pt-4">
      <button onClick={() => setOpen((o) => !o)} className="text-sm font-bold text-mute">
        {open ? 'Listo' : 'Editar la lista del grupo'}
      </button>
      {open && (
        <div className="mt-3 flex flex-wrap gap-2">
          {rows.map((m) => (
            <span key={m.id} className="flex items-center gap-1.5 rounded-full bg-smoke py-1 pr-1.5 pl-1 text-sm font-semibold">
              <Avatar name={m.name} size={24} /> {m.name}
              {!(name && sameName(m.name, name)) && (
                <button
                  aria-label={`Quitar a ${m.name}`}
                  className="grid size-6 place-items-center rounded-full bg-white/10 text-mute active:scale-90"
                  onClick={async () => {
                    if (!confirm(`¿Quitar a ${m.name} de la lista del grupo? Sus gastos, partidas y comentarios no se borran.`)) return;
                    try {
                      await removeMember(m.id);
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
