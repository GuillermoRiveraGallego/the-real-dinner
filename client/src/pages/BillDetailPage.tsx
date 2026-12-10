import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Archive, ArrowRight, MoreHorizontal, Plus, Share2, Trash2, UserPlus } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Button, IconButton } from '../components/ui/Button';
import { Avatar, EmptyState, inputClass, Skeleton } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import { FriendPicker } from '../components/FriendPicker';
import { useEditGate } from '../components/restaurant/EditGate';
import { ExpenseSheet, Segmented } from '../components/bills/ExpenseSheet';
import { balances, formatMoney, settle, spentBy, type Expense, type Tab, type Transfer } from '../lib/split';
import { deleteTab, expensesStore, TAB_EMOJIS, tabsStore, updateTab } from '../lib/tabs';
import { haptic } from '../lib/feedback';
import { celebrate } from '../lib/celebrate';

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

export default function BillDetailPage() {
  const { id } = useParams();
  const tabs = tabsStore.use();
  const tab = tabs.rows.find((t) => t.id === id);

  if (!tab) {
    return (
      <div>
        <PageHeader back="/cuentas" title="Cuenta" />
        <div className="space-y-3 p-4">
          {tabs.status === 'loading' ? (
            <>
              <Skeleton className="h-40" />
              <Skeleton className="h-20" />
            </>
          ) : (
            <EmptyState emoji="🫥" title="Esta cuenta ya no existe" />
          )}
        </div>
      </div>
    );
  }
  return <TabView tab={tab} />;
}

function TabView({ tab }: { tab: Tab }) {
  const { name: me } = useUser();
  const toast = useToast();
  const gate = useEditGate();
  const { rows } = expensesStore.use();
  const expenses = useMemo(() => rows.filter((e) => e.tab_id === tab.id), [rows, tab.id]);
  const [view, setView] = useState<'gastos' | 'saldos'>('gastos');
  const [editing, setEditing] = useState<Expense | null>(null);
  const [sheet, setSheet] = useState<'expense' | 'members' | 'settings' | null>(null);
  const [transfer, setTransfer] = useState<Transfer | null>(null);

  const bal = useMemo(() => balances(tab.members, expenses), [tab.members, expenses]);
  const spent = useMemo(() => spentBy(expenses), [expenses]);
  const transfers = useMemo(() => settle(bal), [bal]);
  const total = expenses.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount_cents, 0);
  const meIn = tab.members.find((m) => m.toLowerCase() === me?.toLowerCase());
  const mine = meIn ? (bal.get(meIn) ?? 0) : null;

  const openExpense = (e: Expense | null) =>
    gate.run(() => {
      setEditing(e);
      setTransfer(null);
      setSheet('expense');
    });

  const share = () => {
    const lines = [
      `${tab.emoji} *${tab.name}*`,
      `Total: ${formatMoney(total)}`,
      '',
      transfers.length ? '*Para quedar en paz:*' : '✅ ¡Todos en paz!',
      ...transfers.map((t) => `• ${t.from} → ${t.to}: *${formatMoney(t.cents)}*`),
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
  };

  // Agrupa por día.
  const groups = useMemo(() => {
    const m = new Map<string, Expense[]>();
    for (const e of expenses) {
      const k = new Date(e.spent_at).toDateString();
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [expenses]);

  const maxAbs = Math.max(1, ...[...bal.values()].map(Math.abs));

  return (
    <div className="pb-28">
      <PageHeader
        back="/cuentas"
        kicker={`${tab.emoji} ${tab.members.length} personas${tab.archived ? ' · archivada' : ''}`}
        title={tab.name}
        right={
          <>
            <IconButton label="Compartir por WhatsApp" onClick={share}>
              <Share2 className="size-5" />
            </IconButton>
            <IconButton label="Ajustes" onClick={() => gate.run(() => setSheet('settings'))}>
              <MoreHorizontal className="size-5" />
            </IconButton>
          </>
        }
      />

      {/* Resumen */}
      <div className="mx-4 mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[1.5rem] bg-gradient-to-br from-[#16a34a] to-[#064e3b] p-4">
          <p className="text-xs font-bold text-white/70 uppercase">Total gastado</p>
          <p className="mt-1 font-display text-3xl leading-none font-extrabold tracking-tight">{formatMoney(total)}</p>
          {meIn && <p className="mt-2 text-xs font-semibold text-white/75">Lo tuyo: {formatMoney(spent.get(meIn) ?? 0)}</p>}
        </div>
        <div className={`rounded-[1.5rem] border p-4 ${mine === null || mine === 0 ? 'border-line bg-coal' : mine > 0 ? 'border-mint/30 bg-mint/10' : 'border-nope/30 bg-nope/10'}`}>
          <p className="text-xs font-bold text-mute uppercase">Tu saldo</p>
          <p className={`mt-1 font-display text-3xl leading-none font-extrabold tracking-tight ${mine && mine > 0 ? 'text-mint' : mine && mine < 0 ? 'text-nope' : ''}`}>
            {mine === null ? '—' : mine === 0 ? 'En paz' : formatMoney(Math.abs(mine))}
          </p>
          <p className="mt-2 text-xs font-semibold text-mute">{mine === null ? 'No estás en esta cuenta' : mine > 0 ? 'te deben' : mine < 0 ? 'debes' : '👌'}</p>
        </div>
      </div>

      {/* Gente */}
      <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {tab.members.map((m) => {
          const b = bal.get(m) ?? 0;
          return (
            <div key={m} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
              <Avatar name={m} size={44} />
              <span className="w-full truncate text-xs font-semibold">{m}</span>
              <span className={`text-[11px] font-bold tabular-nums ${b > 0 ? 'text-mint' : b < 0 ? 'text-nope' : 'text-mute'}`}>{b === 0 ? '0 €' : `${b > 0 ? '+' : '−'}${formatMoney(Math.abs(b))}`}</span>
            </div>
          );
        })}
        <button onClick={() => gate.run(() => setSheet('members'))} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
          <span className="grid size-11 place-items-center rounded-full border-2 border-dashed border-white/25 text-mute">
            <UserPlus className="size-5" />
          </span>
          <span className="text-xs font-semibold text-mute">Añadir</span>
        </button>
      </div>

      <div className="mx-4 mt-5">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'gastos', label: `Gastos (${expenses.length})` },
            { value: 'saldos', label: 'Saldos' },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        {view === 'gastos' ? (
          <motion.div key="g" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} className="mt-4 space-y-5 px-4">
            {!expenses.length && (
              <EmptyState
                emoji="🧾"
                title="Aún no hay gastos"
                text="Apunta lo que ha pagado cada uno. Si a mitad de la noche se suma alguien, añádelo arriba y entrará solo en los gastos nuevos."
              />
            )}
            {groups.map(([day, list]) => (
              <section key={day}>
                <h3 className="mb-2 text-xs font-bold tracking-wide text-mute uppercase">{dayFmt.format(new Date(list[0].spent_at))}</h3>
                <ul className="overflow-hidden rounded-[1.5rem] border border-line bg-coal">
                  {list.map((e) => (
                    <ExpenseRow key={e.id} e={e} me={meIn} total={tab.members.length} onClick={() => openExpense(e)} />
                  ))}
                </ul>
              </section>
            ))}
          </motion.div>
        ) : (
          <motion.div key="s" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="mt-4 space-y-5 px-4">
            <div className="space-y-2.5 rounded-[1.5rem] border border-line bg-coal p-4">
              {tab.members.map((m) => {
                const b = bal.get(m) ?? 0;
                const w = (Math.abs(b) / maxAbs) * 50;
                return (
                  <div key={m} className="flex items-center gap-2">
                    <span className="w-20 truncate text-sm font-semibold">{m}</span>
                    <div className="relative h-8 flex-1 rounded-lg bg-white/[0.03]">
                      <span className="absolute inset-y-0 left-1/2 w-px bg-white/15" />
                      <motion.span
                        initial={{ width: 0 }}
                        animate={{ width: `${w}%` }}
                        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                        className={`absolute inset-y-1 rounded-md ${b >= 0 ? 'left-1/2 bg-mint' : 'right-1/2 bg-nope'}`}
                      />
                    </div>
                    <span className={`w-[4.5rem] text-right text-sm font-bold tabular-nums ${b > 0 ? 'text-mint' : b < 0 ? 'text-nope' : 'text-mute'}`}>{formatMoney(b)}</span>
                  </div>
                );
              })}
            </div>

            <div>
              <h3 className="mb-2 font-display text-xl font-extrabold tracking-tight">Para quedar en paz</h3>
              {transfers.length === 0 ? (
                <div className="rounded-[1.5rem] border border-mint/30 bg-mint/10 p-5 text-center">
                  <p className="text-4xl">🤝</p>
                  <p className="mt-1 font-display text-lg font-extrabold text-mint">Todos en paz</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {transfers.map((t) => (
                    <li key={`${t.from}-${t.to}`} className="flex items-center gap-2 rounded-[1.25rem] border border-line bg-coal p-3">
                      <Avatar name={t.from} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                          {t.from} <ArrowRight className="size-3.5 shrink-0 text-mute" /> {t.to}
                        </p>
                        <p className="font-display text-lg leading-tight font-extrabold">{formatMoney(t.cents)}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          gate.run(() => {
                            setEditing(null);
                            setTransfer(t);
                            setSheet('expense');
                          })
                        }
                      >
                        Pagado
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-mute">Al marcar «Pagado» se apunta el pago y los saldos se recalculan.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Botón flotante */}
      {!tab.archived && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] z-40 mx-auto flex max-w-lg justify-end px-4">
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              haptic('heavy');
              openExpense(null);
            }}
            className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-mint pr-6 pl-5 font-bold text-ink shadow-[0_14px_30px_-8px_rgba(34,197,94,0.8)]"
          >
            <Plus className="size-6" strokeWidth={2.6} /> Gasto
          </motion.button>
        </div>
      )}

      <ExpenseSheet open={sheet === 'expense'} onClose={() => setSheet(null)} tab={tab} expense={editing} transferPreset={transfer} />
      <MembersSheet
        open={sheet === 'members'}
        onClose={() => setSheet(null)}
        tab={tab}
        onAdded={(names) => toast.success(`${names.join(', ')} ${names.length > 1 ? 'se han sumado' : 'se ha sumado'}: solo entra${names.length > 1 ? 'n' : ''} en los gastos nuevos`)}
      />
      <SettingsSheet open={sheet === 'settings'} onClose={() => setSheet(null)} tab={tab} settled={transfers.length === 0} />
      {gate.sheet}
    </div>
  );
}

function ExpenseRow({ e, me, total, onClick }: { e: Expense; me?: string; total: number; onClick: () => void }) {
  const n = Object.keys(e.shares).length;
  const myShare = me ? e.shares[me] : undefined;
  if (e.kind === 'transfer') {
    const to = Object.keys(e.shares)[0];
    return (
      <li className="border-b border-line last:border-0">
        <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-smoke">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/15 text-xl">💸</span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate font-semibold">
              {e.payer} <ArrowRight className="size-3.5 text-mint" /> {to}
            </p>
            <p className="text-xs text-mute">Pago · {timeFmt.format(new Date(e.spent_at))}</p>
          </div>
          <span className="font-bold text-mint tabular-nums">{formatMoney(e.amount_cents)}</span>
        </button>
      </li>
    );
  }
  const lead = e.title.match(/^(\p{Extended_Pictographic}️?)\s*/u);
  const icon = lead ? lead[1] : '🧾';
  const label = lead ? e.title.slice(lead[0].length) : e.title;
  return (
    <li className="border-b border-line last:border-0">
      <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-smoke">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-smoke text-xl">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{label || e.title}</p>
          <p className="truncate text-xs text-mute">
            Pagó <span className="font-semibold text-soft">{e.payer}</span> · {n === total ? 'entre todos' : `entre ${n}`} · {timeFmt.format(new Date(e.spent_at))}
          </p>
        </div>
        <div className="text-right">
          <p className="font-bold tabular-nums">{formatMoney(e.amount_cents)}</p>
          {myShare !== undefined && <p className="text-[11px] font-semibold text-mute tabular-nums">tú {formatMoney(myShare)}</p>}
        </div>
      </button>
    </li>
  );
}

function MembersSheet({ open, onClose, tab, onAdded }: { open: boolean; onClose: () => void; tab: Tab; onAdded: (names: string[]) => void }) {
  const toast = useToast();
  const [value, setValue] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const fresh = value.filter((v) => !tab.members.some((m) => m.toLowerCase() === v.toLowerCase()));

  const save = async () => {
    setBusy(true);
    try {
      await updateTab(tab.id, { members: [...tab.members, ...fresh] });
      onAdded(fresh);
      setValue([]);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={busy}
      title="¿Se suma alguien?"
      footer={
        <Button block size="lg" loading={busy} disabled={!fresh.length} onClick={save} icon={<UserPlus className="size-5" />}>
          {fresh.length ? `Añadir a ${fresh.join(', ')}` : 'Elige a quién'}
        </Button>
      }
    >
      <div className="space-y-4 pt-1 pb-2">
        <div className="rounded-2xl bg-mint/10 p-3.5 text-sm text-soft ring-1 ring-mint/20">
          💡 Los gastos que ya estén apuntados <b className="text-white">no le tocan</b>. Los nuevos se repartirán también con él o ella (puedes desmarcarlo en cada gasto).
        </div>
        <FriendPicker value={value} onChange={(v) => setValue(v.filter((x) => !tab.members.some((m) => m.toLowerCase() === x.toLowerCase())))} />
      </div>
    </Sheet>
  );
}

function SettingsSheet({ open, onClose, tab, settled }: { open: boolean; onClose: () => void; tab: Tab; settled: boolean }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(tab.name);
  const [emoji, setEmoji] = useState(tab.emoji);
  const [busy, setBusy] = useState('');

  const run = async (what: string, fn: () => Promise<unknown>, done?: () => void) => {
    setBusy(what);
    try {
      await fn();
      done?.();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const ex = useExpensesFor(tab.id);
  const removable = tab.members.filter((m) => !ex.some((e) => e.payer === m || m in e.shares));

  return (
    <Sheet open={open} onClose={onClose} persistent={!!busy} title="Ajustes de la cuenta">
      <div className="space-y-5 pt-1 pb-4">
        <div className="flex gap-2">
          <span className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-smoke text-3xl">{emoji}</span>
          <input className={inputClass} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
          {TAB_EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} className={`grid size-11 shrink-0 place-items-center rounded-xl text-2xl ${emoji === e ? 'bg-white/15 ring-2 ring-mint' : 'bg-smoke'}`}>
              {e}
            </button>
          ))}
        </div>
        <Button block loading={busy === 'save'} disabled={!name.trim() || (name === tab.name && emoji === tab.emoji)} onClick={() => run('save', () => updateTab(tab.id, { name: name.trim(), emoji }), () => toast.success('Guardado'))}>
          Guardar nombre
        </Button>

        {removable.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-bold tracking-wide text-mute uppercase">Quitar (solo quien no tiene gastos)</p>
            <div className="flex flex-wrap gap-2">
              {removable.map((m) => (
                <button key={m} onClick={() => run('rm', () => updateTab(tab.id, { members: tab.members.filter((x) => x !== m) }))} className="flex items-center gap-2 rounded-full border border-line bg-smoke py-1 pr-3 pl-1 text-sm font-semibold active:scale-95">
                  <Avatar name={m} size={24} /> {m} <span className="text-nope">✕</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-2 border-t border-line pt-4">
          <Button
            variant="secondary"
            icon={<Archive className="size-5" />}
            loading={busy === 'arch'}
            onClick={() =>
              run('arch', () => updateTab(tab.id, { archived: !tab.archived }), () => {
                if (!tab.archived && settled) celebrate();
                onClose();
              })
            }
          >
            {tab.archived ? 'Reabrir cuenta' : settled ? 'Cerrar cuenta (todos en paz 🎉)' : 'Archivar cuenta'}
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 className="size-5" />}
            loading={busy === 'del'}
            onClick={() => {
              if (confirm(`¿Borrar «${tab.name}» y todos sus gastos? No se puede deshacer desde la app.`))
                void run('del', () => deleteTab(tab.id), () => {
                  onClose();
                  navigate('/cuentas', { replace: true });
                });
            }}
          >
            Borrar cuenta
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function useExpensesFor(tabId: string) {
  return expensesStore.use().rows.filter((e) => e.tab_id === tabId);
}
