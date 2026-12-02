import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, MessageCircle, Plus } from 'lucide-react';
import { useRestaurants, useVisits } from '../api/hooks';
import { useUser } from '../context/UserContext';
import { METHODS } from '../lib/categories';
import { formatMonth } from '../lib/format';
import { RestaurantCover } from '../components/restaurant/RestaurantCover';
import { VisitSheet } from '../components/visit/VisitSheet';
import { Button } from '../components/ui/Button';
import { AvatarStack, EmptyState, ErrorState, Skeleton } from '../components/ui/misc';
import type { Visit } from '../types';

export default function HistoryPage() {
  const visits = useVisits();
  const restaurants = useRestaurants();
  const { name } = useUser();
  const [editing, setEditing] = useState<Visit | undefined>();
  const [open, setOpen] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, Visit[]>();
    for (const v of visits.data ?? []) {
      const d = new Date(v.date);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(v);
    }
    return [...map.values()];
  }, [visits.data]);

  const byId = new Map((restaurants.data ?? []).map((r) => [r.id, r]));

  const openNew = () => {
    setEditing(undefined);
    setOpen(true);
  };

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold text-mute">Vuestro diario gastronómico</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Historial</h1>
        </div>
        <Button icon={<Plus className="size-5" />} onClick={openNew}>
          Cena
        </Button>
      </header>

      <div className="mt-6">
        {visits.isPending ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : visits.isError ? (
          <ErrorState error={visits.error} onRetry={() => visits.refetch()} />
        ) : groups.length === 0 ? (
          <EmptyState
            emoji="📖"
            title="El diario está en blanco"
            text="Cuando confirméis una cena, aparecerá aquí. También podéis apuntar cenas pasadas."
            action={<Button onClick={openNew}>Registrar una cena</Button>}
          />
        ) : (
          <div className="space-y-7">
            {groups.map((g) => (
              <section key={g[0].id}>
                <h2 className="sticky top-0 z-10 -mx-4 bg-ink/85 px-4 pt-[calc(env(safe-area-inset-top)+0.25rem)] pb-2 font-display text-lg font-extrabold text-soft backdrop-blur-lg">
                  {formatMonth(g[0].date)} <span className="text-sm font-semibold text-mute">· {g.length}</span>
                </h2>
                <ol className="relative space-y-3 border-l-2 border-dashed border-white/10 pl-5">
                  {g.map((v, i) => {
                    const r = byId.get(v.restaurant);
                    const d = new Date(v.date);
                    return (
                      <motion.li key={v.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 6) * 0.04 }} className="relative">
                        <span className="absolute top-5 -left-[27px] size-3 rounded-full bg-flame ring-4 ring-ink" />
                        <button
                          onClick={() => {
                            setEditing(v);
                            setOpen(true);
                          }}
                          className="flex w-full gap-3 rounded-[1.4rem] border border-line bg-coal p-3 text-left active:scale-[0.98] active:bg-smoke"
                        >
                          <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-smoke py-2">
                            <span className="font-display text-xl leading-none font-black">{d.getDate()}</span>
                            <span className="text-[10px] font-bold text-mute uppercase">{d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate font-display text-lg leading-tight font-extrabold">{v.restaurantName}</p>
                              {r && <RestaurantCover restaurant={r} className="size-9 shrink-0" emojiSize="text-base" rounded="rounded-xl" />}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-semibold">
                                {METHODS[v.method]?.emoji} {METHODS[v.method]?.label}
                              </span>
                              {v.decidedBy && (
                                <span className="flex items-center gap-1 rounded-full bg-sun/10 px-2 py-0.5 font-semibold text-sun">
                                  <Crown className="size-3" /> {v.decidedBy}
                                </span>
                              )}
                              {!r && <span className="rounded-full bg-nope/10 px-2 py-0.5 font-semibold text-nope">Eliminado</span>}
                            </div>
                            {v.attendees.length > 0 && (
                              <div className="mt-2 flex items-center gap-2">
                                <AvatarStack names={v.attendees} size={24} max={5} />
                                {name && v.attendees.some((a) => a.toLowerCase() === name.toLowerCase()) && <span className="text-xs text-mute">Estuviste</span>}
                              </div>
                            )}
                            {v.comment && (
                              <p className="mt-2 flex gap-1.5 text-sm text-soft">
                                <MessageCircle className="mt-0.5 size-3.5 shrink-0 text-mute" /> {v.comment}
                              </p>
                            )}
                          </div>
                        </button>
                      </motion.li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>

      <VisitSheet open={open} onClose={() => setOpen(false)} visit={editing} draft={editing ? undefined : { attendees: name ? [name] : [] }} />
    </div>
  );
}
