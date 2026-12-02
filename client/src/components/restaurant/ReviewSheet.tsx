import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Field, StarInput, inputClass } from '../ui/misc';
import { useDeleteReview, useSaveReview } from '../../api/hooks';
import { errorMessage } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { useUser } from '../../context/UserContext';
import { celebrate } from '../../lib/celebrate';
import type { Restaurant, Review } from '../../types';

export function ReviewSheet({
  open,
  onClose,
  restaurant,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  /** Valoración previa del mismo nombre: se edita en lugar de duplicarse. */
  existing?: Review;
}) {
  const { name } = useUser();
  const [friendName, setFriendName] = useState(name ?? '');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const save = useSaveReview();
  const del = useDeleteReview();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setFriendName(existing?.friendName ?? name ?? '');
    setRating(existing?.rating ?? 0);
    setComment(existing?.comment ?? '');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id]);

  const submit = async () => {
    if (!friendName.trim()) return setError('Dinos quién valora');
    if (rating < 1) return setError('Toca las estrellas para puntuar');
    try {
      await save.mutateAsync({ restaurantId: restaurant.id, friendName: friendName.trim(), rating, comment });
      if (rating === 5) celebrate({ x: 0.5, y: 0.8 });
      toast.success(existing ? 'Valoración actualizada' : '¡Gracias por valorar!');
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const remove = async () => {
    if (!existing) return;
    try {
      await del.mutateAsync(existing.id);
      toast.success('Valoración eliminada');
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={save.isPending}
      title={existing ? 'Editar valoración' : 'Valorar'}
      footer={
        <div className="flex gap-2">
          {existing && (
            <Button variant="danger" size="lg" aria-label="Eliminar valoración" loading={del.isPending} icon={<Trash2 className="size-5" />} onClick={remove} />
          )}
          <Button block size="lg" loading={save.isPending} onClick={submit}>
            {existing ? 'Actualizar' : 'Publicar valoración'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        <p className="text-center text-mute">
          ¿Qué tal en <span className="font-bold text-white">{restaurant.name}</span>?
        </p>
        <StarInput
          value={rating}
          onChange={(v) => {
            setRating(v);
            setError('');
          }}
        />
        <Field label="Tu nombre" hint="Si ya valoraste con este nombre, se actualizará tu opinión.">
          <input className={inputClass} value={friendName} maxLength={40} onChange={(e) => setFriendName(e.target.value)} placeholder="Tu nombre" />
        </Field>
        <Field label="Comentario (opcional)">
          <textarea
            className={`${inputClass} min-h-24 resize-none`}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Las patatas, de otro planeta…"
          />
        </Field>
        {error && <p className="text-center text-sm font-semibold text-nope">{error}</p>}
      </div>
    </Sheet>
  );
}
