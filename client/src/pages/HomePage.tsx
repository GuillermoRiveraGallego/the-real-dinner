import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Dices, RotateCw } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useRestaurants } from '../lib/restaurants';
import { NOTES_ENABLED, useNotes } from '../lib/notes';
import { CATEGORIES, CATEGORY_MAP } from '../lib/categories';
import { formatPrice, formatRelative } from '../lib/format';
import { pickOne } from '../lib/random';
import { haptic } from '../lib/feedback';
import { Avatar, EmptyState, SectionTitle } from '../components/ui/misc';
import { Stars } from '../components/ui/Stars';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { PendingBadge, RestaurantTile } from '../components/restaurant/RestaurantCard';
import { NameSheet } from '../components/NameGate';
import type { CategoryKey, Restaurant } from '../types';
import { countdown, formatPlanDate, nextPlan, plansStore } from '../lib/plans';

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
  const navigate = useNavigate();
  const [seed, setSeed] = useState(0);
  const tagline = useMemo(() => pickOne(TAGLINES), []);

  const { restaurants: list } = useRestaurants();
  const getRestaurant = (id: string) => list.find((r) => r.id === id);
  // Recomendación aleatoria (cambia con «Otro»). Si el elegido desaparece de la lista, se elige otro.
  const [recId, setRecId] = useState<string | null>(null);
  const recommended: Restaurant | null = list.find((r) => r.id === recId) ?? null;
  useEffect(() => {
    if (!recommended && list.length) setRecId(pickOne(list).id);
  }, [recommended, list]);
  const reroll = () => {
    const others = list.filter((r) => r.id !== recId);
    if (others.length) setRecId(pickOne(others).id);
    setSeed((s) => s + 1);
  };
  const pending = list.filter((r) => r.pending);
  const { notes } = useNotes();
  const latest = notes.filter((n) => getRestaurant(n.restaurant_id)).slice(0, 3);
  const byCategory = (c: CategoryKey) => list.filter((r) => r.categories.includes(c));
  // Carruseles de las categorías con más sitios.
  const featured = CATEGORIES.map((c) => ({ c, items: byCategory(c.key) }))
    .filter((x) => x.items.length >= 2)
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 3);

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
        <div className="pointer-events-none absolute -top-10 -right-8 rotate-12 text-[150px] leading-none opacity-20 select-none">🍽️</div>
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

      {/* Más cosas del grupo */}
      <section className="mt-4 grid grid-cols-4 gap-2">
        {[
          { to: '/planes', emoji: '🗺️', label: 'Planes', bg: 'bg-mint/12 text-mint' },
          { to: '/juegos/impostor', emoji: '🕵️', label: 'Impostor', bg: 'bg-bubble/12 text-bubble' },
          { to: '/juegos/porras', emoji: '🎯', label: 'Porras', bg: 'bg-sun/12 text-sun' },
          { to: '/juegos/rankings', emoji: '🏆', label: 'Rankings', bg: 'bg-grape/15 text-[#b79cff]' },
        ].map((q, i) => (
          <motion.div key={q.to} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
            <Link to={q.to} onClick={() => haptic('tap')} className={`flex flex-col items-center gap-1 rounded-2xl py-3 active:scale-95 ${q.bg}`}>
              <span className="text-2xl">{q.emoji}</span>
              <span className="text-[11px] font-extrabold">{q.label}</span>
            </Link>
          </motion.div>
        ))}
      </section>

      <NextPlanCard />

      {/* Recomendado */}
      <section className="mt-8">
        <SectionTitle
          emoji="🎯"
          action={
            list.length > 1 && (
              <button
                onClick={() => {
                  haptic('tick');
                  reroll();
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
        {!recommended ? (
          <EmptyState emoji="🍽️" title="Aún no hay restaurantes" text="Añádelos en src/data/restaurants.ts." />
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
                        'Toca para ver más'}
                    </p>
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

      {/* Últimos comentarios del grupo */}
      {NOTES_ENABLED && latest.length > 0 && (
        <section className="mt-8">
          <SectionTitle emoji="💬">Lo último del grupo</SectionTitle>
          <div className="space-y-2">
            {latest.map((n) => (
              <Link key={n.id} to={`/restaurantes/${n.restaurant_id}`} className="flex gap-3 rounded-2xl border border-line bg-coal p-3.5 active:scale-[0.98] active:bg-smoke">
                <Avatar name={n.author} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">
                    <b>{n.author}</b> <span className="text-mute">en</span> <b className="text-flame-300">{getRestaurant(n.restaurant_id)!.name}</b>
                  </p>
                  {n.rating !== null && <Stars value={n.rating} size={12} />}
                  {n.body && <p className="mt-0.5 line-clamp-2 text-[15px] text-soft">{n.body}</p>}
                  <p className="mt-1 text-xs text-mute first-letter:uppercase">{formatRelative(n.created_at)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Pendientes */}
      {pending.length > 0 && (
        <section className="mt-8">
          <SectionTitle emoji="✨">Pendientes de probar</SectionTitle>
          <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2">
            {pending.map((r) => (
              <RestaurantTile key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      {/* Carruseles por categoría */}
      {featured.map(({ c, items }) => (
        <section key={c.key} className="mt-8">
          <SectionTitle
            emoji={c.emoji}
            action={
              <Link to={`/restaurantes?cat=${c.key}`} className="text-sm font-bold text-flame">
                Ver todos
              </Link>
            }
          >
            {c.label}
          </SectionTitle>
          <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2">
            {items.map((r) => (
              <RestaurantTile key={r.id} r={r} />
            ))}
          </div>
        </section>
      ))}

      {/* Categorías */}
      <section className="mt-8">
        <SectionTitle emoji="😋">¿Qué te apetece?</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5">
          {CATEGORIES.map((c, i) => {
            const count = byCategory(c.key).length;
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
                    <span className="text-[11px] font-semibold text-white/70">
                      {count} {count === 1 ? 'sitio' : 'sitios'}
                    </span>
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

/** El próximo plan con fecha, con cuenta atrás. */
function NextPlanCard() {
  const { rows } = plansStore.use();
  const p = nextPlan(rows);
  if (!p) return null;
  return (
    <Link to="/planes" onClick={() => haptic('tap')} className="mt-4 flex items-center gap-3 rounded-3xl border border-line bg-smoke p-3 active:scale-[0.98]">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ash text-2xl">{p.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold tracking-wider text-mute uppercase">Próximo plan</span>
        <span className="block truncate font-display text-lg leading-tight font-extrabold">{p.title}</span>
        <span className="block text-xs text-soft">
          {formatPlanDate(p.plan_date!)}
          {p.people.length ? ` · ${p.people.length} apuntados` : ''}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-flame/15 px-3 py-1.5 text-xs font-extrabold text-flame">{countdown(p.plan_date!)}</span>
    </Link>
  );
}
