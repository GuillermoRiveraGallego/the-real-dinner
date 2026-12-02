import { useEffect, useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Toggle, inputClass } from '../ui/misc';
import { CategoryChips } from './CategoryChips';
import { RestaurantCover } from './RestaurantCover';
import { useToast } from '../../context/ToastContext';
import { useUser } from '../../context/UserContext';
import { createRestaurant, updateRestaurant, useRestaurants, validateRestaurantDraft, type RestaurantDraft } from '../../lib/restaurants';
import type { Restaurant } from '../../types';

const EMPTY: RestaurantDraft = {
  name: '',
  categories: [],
  neighborhood: '',
  address: '',
  pricePerPerson: null,
  mapsUrl: '',
  pending: true,
  notes: '',
};

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold tracking-wide text-mute uppercase">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-mute">{hint}</span>}
      {error && <span className="mt-1 block text-sm font-medium text-nope">{error}</span>}
    </label>
  );
}

/** Crear (sin `restaurant`) o editar un restaurante. */
export function RestaurantFormSheet({
  open,
  onClose,
  restaurant,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  restaurant?: Restaurant;
  onSaved?: (r: Restaurant) => void;
}) {
  const { restaurants } = useRestaurants();
  const { name: me } = useUser();
  const toast = useToast();
  const [form, setForm] = useState<RestaurantDraft>(EMPTY);
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const init: RestaurantDraft = restaurant
      ? {
          name: restaurant.name,
          categories: restaurant.categories,
          neighborhood: restaurant.neighborhood,
          address: restaurant.address,
          pricePerPerson: restaurant.pricePerPerson,
          mapsUrl: restaurant.mapsUrl,
          pending: restaurant.pending,
          notes: restaurant.notes,
        }
      : EMPTY;
    setForm(init);
    setPrice(init.pricePerPerson === null ? '' : String(init.pricePerPerson).replace('.', ','));
    setErrors({});
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, restaurant?.id]);

  const set = <K extends keyof RestaurantDraft>(k: K, v: RestaurantDraft[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k === 'pricePerPerson' ? 'price' : k]: '' }));
  };

  const submit = async () => {
    const p = price.trim() === '' ? null : Number(price.replace(',', '.'));
    const draft = { ...form, pricePerPerson: p !== null && Number.isNaN(p) ? Number.NaN : p };
    const errs = validateRestaurantDraft(draft, restaurants, restaurant?.id);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const saved = restaurant ? await updateRestaurant(restaurant.id, draft, me ?? '') : await createRestaurant(draft, me ?? '');
      toast.success(restaurant ? 'Cambios guardados' : `¡${saved.name} añadido!`);
      onSaved?.(saved);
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
      title={restaurant ? 'Editar restaurante' : 'Nuevo restaurante'}
      footer={
        <Button block size="lg" loading={saving} onClick={submit}>
          {restaurant ? 'Guardar cambios' : 'Añadir restaurante'}
        </Button>
      }
    >
      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-3">
          <RestaurantCover restaurant={{ name: form.name || 'Restaurante', image: '', categories: form.categories }} className="size-16 shrink-0" emojiSize="text-3xl" rounded="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <Field label="Nombre" error={errors.name}>
              <input className={inputClass} placeholder="p. ej. La Tasca de Pepe" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} />
            </Field>
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-bold tracking-wide text-mute uppercase">Tipo de comida</span>
          <CategoryChips wrap size="sm" value={form.categories} onChange={(v) => set('categories', v)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Barrio" error={errors.neighborhood}>
            <input className={inputClass} placeholder="Delicias…" value={form.neighborhood} maxLength={80} onChange={(e) => set('neighborhood', e.target.value)} />
          </Field>
          <Field label="€ / persona" error={errors.price}>
            <input
              className={inputClass}
              inputMode="decimal"
              placeholder="—"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setErrors((x) => ({ ...x, price: '' }));
              }}
            />
          </Field>
        </div>

        <Field label="Dirección" error={errors.address}>
          <input className={inputClass} placeholder="Calle, número" value={form.address} maxLength={160} onChange={(e) => set('address', e.target.value)} />
        </Field>

        <Field label="Enlace de Google Maps" error={errors.mapsUrl} hint="Opcional. Si lo dejas vacío, se buscará por nombre en Maps.">
          <input className={inputClass} inputMode="url" placeholder="https://maps.app.goo.gl/…" value={form.mapsUrl} onChange={(e) => set('mapsUrl', e.target.value)} />
        </Field>

        <Field label="Notas" error={errors.notes}>
          <textarea
            className={`${inputClass} min-h-24 resize-none`}
            placeholder="Hay que reservar los viernes…"
            maxLength={1000}
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </Field>

        <div className="rounded-2xl border border-line bg-smoke px-4 py-1">
          <Toggle checked={form.pending} onChange={(v) => set('pending', v)} label="✨ Pendiente de probar" />
        </div>
      </div>
    </Sheet>
  );
}
