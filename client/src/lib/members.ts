/**
 * Miembros del grupo (Supabase: tabla members). Es la lista única de nombres: al entrar
 * cada uno elige el suyo y en cuentas, juegos, porras y planes se elige de aquí, para que
 * «Cris» y «Cristina» no acaben siendo dos personas distintas.
 */
import { createTableStore, deleteRow, insertRow } from './groupData';

export interface Member {
  id: string;
  name: string;
  created_at: string;
}

const collator = new Intl.Collator('es', { sensitivity: 'base' });
export const membersStore = createTableStore<Member>('members', 'select=*', (a, b) => collator.compare(a.name, b.name));

export const sameName = (a: string, b: string) => collator.compare(a.trim(), b.trim()) === 0;

/** Nombres del grupo (vacío si aún no ha cargado o la tabla no existe). */
export function useMemberNames(): { names: string[]; ready: boolean } {
  const { rows, status } = membersStore.use();
  return { names: rows.map((m) => m.name), ready: status === 'ready' };
}

/** El nombre tal y como está en la lista (ignora mayúsculas y tildes), o null si no está. */
export const findMember = (names: readonly string[], name: string) => names.find((n) => sameName(n, name)) ?? null;

export async function addMember(name: string): Promise<Member> {
  const clean = name.trim().slice(0, 40);
  if (!clean) throw new Error('Escribe un nombre');
  if (membersStore.get().rows.some((m) => sameName(m.name, clean))) throw new Error(`${clean} ya está en el grupo`);
  try {
    const m = await insertRow<Member>('members', { name: clean });
    membersStore.put(m);
    return m;
  } catch (e) {
    if (/Ya existe/.test((e as Error).message)) throw new Error(`${clean} ya está en el grupo`);
    throw e;
  }
}

export async function removeMember(id: string): Promise<void> {
  await deleteRow('members', id);
  membersStore.drop((m) => m.id === id);
}
