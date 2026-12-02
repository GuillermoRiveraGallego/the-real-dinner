import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { useRestaurants, useVisits } from '../../api/hooks';
import { useDraw } from '../../context/DrawContext';
import { applyDrawFilters, finalCandidates, recentRestaurantIds } from '../../lib/filters';
import { haptic } from '../../lib/feedback';
import { CategoryChips } from '../restaurant/CategoryChips';
import { RestaurantCover } from '../restaurant/RestaurantCover';
import { FriendPicker } from '../FriendPicker';
import { Chip, Toggle } from '../ui/misc';
import { formatPrice } from '../../lib/format';

/** Candidatos del sorteo según los filtros compartidos. */
export function useCandidates() {
  const restaurants = useRestaurants();
  const visits = useVisits();
  const { filters } = useDraw();
  const candidates = useMemo(() => finalCandidates(restaurants.data ?? [], filters, visits.data ?? []), [restaurants.data, filters, visits.data]);
  return {
    candidates,
    all: restaurants.data ?? [],
    isPending: restaurants.isPending || visits.isPending,
    error: restaurants.error ?? visits.error,
    refetch: () => {
      void restaurants.refetch();
      void visits.refetch();
    },
  };
}

const BUDGETS: Array<number | null> = [null, 10, 15, 20, 30, 40];
const RECENT = [
  { n: 0, label: 'No excluir' },
  { n: 1, label: 'El último' },
  { n: 2, label: 'Últimos 2' },
  { n: 3, label: 'Últimos 3' },
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-4 last:border-0">
      <h3 className="mb-2.5 text-[13px] font-bold tracking-wide text-mute uppercase">{title}</h3>
      {children}
    </section>
  );
}

export function DrawSettings({ showParticipants = true }: { showParticipants?: boolean }) {
  const { filters, setFilters, participants, setParticipants } = useDraw();
  const restaurants = useRestaurants();
  const visits = useVisits();
  const all = restaurants.data ?? [];
  const prefiltered = applyDrawFilters(all, filters, visits.data ?? []);
  const final = finalCandidates(all, filters, visits.data ?? []);
  const recentNames = recentRestaurantIds(visits.data ?? [], filters.excludeRecent)
    .map((id) => all.find((r) => r.id === id)?.name)
    .filter(Boolean);

  const toggleExcluded = (id: string) => {
    haptic('tick');
    setFilters((f) => ({ ...f, excludedIds: f.excludedIds.includes(id) ? f.excludedIds.filter((x) => x !== id) : [...f.excludedIds, id] }));
  };

  return (
    <div>
      <Block title="Tipo de comida">
        <CategoryChips wrap size="sm" value={filters.categories} onChange={(categories) => setFilters((f) => ({ ...f, categories }))} />
        {filters.categories.length > 0 && (
          <button className="mt-2 text-sm font-semibold text-flame" onClick={() => setFilters((f) => ({ ...f, categories: [] }))}>
            Quitar filtro de comida
          </button>
        )}
      </Block>

      <Block title="Presupuesto por persona">
        <div className="flex flex-wrap gap-2">
          {BUDGETS.map((b) => (
            <Chip key={String(b)} size="sm" active={filters.maxBudget === b} onClick={() => setFilters((f) => ({ ...f, maxBudget: b }))}>
              {b === null ? 'Sin límite' : `≤ ${b} €`}
            </Chip>
          ))}
        </div>
        {filters.maxBudget !== null && (
          <div className="mt-2">
            <Toggle checked={filters.includeUnknownPrice} onChange={(v) => setFilters((f) => ({ ...f, includeUnknownPrice: v }))} label="Incluir los que no tienen precio" />
          </div>
        )}
      </Block>

      <Block title="Excluir los últimos visitados">
        <div className="flex flex-wrap gap-2">
          {RECENT.map((o) => (
            <Chip key={o.n} size="sm" active={filters.excludeRecent === o.n} onClick={() => setFilters((f) => ({ ...f, excludeRecent: o.n }))}>
              {o.label}
            </Chip>
          ))}
        </div>
        {recentNames.length > 0 && <p className="mt-2 text-xs text-mute">Fuera: {recentNames.join(', ')}</p>}
      </Block>

      {showParticipants && (
        <Block title="¿Quiénes cenáis hoy?">
          <FriendPicker value={participants} onChange={setParticipants} />
          <p className="mt-2 text-xs text-mute">Se usarán como asistentes al confirmar la cena.</p>
        </Block>
      )}

      <Block title={`Restaurantes en juego (${final.length}/${prefiltered.length})`}>
        {prefiltered.length === 0 ? (
          <p className="text-sm text-mute">Ningún restaurante cumple los filtros.</p>
        ) : (
          <>
            <div className="mb-2 flex gap-3 text-sm font-semibold">
              <button className="text-flame" onClick={() => setFilters((f) => ({ ...f, excludedIds: [] }))}>
                Todos
              </button>
              <button className="text-mute" onClick={() => setFilters((f) => ({ ...f, excludedIds: [...new Set([...f.excludedIds, ...prefiltered.map((r) => r.id)])] }))}>
                Ninguno
              </button>
            </div>
            <div className="space-y-1.5">
              {prefiltered.map((r) => {
                const on = !filters.excludedIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    onClick={() => toggleExcluded(r.id)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition ${on ? 'bg-smoke' : 'bg-transparent opacity-45'}`}
                  >
                    <RestaurantCover restaurant={r} className="size-11 shrink-0" emojiSize="text-xl" rounded="rounded-xl" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-semibold ${on ? '' : 'line-through'}`}>{r.name}</span>
                      <span className="block truncate text-xs text-mute">{formatPrice(r.pricePerPerson) ?? 'Precio ?'}</span>
                    </span>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-flame bg-flame text-ink' : 'border-white/20'}`}>
                      {on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Block>
    </div>
  );
}
