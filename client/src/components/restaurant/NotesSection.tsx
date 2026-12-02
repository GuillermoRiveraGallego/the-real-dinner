import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCirclePlus, RefreshCw } from 'lucide-react';
import { addNote, LIMITS, loadNotes, NOTES_ENABLED, useNotes, validateDraft } from '../../lib/notes';
import { formatRelative } from '../../lib/format';
import { celebrate } from '../../lib/celebrate';
import { useUser } from '../../context/UserContext';
import { useToast } from '../../context/ToastContext';
import { Avatar, EmptyState, SectionTitle, Skeleton, inputClass } from '../ui/misc';
import { Stars, StarInput } from '../ui/Stars';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import type { Restaurant } from '../../types';

/** Comentarios y valoraciones del grupo para un restaurante. */
export function NotesSection({ restaurant }: { restaurant: Restaurant }) {
  const { status, notes, error, summary } = useNotes();
  const [open, setOpen] = useState(false);
  if (!NOTES_ENABLED) return null;

  const mine = notes.filter((n) => n.restaurant_id === restaurant.id);
  const s = summary.get(restaurant.id);

  return (
    <section className="pt-3">
      <SectionTitle emoji="💬">
        Lo que dice el grupo {mine.length > 0 && <span className="text-mute">({mine.length})</span>}
      </SectionTitle>

      {s?.avg != null && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl border border-line bg-coal p-3.5">
          <span className="font-display text-4xl leading-none font-black">{s.avg.toFixed(1)}</span>
          <div>
            <Stars value={s.avg} size={16} />
            <p className="mt-0.5 text-xs text-mute">
              {s.ratingCount} {s.ratingCount === 1 ? 'valoración' : 'valoraciones'}
            </p>
          </div>
        </div>
      )}

      <Button block size="lg" icon={<MessageCirclePlus className="size-5" />} onClick={() => setOpen(true)}>
        Comentar o valorar
      </Button>

      <div className="mt-3">
        {status === 'loading' || status === 'idle' ? (
          <div className="space-y-2">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : status === 'error' ? (
          <div className="rounded-2xl border border-nope/25 bg-nope/[0.06] p-4 text-center">
            <p className="text-sm text-soft">{error}</p>
            <button onClick={() => void loadNotes()} className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-flame">
              <RefreshCw className="size-4" /> Reintentar
            </button>
          </div>
        ) : mine.length === 0 ? (
          <EmptyState emoji="🤐" title="Nadie ha dicho nada aún" text="¿Qué se pide? ¿Qué hay que evitar? Sé el primero." />
        ) : (
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {mine.map((n) => (
                <motion.li
                  key={n.id}
                  layout
                  initial={{ opacity: 0, y: -10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="flex gap-3 rounded-2xl border border-line bg-coal p-3.5"
                >
                  <Avatar name={n.author} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-bold">{n.author}</p>
                      <span className="shrink-0 text-xs text-mute first-letter:uppercase">{formatRelative(n.created_at)}</span>
                    </div>
                    {n.rating !== null && <Stars value={n.rating} size={13} />}
                    {n.body && <p className="mt-1 text-[15px] break-words whitespace-pre-line text-soft">{n.body}</p>}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <NoteSheet open={open} onClose={() => setOpen(false)} restaurant={restaurant} />
    </section>
  );
}

function NoteSheet({ open, onClose, restaurant }: { open: boolean; onClose: () => void; restaurant: Restaurant }) {
  const { name, setName } = useUser();
  const toast = useToast();
  const [author, setAuthor] = useState(name ?? '');
  const [rating, setRating] = useState<number | null>(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setRating(null);
    setBody('');
    setError('');
  };

  const submit = async () => {
    const draft = { restaurant_id: restaurant.id, author, body, rating };
    const err = validateDraft(draft);
    if (err) return setError(err);
    setSaving(true);
    try {
      await addNote(draft);
      if (!name) setName(author);
      if (rating === 5) celebrate({ x: 0.5, y: 0.85 });
      toast.success('¡Apuntado! Ya lo ve todo el grupo');
      reset();
      onClose();
    } catch (e) {
      // El formulario sigue abierto: nada se da por guardado si ha fallado.
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={saving}
      title={restaurant.name}
      footer={
        <Button block size="lg" loading={saving} onClick={submit}>
          Publicar
        </Button>
      }
    >
      <div className="space-y-4 pt-1">
        <StarInput
          value={rating}
          onChange={(v) => {
            setRating(v);
            setError('');
          }}
        />
        <textarea
          className={`${inputClass} min-h-28 resize-none`}
          maxLength={LIMITS.body}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setError('');
          }}
          placeholder="No pidáis las patatas, están malísimas…"
        />
        <div className="flex items-center gap-2">
          <input className={`${inputClass} py-3`} value={author} maxLength={LIMITS.author} onChange={(e) => setAuthor(e.target.value)} placeholder="Tu nombre" aria-label="Tu nombre" />
          <span className="shrink-0 text-xs text-mute tabular-nums">
            {body.length}/{LIMITS.body}
          </span>
        </div>
        {error && <p className="text-center text-sm font-semibold text-nope">{error}</p>}
        <p className="text-center text-xs text-mute">Lo verá todo el grupo. Para borrar algo, díselo a quien administra Supabase.</p>
      </div>
    </Sheet>
  );
}
