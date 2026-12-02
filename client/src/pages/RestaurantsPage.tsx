import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownUp, Plus, Search, X } from 'lucide-react';
import { useRestaurants } from '../api/hooks';
import { CategoryChips } from '../components/restaurant/CategoryChips';
import { RestaurantCard } from '../components/restaurant/RestaurantCard';
import { RestaurantFormSheet } from '../components/restaurant/RestaurantFormSheet';
import { Chip, EmptyState, ErrorState, Skeleton } from '../components/ui/misc';
import { Button } from '../components/ui/Button';
import { SORT_OPTIONS, matchesCategories, matchesSearch, sortRestaurants, type SortKey } from '../lib/filters';
import { CATEGORY_MAP } from '../lib/categories';
import { storage } from '../lib/storage';
import { haptic } from '../lib/feedback';
import type { CategoryKey } from '../types';

export default function RestaurantsPage() {
  const restaurants = useRestaurants();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [sort, setSortState] = useState<SortKey>(() => storage.get('dc:sort', 'rating'));
  const [formOpen, setFormOpen] = useState(false);

  const cats = useMemo(
    () => (params.get('cat') ?? '').split(',').filter((c): c is CategoryKey => !!c && c in CATEGORY_MAP),
    [params],
  );
  const setCats = (v: CategoryKey[]) => setParams(v.length ? { cat: v.join(',') } : {}, { replace: true });
  const setSort = (s: SortKey) => {
    storage.set('dc:sort', s);
    setSortState(s);
  };

  const filtered = useMemo(() => {
    const list = (restaurants.data ?? []).filter((r) => matchesSearch(r, q) && matchesCategories(r, cats) && (!onlyPending || r.pending));
    return sortRestaurants(list, sort);
  }, [restaurants.data, q, cats, onlyPending, sort]);

  const anyFilter = q || cats.length || onlyPending;

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold text-mute">El catálogo del grupo</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Restaurantes</h1>
        </div>
        <Button size="md" icon={<Plus className="size-5" />} onClick={() => setFormOpen(true)} aria-label="Añadir restaurante">
          Añadir
        </Button>
      </header>

      {/* Buscador */}
      <div className="sticky top-0 z-20 -mx-4 mt-4 bg-ink/85 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-3 backdrop-blur-xl">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-mute" />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, barrio…"
            className="h-12 w-full rounded-2xl border border-line bg-smoke pr-11 pl-12 text-white outline-none placeholder:text-white/35 focus:border-flame/60"
          />
          {q && (
            <button className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/10" onClick={() => setQ('')} aria-label="Borrar búsqueda">
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="mt-3">
          <CategoryChips value={cats} onChange={setCats} size="sm" />
        </div>
      </div>

      {/* Orden */}
      <div className="no-scrollbar -mx-4 mt-1 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <ArrowDownUp className="size-4 shrink-0 text-mute" />
        {SORT_OPTIONS.map((o) => (
          <Chip key={o.key} size="sm" active={sort === o.key} onClick={() => setSort(o.key)} className={sort === o.key ? '' : 'bg-transparent'}>
            {o.label}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px shrink-0 bg-line" />
        <Chip size="sm" emoji="✨" active={onlyPending} onClick={() => setOnlyPending((v) => !v)}>
          Por probar
        </Chip>
      </div>

      <div className="mt-4">
        {restaurants.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-[112px] w-full" />
            ))}
          </div>
        ) : restaurants.isError ? (
          <ErrorState error={restaurants.error} onRetry={() => restaurants.refetch()} />
        ) : filtered.length === 0 ? (
          anyFilter ? (
            <EmptyState
              emoji="🔍"
              title="Nada por aquí"
              text="Ningún sitio cumple esos filtros."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    haptic('tap');
                    setQ('');
                    setCats([]);
                    setOnlyPending(false);
                  }}
                >
                  Quitar filtros
                </Button>
              }
            />
          ) : (
            <EmptyState emoji="🍽️" title="El catálogo está vacío" text="Añadid vuestro primer restaurante." action={<Button onClick={() => setFormOpen(true)}>Añadir restaurante</Button>} />
          )
        ) : (
          <>
            <p className="mb-2 text-xs font-semibold text-mute">
              {filtered.length} {filtered.length === 1 ? 'restaurante' : 'restaurantes'}
            </p>
            <motion.div layout className="space-y-3">
              <AnimatePresence initial={false}>
                {filtered.map((r, i) => (
                  <RestaurantCard key={r.id} r={r} index={i} />
                ))}
              </AnimatePresence>
            </motion.div>
          </>
        )}
      </div>

      <RestaurantFormSheet open={formOpen} onClose={() => setFormOpen(false)} onSaved={(r) => navigate(`/restaurantes/${r.id}`)} />
    </div>
  );
}
