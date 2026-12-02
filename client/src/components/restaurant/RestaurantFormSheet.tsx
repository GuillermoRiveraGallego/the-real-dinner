import { useEffect, useRef, useState } from 'react';
import { Camera, ImageOff, Link2, Loader2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Field, Toggle, inputClass } from '../ui/misc';
import { CategoryChips } from './CategoryChips';
import { RestaurantCover } from './RestaurantCover';
import { useSaveRestaurant } from '../../api/hooks';
import { ApiError, errorMessage } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { useUser } from '../../context/UserContext';
import { compressImage } from '../../lib/image';
import type { Restaurant, RestaurantInput } from '../../types';

const EMPTY: RestaurantInput = {
  name: '',
  image: '',
  categories: [],
  neighborhood: '',
  address: '',
  pricePerPerson: null,
  mapsUrl: '',
  pending: true,
  notes: '',
};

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
  const [form, setForm] = useState<RestaurantInput>(EMPTY);
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [imgBusy, setImgBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useSaveRestaurant();
  const toast = useToast();
  const { name: me } = useUser();

  useEffect(() => {
    if (!open) return;
    const init = restaurant
      ? {
          name: restaurant.name,
          image: restaurant.image,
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
    setPrice(init.pricePerPerson === null ? '' : String(init.pricePerPerson));
    setErrors({});
    setShowUrl(!!init.image && init.image.startsWith('https://'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, restaurant?.id]);

  const set = <K extends keyof RestaurantInput>(k: K, v: RestaurantInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    setImgBusy(true);
    try {
      set('image', await compressImage(file));
      setShowUrl(false);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setImgBusy(false);
    }
  };

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Ponle un nombre';
    const p = price.trim() === '' ? null : Number(price.replace(',', '.'));
    if (p !== null && (!Number.isFinite(p) || p < 0 || p > 500)) errs.pricePerPerson = 'Precio entre 0 y 500 €';
    if (form.mapsUrl && !/^https:\/\//i.test(form.mapsUrl.trim())) errs.mapsUrl = 'Pega un enlace que empiece por https://';
    if (form.image && !form.image.startsWith('data:') && !/^https:\/\//i.test(form.image.trim())) errs.image = 'La URL de la imagen debe empezar por https://';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data: Partial<RestaurantInput> = { ...form, pricePerPerson: p, mapsUrl: form.mapsUrl.trim(), image: form.image.trim() };
    if (!restaurant) data.createdBy = me ?? '';
    try {
      const saved = await save.mutateAsync({ id: restaurant?.id, data });
      toast.success(restaurant ? 'Cambios guardados' : `¡${saved.name} añadido al catálogo!`);
      onSaved?.(saved);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields) setErrors(e.fields);
      toast.error(errorMessage(e));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={save.isPending}
      title={restaurant ? 'Editar restaurante' : 'Nuevo restaurante'}
      footer={
        <Button block size="lg" loading={save.isPending} onClick={submit}>
          {restaurant ? 'Guardar cambios' : 'Añadir restaurante'}
        </Button>
      }
    >
      <div className="space-y-5 pt-2">
        {/* Foto */}
        <div>
          <div className="relative">
            <RestaurantCover restaurant={{ name: form.name || 'Restaurante', image: form.image, categories: form.categories }} className="h-40 w-full" emojiSize="text-6xl" />
            {imgBusy && (
              <div className="absolute inset-0 grid place-items-center rounded-[var(--radius-card)] bg-black/60">
                <Loader2 className="size-8 animate-spin text-flame" />
              </div>
            )}
            <div className="absolute right-3 bottom-3 flex gap-2">
              {form.image && (
                <button type="button" onClick={() => set('image', '')} className="grid size-10 place-items-center rounded-full bg-black/60 backdrop-blur active:scale-90" aria-label="Quitar foto">
                  <ImageOff className="size-5" />
                </button>
              )}
              <button type="button" onClick={() => setShowUrl((s) => !s)} className="grid size-10 place-items-center rounded-full bg-black/60 backdrop-blur active:scale-90" aria-label="Usar URL de imagen">
                <Link2 className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-10 items-center gap-2 rounded-full bg-flame px-4 text-sm font-bold text-ink active:scale-95"
              >
                <Camera className="size-4" /> {form.image ? 'Cambiar foto' : 'Añadir foto'}
              </button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPickFile(e.target.files?.[0])} />
          </div>
          {showUrl && (
            <div className="mt-3">
              <Field label="URL de la imagen" error={errors.image}>
                <input
                  className={inputClass}
                  inputMode="url"
                  placeholder="https://…"
                  value={form.image.startsWith('data:') ? '' : form.image}
                  onChange={(e) => set('image', e.target.value)}
                />
              </Field>
            </div>
          )}
          {!showUrl && errors.image && <p className="mt-1 text-sm text-nope">{errors.image}</p>}
        </div>

        <Field label="Nombre" error={errors.name}>
          <input className={inputClass} placeholder="p. ej. La Tasca de Pepe" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} />
        </Field>

        <div>
          <span className="mb-2 block text-[13px] font-bold tracking-wide text-mute uppercase">Tipo de comida</span>
          <CategoryChips wrap size="sm" value={form.categories} onChange={(v) => set('categories', v)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Barrio" error={errors.neighborhood}>
            <input className={inputClass} placeholder="Delicias…" value={form.neighborhood} maxLength={80} onChange={(e) => set('neighborhood', e.target.value)} />
          </Field>
          <Field label="€ / persona" error={errors.pricePerPerson}>
            <input className={inputClass} inputMode="decimal" placeholder="—" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        </div>

        <Field label="Dirección" error={errors.address}>
          <input className={inputClass} placeholder="Calle, número" value={form.address} maxLength={160} onChange={(e) => set('address', e.target.value)} />
        </Field>

        <Field label="Enlace de Google Maps" error={errors.mapsUrl} hint="Opcional. Si lo dejas vacío, buscaremos por nombre en Maps.">
          <input className={inputClass} inputMode="url" placeholder="https://maps.app.goo.gl/…" value={form.mapsUrl} onChange={(e) => set('mapsUrl', e.target.value)} />
        </Field>

        <Field label="Notas" error={errors.notes}>
          <textarea
            className={`${inputClass} min-h-24 resize-none`}
            placeholder="Pedir las bravas, reservar los viernes…"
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
