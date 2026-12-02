import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { storage } from '../lib/storage';
import { DEFAULT_DRAW_FILTERS, type DrawFilters } from '../lib/filters';

/** Filtros del sorteo y participantes, compartidos entre los modos de decisión (guardados en el móvil). */
interface DrawCtx {
  filters: DrawFilters;
  setFilters: (f: DrawFilters | ((prev: DrawFilters) => DrawFilters)) => void;
  participants: string[];
  setParticipants: (p: string[]) => void;
}

const Ctx = createContext<DrawCtx | null>(null);
const FKEY = 'dc:draw-filters';
const PKEY = 'dc:participants';

export function DrawProvider({ children }: { children: ReactNode }) {
  const [filters, setFiltersState] = useState<DrawFilters>(() => {
    const saved = storage.get<Partial<DrawFilters>>(FKEY, {});
    return {
      categories: saved.categories ?? DEFAULT_DRAW_FILTERS.categories,
      maxBudget: saved.maxBudget ?? DEFAULT_DRAW_FILTERS.maxBudget,
      includeUnknownPrice: saved.includeUnknownPrice ?? DEFAULT_DRAW_FILTERS.includeUnknownPrice,
      excludedIds: saved.excludedIds ?? DEFAULT_DRAW_FILTERS.excludedIds,
    };
  });
  const [participants, setParticipantsState] = useState<string[]>(() => storage.get(PKEY, []));

  const setFilters = useCallback<DrawCtx['setFilters']>((f) => {
    setFiltersState((prev) => {
      const next = typeof f === 'function' ? f(prev) : f;
      storage.set(FKEY, next);
      return next;
    });
  }, []);

  const setParticipants = useCallback((p: string[]) => {
    storage.set(PKEY, p);
    setParticipantsState(p);
  }, []);

  const value = useMemo(() => ({ filters, setFilters, participants, setParticipants }), [filters, setFilters, participants, setParticipants]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDraw() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDraw fuera de DrawProvider');
  return ctx;
}
