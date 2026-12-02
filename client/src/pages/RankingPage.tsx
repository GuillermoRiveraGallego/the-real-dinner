import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { useStats } from '../api/hooks';
import { CATEGORY_MAP, METHODS } from '../lib/categories';
import { formatMonthShort, formatRelative, plural } from '../lib/format';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { Avatar, EmptyState, ErrorState, SectionTitle, Skeleton, Stars } from '../components/ui/misc';
import type { Restaurant } from '../types';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function RankingPage() {
  const stats = useStats();

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <p className="text-sm font-semibold text-mute">Datos que no mienten</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Ranking</h1>

      {stats.isPending ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-64" />
          <Skeleton className="h-40" />
        </div>
      ) : stats.isError ? (
        <div className="mt-6">
          <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
        </div>
      ) : (
        <Content s={stats.data} />
      )}
    </div>
  );
}

function Content({ s }: { s: NonNullable<ReturnType<typeof useStats>['data']> }) {
  const fav = s.favoriteCategory ? CATEGORY_MAP[s.favoriteCategory] : null;
  const maxCat = Math.max(1, ...s.categories.map((c) => c.count));
  const maxVisits = Math.max(1, ...s.mostVisited.map((r) => r.visitCount));
  const maxMonth = Math.max(1, ...s.monthly.map((m) => m.count));
  const topDecider = s.deciders[0];

  return (
    <div className="mt-5 space-y-8">
      {/* Totales */}
      <div className="grid grid-cols-3 gap-2">
        <Total value={s.totals.visits} label="cenas" big />
        <Total value={s.totals.restaurants} label="sitios" />
        <Total value={s.totals.reviews} label="opiniones" />
      </div>

      {/* Podio */}
      <section>
        <SectionTitle emoji="⭐">Mejor valorados</SectionTitle>
        {s.topRated.length === 0 ? (
          <EmptyState emoji="🏅" title="Podio vacío" text="Valorad los restaurantes para ver quién se lleva el oro." />
        ) : (
          <>
            <Podium items={s.topRated.slice(0, 3)} />
            {s.topRated.slice(3).map((r, i) => (
              <Row key={r.id} r={r} rank={i + 4} right={<span className="font-bold text-sun">★ {r.avgRating?.toFixed(1)}</span>} />
            ))}
          </>
        )}
      </section>

      {/* Más visitados */}
      <section>
        <SectionTitle emoji="🔁">Los de siempre</SectionTitle>
        {s.mostVisited.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/12 p-4 text-center text-sm text-mute">Registrad cenas para ver vuestros fijos.</p>
        ) : (
          <div className="space-y-2.5">
            {s.mostVisited.map((r, i) => (
              <Link key={r.id} to={`/restaurantes/${r.id}`} className="block">
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="truncate font-bold">
                    {MEDALS[i] ?? `${i + 1}.`} {r.name}
                  </span>
                  <span className="shrink-0 font-display font-extrabold text-flame">{r.visitCount}</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-flame to-sun" initial={{ width: 0 }} whileInView={{ width: `${(r.visitCount / maxVisits) * 100}%` }} viewport={{ once: true }} transition={{ delay: i * 0.08, type: 'spring', stiffness: 80, damping: 16 }} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Categoría favorita */}
      <section>
        <SectionTitle emoji="😋">Comida favorita</SectionTitle>
        {!fav ? (
          <p className="rounded-2xl border border-dashed border-white/12 p-4 text-center text-sm text-mute">Aún no sabemos qué os tira más. ¡A cenar!</p>
        ) : (
          <div className="overflow-hidden rounded-[1.75rem] border border-line bg-coal">
            <div className="relative flex items-center gap-4 p-5" style={{ background: `linear-gradient(135deg, ${fav.from}, ${fav.to})` }}>
              <motion.span initial={{ scale: 0, rotate: -30 }} whileInView={{ scale: 1, rotate: 0 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 260, damping: 12 }} className="text-6xl drop-shadow-xl">
                {fav.emoji}
              </motion.span>
              <div>
                <p className="text-xs font-bold tracking-wide text-white/75 uppercase">Lo que más os tira</p>
                <p className="font-display text-3xl font-extrabold">{fav.label}</p>
              </div>
            </div>
            <div className="space-y-2 p-4">
              {s.categories.map((c) => (
                <div key={c.category} className="flex items-center gap-2.5 text-sm">
                  <span className="w-6 text-center text-lg">{CATEGORY_MAP[c.category]?.emoji}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div className="h-full rounded-full" style={{ background: CATEGORY_MAP[c.category]?.from }} initial={{ width: 0 }} whileInView={{ width: `${(c.count / maxCat) * 100}%` }} viewport={{ once: true }} />
                  </div>
                  <span className="w-6 text-right font-bold">{c.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Quién decide */}
      <section>
        <SectionTitle emoji="👑">Quién manda aquí</SectionTitle>
        {!topDecider ? (
          <p className="rounded-2xl border border-dashed border-white/12 p-4 text-center text-sm text-mute">Cuando registréis quién decidió, aquí saldrá el que más manda.</p>
        ) : (
          <div className="rounded-[1.75rem] border border-line bg-coal p-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Crown className="absolute -top-5 left-1/2 size-7 -translate-x-1/2 rotate-[-8deg] text-sun" fill="currentColor" />
                <Avatar name={topDecider.name} size={64} />
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold">{topDecider.name}</p>
                <p className="text-sm text-mute">Ha decidido {plural(topDecider.count, 'cena', 'cenas')}. Sospechoso.</p>
              </div>
            </div>
            {s.deciders.length > 1 && (
              <div className="mt-4 space-y-1.5 border-t border-line pt-3">
                {s.deciders.slice(1, 6).map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2.5 text-sm">
                    <span className="w-5 text-mute">{i + 2}.</span>
                    <Avatar name={d.name} size={24} />
                    <span className="flex-1 font-semibold">{d.name}</span>
                    <span className="font-bold">{d.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Actividad mensual */}
      <section>
        <SectionTitle emoji="📈">Cenas por mes</SectionTitle>
        <div className="flex h-36 items-end gap-2 rounded-[1.75rem] border border-line bg-coal p-4 pt-6">
          {s.monthly.map((m, i) => (
            <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-xs font-bold text-soft">{m.count || ''}</span>
              <motion.div
                className={`w-full rounded-lg ${i === s.monthly.length - 1 ? 'bg-flame' : 'bg-white/15'}`}
                initial={{ height: 0 }}
                whileInView={{ height: `${Math.max(4, (m.count / maxMonth) * 100)}%` }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05, type: 'spring', stiffness: 120, damping: 16 }}
              />
              <span className="text-[11px] font-semibold text-mute capitalize">{formatMonthShort(m.month)}</span>
            </div>
          ))}
        </div>
        {s.methods.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {s.methods.map((m) => (
              <span key={m.method} className="rounded-full bg-smoke px-3 py-1.5 text-sm font-semibold">
                {METHODS[m.method]?.emoji} {METHODS[m.method]?.label} · {m.count}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Menos visitados */}
      {s.leastVisited.length > 0 && (
        <section>
          <SectionTitle emoji="🥺">Os echan de menos</SectionTitle>
          {s.leastVisited.map((r, i) => (
            <Row key={r.id} r={r} rank={i + 1} right={<span className="text-xs text-mute">{r.lastVisitAt ? formatRelative(r.lastVisitAt) : 'sin visitas'}</span>} />
          ))}
        </section>
      )}

      {/* Pendientes */}
      <section>
        <SectionTitle emoji="✨">Pendientes de probar ({s.pending.length})</SectionTitle>
        {s.pending.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/12 p-4 text-center text-sm text-mute">¡Lo habéis probado todo! Hora de descubrir sitios nuevos.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {s.pending.map((r) => (
              <Link key={r.id} to={`/restaurantes/${r.id}`} className="flex items-center gap-2 rounded-full border border-sun/25 bg-sun/[0.07] py-1 pr-3.5 pl-1 text-sm font-semibold active:scale-95">
                <RestaurantCover restaurant={r} className="size-7" emojiSize="text-sm" rounded="rounded-full" />
                {r.name}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Total({ value, label, big }: { value: number; label: string; big?: boolean }) {
  return (
    <div className={`rounded-2xl p-3.5 ${big ? 'bg-flame text-ink' : 'border border-line bg-coal'}`}>
      <motion.p initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-4xl leading-none font-black">
        {value}
      </motion.p>
      <p className={`mt-1 text-xs font-bold uppercase ${big ? 'text-ink/70' : 'text-mute'}`}>{label}</p>
    </div>
  );
}

function Podium({ items }: { items: Restaurant[] }) {
  // Orden visual: 2º, 1º, 3º
  const order = [items[1], items[0], items[2]];
  const heights = ['h-24', 'h-32', 'h-16'];
  const places = [2, 1, 3];
  return (
    <div className="mb-3 flex items-end justify-center gap-2.5">
      {order.map((r, i) =>
        r ? (
          <Link key={r.id} to={`/restaurantes/${r.id}`} className="flex w-1/3 flex-col items-center">
            <motion.div initial={{ y: 30, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.15 * (3 - places[i]), type: 'spring', stiffness: 200, damping: 16 }} className="relative mb-2">
              <RestaurantCover restaurant={r} className={`${places[i] === 1 ? 'size-20' : 'size-16'} shadow-xl`} emojiSize="text-3xl" rounded="rounded-full" />
              <span className="absolute -right-1 -bottom-1 text-2xl drop-shadow">{MEDALS[places[i] - 1]}</span>
            </motion.div>
            <p className="line-clamp-2 min-h-[2.5em] px-1 text-center text-sm leading-tight font-bold">{r.name}</p>
            <Stars value={r.avgRating} size={11} className="my-1" />
            <motion.div
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 * i, type: 'spring', stiffness: 120, damping: 14 }}
              style={{ transformOrigin: 'bottom' }}
              className={`${heights[i]} w-full rounded-t-2xl ${places[i] === 1 ? 'bg-gradient-to-b from-sun to-[#c99a14]' : places[i] === 2 ? 'bg-gradient-to-b from-[#d4d4d8] to-[#8a8a92]' : 'bg-gradient-to-b from-[#e0954f] to-[#8f5524]'} flex justify-center pt-2`}
            >
              <span className="font-display text-2xl font-black text-ink/80">{r.avgRating?.toFixed(1)}</span>
            </motion.div>
          </Link>
        ) : (
          <div key={i} className="w-1/3" />
        ),
      )}
    </div>
  );
}

function Row({ r, rank, right }: { r: Restaurant; rank: number; right: React.ReactNode }) {
  return (
    <Link to={`/restaurantes/${r.id}`} className="mb-2 flex items-center gap-3 rounded-2xl bg-coal p-2.5 pr-4 active:bg-smoke">
      <span className="w-6 text-center font-display font-extrabold text-mute">{rank}</span>
      <RestaurantCover restaurant={r} className="size-11 shrink-0" emojiSize="text-xl" rounded="rounded-xl" />
      <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
      {right}
    </Link>
  );
}
