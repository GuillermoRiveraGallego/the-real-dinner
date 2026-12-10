import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownUp, ChevronRight, Dices, Plus, Search, X } from 'lucide-react';
import { CategoryChips } from '../components/restaurant/CategoryChips';
import { RestaurantCard } from '../components/restaurant/RestaurantCard';
import { Chip, EmptyState } from '../components/ui/misc';
import { Button } from '../components/ui/Button';
import { SORT_OPTIONS, matchesCategories, matchesSearch, sortRestaurants, type SortKey } from '../lib/filters';
import { CATEGORY_MAP } from '../lib/categories';
import { EDITING_ENABLED, useRestaurants } from '../lib/restaurants';
import { RestaurantFormSheet } from '../components/restaurant/RestaurantFormSheet';
import { useEditGate } from '../components/restaurant/EditGate';
import { storage } from '../lib/storage';
import { NOTES_ENABLED, useNotes } from '../lib/notes';
import { haptic } from '../lib/feedback';
import type { CategoryKey } from '../types';

export default function RestaurantsPage() {
  const [params, setParams] = useSearchParams();
  const { restaurants } = useRestaurants();
  const navigate = useNavigate();
  const gate = useEditGate();
  const [formOpen, setFormOpen] = useState(false);
  const [q, setQ] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const sortOptions = SORT_OPTIONS.filter((o) => o.key !== 'rating' || NOTES_ENABLED);
  const [sort, setSortState] = useState<SortKey>(() => {
    const saved = storage.get<string>('dc:sort', 'name');
    return sortOptions.some((o) => o.key === saved) ? (saved as SortKey) : 'name';
  });
  const { summary } = useNotes();

  const cats = useMemo(
    () => (params.get('cat') ?? '').split(',').filter((c): c is CategoryKey => !!c && c in CATEGORY_MAP),
    [params],
  );
  const setCats = (v: CategoryKey[]) => setParams(v.length ? { cat: v.join(',') } : {}, { replace: true });
  const setSort = (s: SortKey) => {
    storage.set('dc:sort', s);
    setSortState(s);
  };
  const hasPending = restaurants.some((r) => r.pending);

  const filtered = useMemo(() => {
    const list = restaurants.filter((r) => matchesSearch(r, q) && matchesCategories(r, cats) && (!onlyPending || r.pending));
    const ratings = new Map([...summary].map(([id, s]) => [id, s.avg]));
    return sortRestaurants(list, sort, ratings);
  }, [restaurants, q, cats, onlyPending, sort, summary]);

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-mute">El catálogo del grupo</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Restaurantes</h1>
        </div>
        {EDITING_ENABLED && (
          <Button icon={<Plus className="size-5" />} onClick={() => gate.run(() => setFormOpen(true))}>
            Añadir
          </Button>
        )}
      </header>

      {/* Decidir: ahora vive aquí */}
      <Link
        to="/decidir"
        onClick={() => haptic('heavy')}
        className="mt-4 flex items-center gap-3 rounded-[1.4rem] bg-gradient-to-r from-flame to-[#c42d0a] p-3 pr-4 text-ink shadow-[0_14px_34px_-14px_rgba(255,92,26,0.8)] active:scale-[0.98]"
      >
        <motion.span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ink text-flame" animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.5 }}>
          <Dices className="size-6" />
        </motion.span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-tight font-extrabold">¿No os decidís?</span>
          <span className="block text-xs font-semibold text-ink/70">Ruleta · Dedos · Swipe · Duelos</span>
        </span>
        <ChevronRight className="size-6" />
      </Link>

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
        {sortOptions.map((o) => (
          <Chip key={o.key} size="sm" active={sort === o.key} onClick={() => setSort(o.key)} className={sort === o.key ? '' : 'bg-transparent'}>
            {o.label}
          </Chip>
        ))}
        {hasPending && (
          <>
            <span className="mx-1 h-5 w-px shrink-0 bg-line" />
            <Chip size="sm" emoji="✨" active={onlyPending} onClick={() => setOnlyPending((v) => !v)}>
              Por probar
            </Chip>
          </>
        )}
      </div>

      <div className="mt-4">
        {filtered.length === 0 ? (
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
      {gate.sheet}
      <RestaurantFormSheet open={formOpen} onClose={() => setFormOpen(false)} onSaved={(r) => navigate(`/restaurantes/${r.id}`)} />
    </div>
  );
}
