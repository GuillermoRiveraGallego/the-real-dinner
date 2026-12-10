import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, Plus } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SyncNotice } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Avatar, EmptyState, inputClass } from '../components/ui/misc';
import { Sheet } from '../components/ui/Sheet';
import { FriendPicker } from '../components/FriendPicker';
import { useEditGate } from '../components/restaurant/EditGate';
import { balances, formatMoney } from '../lib/split';
import { createTab, expensesStore, TAB_EMOJIS, tabsStore } from '../lib/tabs';
import { formatRelative } from '../lib/format';
import { haptic } from '../lib/feedback';

export default function BillsPage() {
  const { name: me } = useUser();
  const tabs = tabsStore.use();
  const { rows: expenses } = expensesStore.use();
  const gate = useEditGate();
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const summary = useMemo(() => {
    const m = new Map<string, { total: number; mine: number | null; count: number }>();
    for (const t of tabs.rows) {
      const ex = expenses.filter((e) => e.tab_id === t.id);
      const total = ex.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount_cents, 0);
      const meIn = t.members.find((x) => x.toLowerCase() === me?.toLowerCase());
      m.set(t.id, { total, mine: meIn ? (balances(t.members, ex).get(meIn) ?? 0) : null, count: ex.length });
    }
    return m;
  }, [tabs.rows, expenses, me]);

  const active = tabs.rows.filter((t) => !t.archived);
  const archived = tabs.rows.filter((t) => t.archived);
  const myNet = active.reduce((s, t) => s + (summary.get(t.id)?.mine ?? 0), 0);

  return (
    <div className="pb-6">
      <PageHeader
        kicker="Quién debe a quién, sin dramas"
        title={
          <>
            Cuen<span className="text-mint">tas</span>
          </>
        }
        right={
          <Button size="sm" variant="light" icon={<Plus className="size-4" />} onClick={() => gate.run(() => setCreating(true))}>
            Nueva
          </Button>
        }
      />
      <SyncNotice status={tabs.status} error={tabs.error} />

      {active.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative mx-4 mt-5 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#16a34a] to-[#064e3b] p-5 shadow-[0_20px_40px_-20px_rgba(34,197,94,0.6)]"
        >
          <span className="pointer-events-none absolute -right-6 -bottom-8 text-[130px] leading-none opacity-20 select-none">💸</span>
          <p className="text-sm font-bold text-white/70">{me}, en total…</p>
          <p className="mt-1 font-display text-[40px] leading-none font-extrabold tracking-tight">
            {myNet === 0 ? 'Estás en paz' : myNet > 0 ? `Te deben ${formatMoney(myNet)}` : `Debes ${formatMoney(-myNet)}`}
          </p>
          <p className="mt-2 text-sm font-medium text-white/75">
            {active.length} {active.length === 1 ? 'cuenta abierta' : 'cuentas abiertas'}
          </p>
        </motion.div>
      )}

      <div className="mt-5 space-y-3 px-4">
        {tabs.status !== 'disabled' && !active.length && (
          <EmptyState
            emoji="🧾"
            title="Ninguna cuenta abierta"
            text="Crea una para la cena de hoy, un viaje o el piso. Apuntáis lo que paga cada uno y la app dice quién debe a quién."
            action={
              <Button icon={<Plus className="size-5" />} onClick={() => gate.run(() => setCreating(true))}>
                Crear cuenta
              </Button>
            }
          />
        )}
        {active.map((t, i) => (
          <TabCard key={t.id} index={i} tab={t} s={summary.get(t.id)!} />
        ))}

        {archived.length > 0 && (
          <>
            <button className="w-full py-3 text-sm font-bold text-mute" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Ocultar archivadas' : `Ver archivadas (${archived.length})`}
            </button>
            {showArchived && archived.map((t, i) => <TabCard key={t.id} index={i} tab={t} s={summary.get(t.id)!} />)}
          </>
        )}
      </div>

      <NewTabSheet open={creating} onClose={() => setCreating(false)} />
      {gate.sheet}
    </div>
  );
}

function TabCard({ tab, s, index }: { tab: import('../lib/split').Tab; s: { total: number; mine: number | null; count: number }; index: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}>
      <Link to={`/cuentas/${tab.id}`} onClick={() => haptic('tap')} className={`flex items-center gap-3.5 rounded-[1.5rem] border border-line bg-coal p-4 active:scale-[0.98] active:bg-smoke ${tab.archived ? 'opacity-60' : ''}`}>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-smoke text-3xl">{tab.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight font-extrabold">{tab.name}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex -space-x-2">
              {tab.members.slice(0, 5).map((m) => (
                <Avatar key={m} name={m} size={22} ring />
              ))}
            </span>
            <span className="truncate text-xs font-semibold text-mute">
              {formatMoney(s.total)} · {formatRelative(tab.created_at)}
            </span>
          </div>
        </div>
        {s.mine !== null && s.mine !== 0 && (
          <span className={`shrink-0 text-right text-sm font-extrabold ${s.mine > 0 ? 'text-mint' : 'text-nope'}`}>
            <span className="block text-[10px] font-bold text-mute uppercase">{s.mine > 0 ? 'te deben' : 'debes'}</span>
            {formatMoney(Math.abs(s.mine))}
          </span>
        )}
        <ChevronRight className="size-5 shrink-0 text-mute" />
      </Link>
    </motion.div>
  );
}

function NewTabSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { name: me } = useUser();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(TAB_EMOJIS[0]);
  const [members, setMembers] = useState<string[]>(me ? [me] : []);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const t = await createTab({ name, emoji, members }, me ?? '');
      onClose();
      setName('');
      setMembers(me ? [me] : []);
      navigate(`/cuentas/${t.id}`);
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
      title="Nueva cuenta"
      footer={
        <Button block size="lg" loading={busy} disabled={!name.trim() || members.length < 1} onClick={create}>
          {members.length < 1 ? 'Añade a alguien' : `Crear con ${members.length} ${members.length === 1 ? 'persona' : 'personas'}`}
        </Button>
      }
    >
      <div className="space-y-5 pt-1 pb-2">
        <div className="flex gap-2">
          <span className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-smoke text-3xl">{emoji}</span>
          <input className={inputClass} autoFocus placeholder="Cena del viernes, Viaje a Jaca…" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
          {TAB_EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} className={`grid size-11 shrink-0 place-items-center rounded-xl text-2xl transition ${emoji === e ? 'bg-white/15 ring-2 ring-mint' : 'bg-smoke'}`}>
              {e}
            </button>
          ))}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-bold tracking-wide text-mute uppercase">¿Quiénes estáis?</p>
          <FriendPicker value={members} onChange={setMembers} />
          <p className="mt-3 text-xs text-mute">Si alguien llega más tarde, lo añades luego: los gastos de antes no le tocarán.</p>
        </div>
      </div>
    </Sheet>
  );
}
