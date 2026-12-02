import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Chip, Field, inputClass } from '../ui/misc';
import { FriendPicker } from '../FriendPicker';
import { useDeleteVisit, useRestaurants, useSaveVisit } from '../../api/hooks';
import { errorMessage } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { useUser } from '../../context/UserContext';
import { METHODS } from '../../lib/categories';
import { fromDateInput, toDateInput } from '../../lib/format';
import { celebrate } from '../../lib/celebrate';
import type { DecisionMethod, Visit } from '../../types';

export interface VisitDraft {
  restaurantId?: string;
  method?: DecisionMethod;
  decidedBy?: string;
  attendees?: string[];
}

/** Registrar o corregir una cena del historial. */
export function VisitSheet({
  open,
  onClose,
  visit,
  draft,
}: {
  open: boolean;
  onClose: () => void;
  visit?: Visit;
  draft?: VisitDraft;
}) {
  const restaurants = useRestaurants();
  const save = useSaveVisit();
  const del = useDeleteVisit();
  const toast = useToast();
  const navigate = useNavigate();
  const { name: me } = useUser();

  const [restaurantId, setRestaurantId] = useState('');
  const [date, setDate] = useState(toDateInput());
  const [attendees, setAttendees] = useState<string[]>([]);
  const [decidedBy, setDecidedBy] = useState('');
  const [method, setMethod] = useState<DecisionMethod>('otro');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRestaurantId(visit?.restaurant ?? draft?.restaurantId ?? '');
    setDate(toDateInput(visit?.date ?? new Date()));
    setAttendees(visit?.attendees ?? draft?.attendees ?? []);
    setDecidedBy(visit?.decidedBy ?? draft?.decidedBy ?? '');
    setMethod(visit?.method ?? draft?.method ?? 'otro');
    setComment(visit?.comment ?? '');
    setError('');
    setConfirmDelete(false);
    // Solo al abrir: el borrador puede ser un objeto nuevo en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, visit?.id]);

  const deciderOptions = [...new Set([...attendees, ...(decidedBy ? [decidedBy] : [])])];
  const restaurantMissing = visit && !restaurants.data?.some((r) => r.id === visit.restaurant);

  const submit = async () => {
    if (!restaurantId) return setError('Elige el restaurante');
    if (!date) return setError('Elige la fecha');
    const data = {
      restaurant: restaurantId,
      date: fromDateInput(date),
      attendees,
      decidedBy,
      method,
      comment,
      ...(visit ? {} : { createdBy: me ?? '' }),
    };
    try {
      await save.mutateAsync({ id: visit?.id, data });
      if (!visit) {
        celebrate();
        toast.success('¡Cena registrada! Que aproveche 🍽️');
        onClose();
        navigate('/historial');
      } else {
        toast.success('Cena actualizada');
        onClose();
      }
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const remove = async () => {
    if (!visit) return;
    try {
      await del.mutateAsync(visit.id);
      toast.success('Cena eliminada del historial');
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={save.isPending || del.isPending}
      title={visit ? 'Editar cena' : 'Registrar cena'}
      footer={
        confirmDelete ? (
          <div className="space-y-2">
            <p className="text-center text-sm text-soft">¿Seguro que quieres borrar esta cena del historial?</p>
            <div className="flex gap-2">
              <Button variant="secondary" size="lg" block onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
              <Button variant="danger" size="lg" block loading={del.isPending} onClick={remove}>
                Sí, borrar
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            {visit && <Button variant="danger" size="lg" aria-label="Eliminar cena" icon={<Trash2 className="size-5" />} onClick={() => setConfirmDelete(true)} />}
            <Button block size="lg" loading={save.isPending} onClick={submit}>
              {visit ? 'Guardar cambios' : '¡Confirmar cena!'}
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5 pt-1">
        <Field label="Restaurante">
          <select
            className={`${inputClass} appearance-none`}
            value={restaurantMissing ? '' : restaurantId}
            onChange={(e) => {
              setRestaurantId(e.target.value);
              setError('');
            }}
          >
            <option value="">{restaurantMissing ? `${visit?.restaurantName} (eliminado)` : 'Elige restaurante…'}</option>
            {restaurants.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Fecha">
          <input type="date" className={inputClass} value={date} max={toDateInput(new Date(Date.now() + 86_400_000 * 60))} onChange={(e) => setDate(e.target.value)} />
        </Field>

        <div>
          <span className="mb-2 block text-[13px] font-bold tracking-wide text-mute uppercase">¿Quiénes fuisteis?</span>
          <FriendPicker value={attendees} onChange={setAttendees} />
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-bold tracking-wide text-mute uppercase">¿Cómo lo decidisteis?</span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(METHODS) as DecisionMethod[]).map((m) => (
              <Chip key={m} size="sm" active={method === m} emoji={METHODS[m].emoji} onClick={() => setMethod(m)}>
                {METHODS[m].label}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-bold tracking-wide text-mute uppercase">¿Quién decidió? (opcional)</span>
          {deciderOptions.length === 0 ? (
            <p className="text-sm text-mute">Añade asistentes para elegir quién decidió.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Chip size="sm" active={!decidedBy} onClick={() => setDecidedBy('')}>
                Nadie / el azar
              </Chip>
              {deciderOptions.map((n) => (
                <Chip key={n} size="sm" active={decidedBy === n} emoji="👑" onClick={() => setDecidedBy(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <Field label="Comentario (opcional)">
          <textarea className={`${inputClass} min-h-20 resize-none`} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Lo mejor de la noche…" />
        </Field>

        {error && <p className="text-center text-sm font-semibold text-nope">{error}</p>}
      </div>
    </Sheet>
  );
}
