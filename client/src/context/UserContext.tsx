import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { storage } from '../lib/storage';

const KEY = 'dc:user';
const RECENT_KEY = 'dc:recent-names';

interface UserCtx {
  /** Nombre elegido en este dispositivo. No es una identidad verificada. */
  name: string | null;
  setName: (name: string) => void;
  clearName: () => void;
  /** Nombres usados recientemente en este dispositivo. */
  recentNames: string[];
}

const Ctx = createContext<UserCtx | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const [name, setNameState] = useState<string | null>(() => storage.get<string | null>(KEY, null));
  const [recentNames, setRecent] = useState<string[]>(() => storage.get<string[]>(RECENT_KEY, []));

  const setName = useCallback((n: string) => {
    const clean = n.trim().slice(0, 40);
    if (!clean) return;
    storage.set(KEY, clean);
    setNameState(clean);
    setRecent((prev) => {
      const next = [clean, ...prev.filter((p) => p.toLowerCase() !== clean.toLowerCase())].slice(0, 12);
      storage.set(RECENT_KEY, next);
      return next;
    });
  }, []);

  const clearName = useCallback(() => {
    storage.remove(KEY);
    setNameState(null);
  }, []);

  const value = useMemo(() => ({ name, setName, clearName, recentNames }), [name, setName, clearName, recentNames]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUser() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useUser fuera de UserProvider');
  return ctx;
}
