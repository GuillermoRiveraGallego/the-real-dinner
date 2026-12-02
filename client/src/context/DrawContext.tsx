import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { storage } from '../lib/storage';
import { DEFAULT_DRAW_FILTERS, type DrawFilters } from '../lib/filters';
import type { DecisionMethod, Restaurant } from '../types';

/**
 * Estado compartido entre los modos de decisión: filtros del sorteo, participantes,
 * y la "cena pendiente de confirmar" que abre el formulario de registro.
 */
interface PendingVisit {
  restaurant: Restaurant;
  method: DecisionMethod;
  decidedBy?: string;
}

interface DrawCtx {
  filters: DrawFilters;
  setFilters: (f: DrawFilters | ((prev: DrawFilters) => DrawFilters)) => void;
  participants: string[];
  setParticipants: (p: string[]) => void;
  pendingVisit: PendingVisit | null;
  /** Abre el formulario para registrar la cena (nunca se registra automáticamente). */
  confirmVisit: (v: PendingVisit) => void;
  closeVisit: () => void;
}

const Ctx = createContext<DrawCtx | null>(null);
const FKEY = 'dc:draw-filters';
const PKEY = 'dc:participants';

export function DrawProvider({ children }: { children: ReactNode }) {
  const [filters, setFiltersState] = useState<DrawFilters>(() => ({ ...DEFAULT_DRAW_FILTERS, ...storage.get(FKEY, {}) }));
  const [participants, setParticipantsState] = useState<string[]>(() => storage.get(PKEY, []));
  const [pendingVisit, setPendingVisit] = useState<PendingVisit | null>(null);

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

  const value = useMemo(
    () => ({
      filters,
      setFilters,
      participants,
      setParticipants,
      pendingVisit,
      confirmVisit: setPendingVisit,
      closeVisit: () => setPendingVisit(null),
    }),
    [filters, setFilters, participants, setParticipants, pendingVisit],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDraw() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDraw fuera de DrawProvider');
  return ctx;
}
