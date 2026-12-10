/**
 * Palabras del grupo para El Impostor, compartidas en Supabase (tabla impostor_words).
 * Las que alguien tenía guardadas solo en su móvil (versión anterior) se pueden subir.
 */
import { createTableStore, deleteRow, insertRow } from './groupData';
import { loadCustomWords, saveCustomWords, type WordEntry } from './impostor';

export interface GroupWord {
  id: string;
  word: string;
  hint: string;
  created_by: string;
  created_at: string;
}

export const wordsStore = createTableStore<GroupWord>('impostor_words', 'select=*', (a, b) => b.created_at.localeCompare(a.created_at));

const norm = (s: string) => s.trim().toLowerCase();

export const toEntries = (rows: GroupWord[]): WordEntry[] => rows.map((r) => ({ word: r.word, hint: r.hint }));

export async function addWord(word: string, hint: string, author: string): Promise<GroupWord> {
  const w = word.trim().slice(0, 40);
  if (wordsStore.get().rows.some((r) => norm(r.word) === norm(w))) throw new Error(`«${w}» ya está en la lista`);
  try {
    const row = await insertRow<GroupWord>('impostor_words', { word: w, hint: hint.trim().slice(0, 40), created_by: author });
    wordsStore.put(row);
    return row;
  } catch (e) {
    if (/Ya existe/.test((e as Error).message)) throw new Error(`«${w}» ya está en la lista`);
    throw e;
  }
}

export async function deleteWord(id: string): Promise<void> {
  await deleteRow('impostor_words', id);
  wordsStore.drop((r) => r.id === id);
}

/** Palabras que quedan solo en este móvil (de antes de compartirlas) y aún no están en el grupo. */
export function pendingLocalWords(shared: GroupWord[]): WordEntry[] {
  const have = new Set(shared.map((r) => norm(r.word)));
  return loadCustomWords().filter((w) => !have.has(norm(w.word)));
}

/** Sube las palabras locales al grupo y las borra del móvil. Devuelve cuántas se han subido. */
export async function uploadLocalWords(author: string): Promise<number> {
  await wordsStore.load();
  const pending = pendingLocalWords(wordsStore.get().rows);
  let n = 0;
  for (const w of pending) {
    try {
      await addWord(w.word, w.hint, author);
      n++;
    } catch (e) {
      if (!/ya está en la lista/.test((e as Error).message)) throw e;
    }
  }
  saveCustomWords([]);
  return n;
}
