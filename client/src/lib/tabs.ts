/** Cuentas compartidas (Supabase: tabs + tab_expenses). */
import { createTableStore, deleteRow, insertRow, updateRow } from './groupData';
import type { Expense, Shares, Tab } from './split';

export const tabsStore = createTableStore<Tab>('tabs', 'select=*&order=created_at.desc&limit=500', (a, b) => b.created_at.localeCompare(a.created_at));
export const expensesStore = createTableStore<Expense>(
  'tab_expenses',
  'select=*&order=spent_at.desc&limit=5000',
  (a, b) => b.spent_at.localeCompare(a.spent_at) || b.created_at.localeCompare(a.created_at),
);

const uniq = (names: string[]) => {
  const seen = new Set<string>();
  return names
    .map((n) => n.trim().slice(0, 40))
    .filter((n) => {
      const k = n.toLowerCase();
      if (!n || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
};

export async function createTab(data: { name: string; emoji: string; members: string[] }, author: string): Promise<Tab> {
  const tab = await insertRow<Tab>('tabs', { name: data.name.trim(), emoji: data.emoji, members: uniq(data.members), created_by: author });
  tabsStore.put(tab);
  return tab;
}

export async function updateTab(id: string, patch: Partial<Pick<Tab, 'name' | 'emoji' | 'members' | 'archived'>>): Promise<Tab> {
  const tab = await updateRow<Tab>('tabs', id, patch.members ? { ...patch, members: uniq(patch.members) } : patch);
  tabsStore.put(tab);
  return tab;
}

export async function deleteTab(id: string): Promise<void> {
  await deleteRow('tabs', id);
  tabsStore.drop((t) => t.id === id);
  expensesStore.drop((e) => e.tab_id === id);
}

export interface ExpenseDraft {
  title: string;
  amount_cents: number;
  payer: string;
  shares: Shares;
  kind: Expense['kind'];
  spent_at?: string;
}

export async function saveExpense(tabId: string, draft: ExpenseDraft, author: string, id?: string): Promise<Expense> {
  // Sin repartos a 0 € (quedan más limpios).
  const shares = Object.fromEntries(Object.entries(draft.shares).filter(([, c]) => c > 0));
  const row = { title: draft.title.trim(), amount_cents: draft.amount_cents, payer: draft.payer, shares, kind: draft.kind, ...(draft.spent_at ? { spent_at: draft.spent_at } : {}) };
  const saved = id ? await updateRow<Expense>('tab_expenses', id, row) : await insertRow<Expense>('tab_expenses', { ...row, tab_id: tabId, created_by: author });
  expensesStore.put(saved);
  return saved;
}

export async function deleteExpense(id: string): Promise<void> {
  await deleteRow('tab_expenses', id);
  expensesStore.drop((e) => e.id === id);
}

export const TAB_EMOJIS = ['🧾', '🍕', '🍻', '🏖️', '🏔️', '🎉', '🚗', '🏠', '🎂', '✈️', '⚽', '🎄'];
