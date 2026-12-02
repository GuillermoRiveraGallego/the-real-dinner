import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { storage } from '../lib/storage';

const KEY = 'dc:user';
const RECENT_KEY = 'dc:recent-names';
const MAX_NAMES = 20;

interface UserCtx {
  /** Nombre elegido en este dispositivo. */
  name: string | null;
  setName: (name: string) => void;
  /** Nombres usados en este dispositivo (tú y tus amigos), el más reciente primero. */
  knownNames: string[];
  /** Guarda nombres para sugerirlos la próxima vez. */
  rememberNames: (names: string[]) => void;
  forgetName: (name: string) => void;
}

const Ctx = createContext<UserCtx | null>(null);

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function UserProvider({ children }: { children: ReactNode }) {
  const [name, setNameState] = useState<string | null>(() => storage.get<string | null>(KEY, null));
  const [knownNames, setKnown] = useState<string[]>(() => storage.get<string[]>(RECENT_KEY, []));

  const rememberNames = useCallback((names: string[]) => {
    const clean = names.map((n) => n.trim().slice(0, 40)).filter(Boolean);
    if (!clean.length) return;
    setKnown((prev) => {
      const next = [...clean, ...prev.filter((p) => !clean.some((c) => same(c, p)))].slice(0, MAX_NAMES);
      storage.set(RECENT_KEY, next);
      return next;
    });
  }, []);

  const forgetName = useCallback((n: string) => {
    setKnown((prev) => {
      const next = prev.filter((p) => !same(p, n));
      storage.set(RECENT_KEY, next);
      return next;
    });
  }, []);

  const setName = useCallback(
    (n: string) => {
      const clean = n.trim().slice(0, 40);
      if (!clean) return;
      storage.set(KEY, clean);
      setNameState(clean);
      rememberNames([clean]);
    },
    [rememberNames],
  );

  const value = useMemo(() => ({ name, setName, knownNames, rememberNames, forgetName }), [name, setName, knownNames, rememberNames, forgetName]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUser() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useUser fuera de UserProvider');
  return ctx;
}
