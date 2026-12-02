import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Dices, Map, MapPin, Pencil, Trash2 } from 'lucide-react';
import { CATEGORY_MAP } from '../lib/categories';
import { formatPrice, mapsSearchUrl } from '../lib/format';
import { EDITING_ENABLED, removeRestaurant, useRestaurant } from '../lib/restaurants';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { PendingBadge } from '../components/restaurant/RestaurantCard';
import { Button, IconButton } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import { RestaurantFormSheet } from '../components/restaurant/RestaurantFormSheet';
import { useEditGate } from '../components/restaurant/EditGate';
import { useToast } from '../context/ToastContext';
import { useUser } from '../context/UserContext';
import { NotesSection } from '../components/restaurant/NotesSection';

export default function RestaurantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { restaurant: r, status } = useRestaurant(id);
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/restaurantes'));
  const gate = useEditGate();
  const toast = useToast();
  const { name: me } = useUser();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!r && status === 'loading') {
    // Restaurante recién creado en otro móvil: aún no está en la copia local.
    return (
      <div>
        <Skeleton className="h-72 w-full rounded-none" />
        <div className="space-y-3 p-4">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!r) {
    return (
      <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <IconButton label="Volver" onClick={back}>
          <ArrowLeft className="size-5" />
        </IconButton>
        <div className="mt-6">
          <EmptyState emoji="🧭" title="Restaurante no encontrado" text="Puede que ya no esté en la lista." />
        </div>
      </div>
    );
  }

  const mapsHref = r.mapsUrl || mapsSearchUrl(r.name, r.address);

  const remove = async () => {
    setDeleting(true);
    try {
      await removeRestaurant(r.id, me ?? '');
      toast.success(`${r.name} borrado`);
      setDeleteOpen(false);
      navigate('/restaurantes', { replace: true });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {/* Portada */}
      <div className="relative">
        <RestaurantCover restaurant={r} className="h-[min(46vh,360px)] w-full" emojiSize="text-8xl" rounded="rounded-b-[2rem]" />
        <div className="absolute inset-0 rounded-b-[2rem] bg-gradient-to-t from-ink via-ink/20 to-black/30" />
        <div className="absolute inset-x-0 top-0 flex justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <IconButton label="Volver" onClick={back} className="bg-black/40">
            <ArrowLeft className="size-5" />
          </IconButton>
          {EDITING_ENABLED && (
            <div className="flex gap-2">
              <IconButton label="Editar" onClick={() => gate.run(() => setEditOpen(true))} className="bg-black/40">
                <Pencil className="size-5" />
              </IconButton>
              <IconButton label="Borrar" onClick={() => gate.run(() => setDeleteOpen(true))} className="bg-black/40 text-nope">
                <Trash2 className="size-5" />
              </IconButton>
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 px-4 pb-4">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {r.pending && <PendingBadge />}
            {r.categories.map((c) => (
              <span key={c} className="rounded-full bg-black/45 px-2.5 py-1 text-xs font-bold backdrop-blur">
                {CATEGORY_MAP[c]?.emoji} {CATEGORY_MAP[c]?.label}
              </span>
            ))}
          </div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display text-[40px] leading-[0.95] font-extrabold tracking-tight text-balance">
            {r.name}
          </motion.h1>
        </div>
      </div>

      <div className="space-y-3 px-4 pt-4">
        {r.pricePerPerson !== null && (
          <div className="flex items-center justify-between rounded-[var(--radius-card)] border border-line bg-coal p-4">
            <span className="text-sm font-bold tracking-wide text-mute uppercase">Por persona</span>
            <span className="font-display text-2xl font-extrabold">{formatPrice(r.pricePerPerson)}</span>
          </div>
        )}

        {/* Ubicación */}
        <div className="rounded-[var(--radius-card)] border border-line bg-coal p-4">
          {(r.address || r.neighborhood) && (
            <div className="mb-3 flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-flame" />
              <div className="min-w-0 flex-1">
                {r.address && <p className="font-semibold">{r.address}</p>}
                {r.neighborhood && <p className="text-sm text-mute">{r.neighborhood} · Zaragoza</p>}
              </div>
            </div>
          )}
          <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.07] font-bold active:scale-[0.98]">
            <Map className="size-5" /> {r.mapsUrl ? 'Abrir en Google Maps' : 'Buscar en Google Maps'}
          </a>
        </div>

        {r.notes && (
          <div className="rounded-[var(--radius-card)] bg-sun/[0.07] p-4">
            <p className="mb-1 text-xs font-bold tracking-wide text-sun uppercase">Notas</p>
            <p className="whitespace-pre-line text-soft">{r.notes}</p>
          </div>
        )}

        <NotesSection restaurant={r} />

        <Link to="/decidir" className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-flame font-bold text-ink shadow-[0_10px_30px_-10px_rgba(255,92,26,0.8)] active:scale-[0.98]">
          <Dices className="size-5" /> ¿Indecisos? Jugad a decidir
        </Link>
      </div>

      {gate.sheet}
      <RestaurantFormSheet open={editOpen} onClose={() => setEditOpen(false)} restaurant={r} />
      <Sheet open={deleteOpen} onClose={() => setDeleteOpen(false)} persistent={deleting} title="¿Borrar restaurante?">
        <div className="space-y-4 pb-4">
          <p className="text-soft">
            Se quitará <b className="text-white">{r.name}</b> de la lista para todo el grupo. Queda una copia en el historial de Supabase por si hay que recuperarlo.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" block onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" size="lg" block loading={deleting} onClick={remove}>
              Borrar
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
