import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronRight, Dices, RotateCw } from 'lucide-react';
import { useRestaurants, useVisits } from '../api/hooks';
import { useUser } from '../context/UserContext';
import { CATEGORIES, CATEGORY_MAP } from '../lib/categories';
import { formatRelative, formatPrice } from '../lib/format';
import { pickOne } from '../lib/random';
import { recentRestaurantIds } from '../lib/filters';
import { haptic } from '../lib/feedback';
import { Avatar, EmptyState, ErrorState, SectionTitle, Skeleton, Stars } from '../components/ui/misc';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { PendingBadge, RestaurantTile } from '../components/restaurant/RestaurantCard';
import { NameSheet } from '../components/NameGate';
import type { Restaurant } from '../types';

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 13) return 'Buenos días';
  if (h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

const TAGLINES = ['El hambre no espera.', 'Hoy no vale decir «me da igual».', 'Que hable la suerte.', 'Estómagos unidos jamás serán vencidos.'];

export default function HomePage() {
  const { name } = useUser();
  const [nameOpen, setNameOpen] = useState(false);
  const restaurants = useRestaurants();
  const visits = useVisits();
  const navigate = useNavigate();
  const [seed, setSeed] = useState(0);
  const tagline = useMemo(() => pickOne(TAGLINES), []);

  const list = restaurants.data ?? [];

  // Recomendación: aleatoria, evitando el último sitio visitado cuando hay alternativas.
  const recommended = useMemo<Restaurant | null>(() => {
    if (!list.length) return null;
    const recent = recentRestaurantIds(visits.data ?? [], 1);
    const pool = list.filter((r) => !recent.includes(r.id));
    return pickOne(pool.length ? pool : list);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, seed, visits.data]);

  const lastVisit = visits.data?.[0];
  const lastRestaurant = lastVisit ? list.find((r) => r.id === lastVisit.restaurant) : undefined;
  const topRated = list
    .filter((r) => r.avgRating !== null)
    .sort((a, b) => b.avgRating! - a.avgRating! || b.reviewCount - a.reviewCount)
    .slice(0, 8);
  const pending = list.filter((r) => r.pending);

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      {/* Cabecera */}
      <header className="flex items-center justify-between">
        <button onClick={() => setNameOpen(true)} className="flex items-center gap-2.5 rounded-full py-1 pr-3 active:bg-white/5" aria-label="Cambiar de nombre">
          <Avatar name={name!} size={40} />
          <div className="text-left">
            <p className="text-xs text-mute">{greeting()},</p>
            <p className="-mt-0.5 font-display text-lg leading-tight font-extrabold">{name} 👋</p>
          </div>
        </button>
        <Link to="/restaurantes" className="rounded-full bg-smoke px-3.5 py-2 text-xs font-bold text-soft active:scale-95">
          {list.length} sitios
        </Link>
      </header>

      {/* Hero */}
      <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-flame via-flame-600 to-[#c42d0a] p-6 pb-5 shadow-[0_30px_60px_-20px_rgba(255,92,26,0.6)]">
        <div className="pointer-events-none absolute -top-10 -right-8 text-[150px] leading-none opacity-20 rotate-12 select-none">🍽️</div>
        <p className="text-sm font-bold tracking-wide text-ink/70 uppercase">{tagline}</p>
        <h1 className="mt-2 font-display text-[42px] leading-[0.92] font-extrabold tracking-tight text-ink">
          ¿Dónde
          <br />
          cenamos hoy?
        </h1>
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            haptic('heavy');
            navigate('/decidir');
          }}
          className="mt-6 flex h-16 w-full items-center justify-between rounded-[1.4rem] bg-ink pr-2 pl-5 text-left shadow-xl"
        >
          <span>
            <span className="block font-display text-lg leading-tight font-extrabold">Que decida la suerte</span>
            <span className="block text-xs text-mute">Ruleta · Dedos · Swipe · Duelos</span>
          </span>
          <span className="grid size-12 place-items-center rounded-2xl bg-flame text-ink">
            <Dices className="size-6" />
          </span>
        </motion.button>
      </section>

      {/* Recomendado */}
      <section className="mt-8">
        <SectionTitle
          emoji="🎯"
          action={
            list.length > 1 && (
              <button
                onClick={() => {
                  haptic('tick');
                  setSeed((s) => s + 1);
                }}
                className="flex items-center gap-1 text-sm font-bold text-flame active:scale-95"
              >
                <RotateCw className="size-4" /> Otro
              </button>
            )
          }
        >
          Hoy te recomendamos
        </SectionTitle>
        {restaurants.isPending ? (
          <Skeleton className="h-56 w-full" />
        ) : restaurants.isError ? (
          <ErrorState error={restaurants.error} onRetry={() => restaurants.refetch()} />
        ) : !recommended ? (
          <EmptyState emoji="🍽️" title="Aún no hay restaurantes" text="Añade vuestros sitios favoritos para empezar." action={<Link to="/restaurantes" className="rounded-full bg-flame px-5 py-3 font-bold text-ink">Añadir</Link>} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={recommended.id + seed} initial={{ opacity: 0, rotateX: -30, y: 20 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
              <Link to={`/restaurantes/${recommended.id}`} className="block overflow-hidden rounded-[var(--radius-card)] border border-line bg-coal active:scale-[0.98]">
                <div className="relative">
                  <RestaurantCover restaurant={recommended} className="h-40 w-full" emojiSize="text-6xl" rounded="rounded-none" />
                  <div className="absolute inset-0 bg-gradient-to-t from-coal via-transparent to-transparent" />
                  {recommended.pending && <PendingBadge className="absolute top-3 left-3" />}
                </div>
                <div className="-mt-6 flex items-end justify-between gap-3 p-4 pt-0">
                  <div className="relative min-w-0">
                    <h3 className="truncate font-display text-2xl font-extrabold tracking-tight">{recommended.name}</h3>
                    <p className="mt-0.5 truncate text-sm text-mute">
                      {[recommended.categories.map((c) => CATEGORY_MAP[c]?.label).join(', '), recommended.neighborhood, formatPrice(recommended.pricePerPerson)].filter(Boolean).join(' · ') ||
                        'Datos por completar'}
                    </p>
                    {recommended.avgRating !== null && (
                      <div className="mt-1 flex items-center gap-1.5 text-sm">
                        <Stars value={recommended.avgRating} /> <span className="font-bold">{recommended.avgRating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-white/[0.07]">
                    <ArrowRight className="size-5" />
                  </span>
                </div>
              </Link>
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* Última visita */}
      <section className="mt-8">
        <SectionTitle emoji="🕰️">La última vez</SectionTitle>
        {visits.isPending ? (
          <Skeleton className="h-20 w-full" />
        ) : visits.isError ? (
          <ErrorState error={visits.error} onRetry={() => visits.refetch()} />
        ) : !lastVisit ? (
          <div className="rounded-[var(--radius-card)] border border-dashed border-white/12 p-5 text-center text-sm text-mute">
            Todavía no hay cenas registradas. ¡La primera es la que más ilusión hace!
          </div>
        ) : (
          <Link to={lastRestaurant ? `/restaurantes/${lastRestaurant.id}` : '/historial'} className="flex items-center gap-3.5 rounded-[var(--radius-card)] border border-line bg-coal p-3 active:scale-[0.98]">
            {lastRestaurant ? (
              <RestaurantCover restaurant={lastRestaurant} className="size-16 shrink-0" emojiSize="text-3xl" rounded="rounded-2xl" />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-smoke text-3xl">🍽️</div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-extrabold">{lastVisit.restaurantName}</p>
              <p className="text-sm text-mute first-letter:uppercase">
                {formatRelative(lastVisit.date)}
                {lastVisit.attendees.length > 0 && ` · ${lastVisit.attendees.length} comensales`}
              </p>
            </div>
            <ChevronRight className="size-5 text-mute" />
          </Link>
        )}
      </section>

      {/* Mejor valorados */}
      {topRated.length > 0 && (
        <section className="mt-8">
          <SectionTitle emoji="⭐" action={<Link to="/ranking" className="text-sm font-bold text-flame">Ranking</Link>}>
            Los mejor valorados
          </SectionTitle>
          <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2">
            {topRated.map((r, i) => (
              <RestaurantTile key={r.id} r={r} badge={i < 3 ? <span className="text-2xl drop-shadow">{['🥇', '🥈', '🥉'][i]}</span> : undefined} />
            ))}
          </div>
        </section>
      )}

      {/* Pendientes */}
      {restaurants.isPending ? (
        <div className="mt-8 flex gap-3 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-[4/5] w-40 shrink-0" />
          ))}
        </div>
      ) : (
        pending.length > 0 && (
          <section className="mt-8">
            <SectionTitle emoji="✨">Pendientes de probar</SectionTitle>
            <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2">
              {pending.map((r) => (
                <RestaurantTile key={r.id} r={r} />
              ))}
            </div>
          </section>
        )
      )}

      {/* Categorías */}
      <section className="mt-8">
        <SectionTitle emoji="😋">¿Qué te apetece?</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5">
          {CATEGORIES.map((c, i) => {
            const count = list.filter((r) => r.categories.includes(c.key)).length;
            return (
              <motion.div key={c.key} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}>
                <Link
                  to={`/restaurantes?cat=${c.key}`}
                  className="relative flex aspect-square flex-col justify-between overflow-hidden rounded-3xl p-3 active:scale-95"
                  style={{ background: `linear-gradient(150deg, ${c.from}, ${c.to})` }}
                >
                  <span className="text-[34px] leading-none drop-shadow-lg">{c.emoji}</span>
                  <span>
                    <span className="block font-display text-[15px] leading-tight font-extrabold">{c.label}</span>
                    <span className="text-[11px] font-semibold text-white/70">{count} {count === 1 ? 'sitio' : 'sitios'}</span>
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <NameSheet open={nameOpen} onClose={() => setNameOpen(false)} />
    </div>
  );
}
