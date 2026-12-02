import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CalendarPlus, Map, MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import { useDeleteRestaurant, useRestaurant, useReviews, useSaveRestaurant, useVisits } from '../api/hooks';
import { errorMessage } from '../api/http';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { CATEGORY_MAP, METHODS } from '../lib/categories';
import { formatDate, formatPrice, formatRelative, mapsSearchUrl, plural } from '../lib/format';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { PendingBadge } from '../components/restaurant/RestaurantCard';
import { RestaurantFormSheet } from '../components/restaurant/RestaurantFormSheet';
import { ReviewSheet } from '../components/restaurant/ReviewSheet';
import { VisitSheet } from '../components/visit/VisitSheet';
import { Button, IconButton } from '../components/ui/Button';
import { Avatar, EmptyState, ErrorState, SectionTitle, Skeleton, Stars } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import type { Review } from '../types';

export default function RestaurantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { name: me } = useUser();
  const toast = useToast();
  const restaurant = useRestaurant(id);
  const reviews = useReviews(id);
  const visits = useVisits();
  const del = useDeleteRestaurant();
  const save = useSaveRestaurant();

  const [editOpen, setEditOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | undefined>();
  const [visitOpen, setVisitOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/restaurantes'));

  if (restaurant.isPending) {
    return (
      <div>
        <Skeleton className="h-72 w-full rounded-none" />
        <div className="space-y-3 p-4">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }
  if (restaurant.isError || !restaurant.data) {
    return (
      <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <IconButton label="Volver" onClick={back}>
          <ArrowLeft className="size-5" />
        </IconButton>
        <div className="mt-6">
          <ErrorState error={restaurant.error ?? new Error('Restaurante no encontrado')} onRetry={() => restaurant.refetch()} />
        </div>
      </div>
    );
  }

  const r = restaurant.data;
  const myReview = reviews.data?.find((rv) => me && rv.friendName.trim().toLowerCase() === me.trim().toLowerCase());
  const myVisits = (visits.data ?? []).filter((v) => v.restaurant === r.id);
  const mapsHref = r.mapsUrl || mapsSearchUrl(r.name, r.address);
  const missing = [!r.address && 'dirección', r.pricePerPerson === null && 'precio', !r.categories.length && 'tipo de comida', !r.image && 'foto'].filter(Boolean);

  const openReview = (rv?: Review) => {
    setEditingReview(rv);
    setReviewOpen(true);
  };

  const remove = async () => {
    try {
      await del.mutateAsync(r.id);
      toast.success(`${r.name} eliminado`);
      navigate('/restaurantes', { replace: true });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const togglePending = async () => {
    try {
      await save.mutateAsync({ id: r.id, data: { pending: !r.pending } });
      toast.success(r.pending ? '¡Probado! Quitado de pendientes' : 'Marcado como pendiente de probar');
    } catch (e) {
      toast.error(errorMessage(e));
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
          <div className="flex gap-2">
            <IconButton label="Editar" onClick={() => setEditOpen(true)} className="bg-black/40">
              <Pencil className="size-5" />
            </IconButton>
            <IconButton label="Eliminar" onClick={() => setDeleteOpen(true)} className="bg-black/40 text-nope">
              <Trash2 className="size-5" />
            </IconButton>
          </div>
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

      <div className="px-4">
        {/* Datos clave */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="Valoración" value={r.avgRating !== null ? r.avgRating.toFixed(1) : '—'} sub={r.avgRating !== null ? <Stars value={r.avgRating} size={11} /> : 'sin votos'} />
          <Stat label="Visitas" value={String(r.visitCount)} sub={r.lastVisitAt ? formatRelative(r.lastVisitAt) : 'ninguna aún'} />
          <Stat label="Por persona" value={formatPrice(r.pricePerPerson) ?? '—'} sub={r.pricePerPerson === null ? 'por completar' : 'aprox.'} />
        </div>

        {/* Ubicación */}
        <div className="mt-3 rounded-[var(--radius-card)] border border-line bg-coal p-4">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-5 shrink-0 text-flame" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{r.address || <span className="text-mute">Dirección sin completar</span>}</p>
              {r.neighborhood && <p className="text-sm text-mute">{r.neighborhood} · Zaragoza</p>}
            </div>
          </div>
          <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.07] font-bold active:scale-[0.98]">
            <Map className="size-5" /> {r.mapsUrl ? 'Abrir en Google Maps' : 'Buscar en Google Maps'}
          </a>
        </div>

        {missing.length > 0 && (
          <button onClick={() => setEditOpen(true)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-sun/30 bg-sun/[0.06] p-3.5 text-left active:scale-[0.98]">
            <span className="text-2xl">📝</span>
            <span className="text-sm text-soft">
              Falta: <b className="text-sun">{missing.join(', ')}</b>. ¡Toca para completarlo!
            </span>
          </button>
        )}

        {r.notes && (
          <div className="mt-3 rounded-[var(--radius-card)] bg-sun/[0.07] p-4">
            <p className="mb-1 text-xs font-bold tracking-wide text-sun uppercase">Notas del grupo</p>
            <p className="whitespace-pre-line text-soft">{r.notes}</p>
          </div>
        )}

        {/* Acciones */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button size="lg" icon={<Star className="size-5" />} onClick={() => openReview(myReview)}>
            {myReview ? 'Mi valoración' : 'Valorar'}
          </Button>
          <Button size="lg" variant="secondary" icon={<CalendarPlus className="size-5" />} onClick={() => setVisitOpen(true)}>
            Registrar cena
          </Button>
        </div>
        <button onClick={togglePending} disabled={save.isPending} className="mt-2 w-full py-3 text-sm font-semibold text-mute active:text-white">
          {r.pending ? '✅ Ya lo hemos probado' : '✨ Marcar como pendiente de probar'}
        </button>

        {/* Valoraciones */}
        <section className="mt-6">
          <SectionTitle emoji="💬">
            Opiniones <span className="text-mute">({r.reviewCount})</span>
          </SectionTitle>
          {reviews.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : reviews.isError ? (
            <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} />
          ) : reviews.data.length === 0 ? (
            <EmptyState emoji="🤐" title="Nadie ha opinado aún" text="Sé el primero en mojarse." action={<Button size="sm" onClick={() => openReview()}>Valorar</Button>} />
          ) : (
            <div className="space-y-2">
              {reviews.data.map((rv) => (
                <button key={rv.id} onClick={() => openReview(rv)} className="flex w-full gap-3 rounded-2xl border border-line bg-coal p-3.5 text-left active:bg-smoke">
                  <Avatar name={rv.friendName} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-bold">{rv.friendName}</p>
                      <span className="shrink-0 text-xs text-mute">{formatDate(rv.date)}</span>
                    </div>
                    <Stars value={rv.rating} size={13} />
                    {rv.comment && <p className="mt-1 text-[15px] text-soft">{rv.comment}</p>}
                  </div>
                </button>
              ))}
              <p className="px-1 pt-1 text-xs text-mute">Los nombres no están verificados: cada uno firma como quiere.</p>
            </div>
          )}
        </section>

        {/* Visitas */}
        <section className="mt-6">
          <SectionTitle emoji="📅">Nuestras cenas aquí</SectionTitle>
          {myVisits.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/12 p-4 text-center text-sm text-mute">Aún no hay cenas registradas aquí.</p>
          ) : (
            <div className="space-y-2">
              {myVisits.slice(0, 8).map((v) => (
                <Link key={v.id} to="/historial" className="flex items-center justify-between gap-3 rounded-2xl bg-coal px-4 py-3">
                  <span className="font-semibold">{formatDate(v.date)}</span>
                  <span className="truncate text-sm text-mute">
                    {METHODS[v.method]?.emoji} {plural(v.attendees.length, 'comensal', 'comensales')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <RestaurantFormSheet open={editOpen} onClose={() => setEditOpen(false)} restaurant={r} />
      <ReviewSheet open={reviewOpen} onClose={() => setReviewOpen(false)} restaurant={r} existing={editingReview} />
      <VisitSheet open={visitOpen} onClose={() => setVisitOpen(false)} draft={{ restaurantId: r.id, attendees: me ? [me] : [] }} />
      <Sheet open={deleteOpen} onClose={() => setDeleteOpen(false)} title="¿Eliminar restaurante?">
        <div className="space-y-4 pb-4">
          <p className="text-soft">
            Se borrará <b className="text-white">{r.name}</b> y sus {plural(r.reviewCount, 'valoración', 'valoraciones')}. Las cenas del historial se conservan.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" block onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" size="lg" block loading={del.isPending} onClick={remove}>
              Eliminar
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-coal p-3">
      <p className="text-[11px] font-bold tracking-wide text-mute uppercase">{label}</p>
      <p className="mt-0.5 font-display text-2xl font-extrabold">{value}</p>
      <div className="truncate text-xs text-mute first-letter:uppercase">{sub}</div>
    </div>
  );
}
