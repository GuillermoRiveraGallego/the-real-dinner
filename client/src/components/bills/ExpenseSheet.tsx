import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Minus, Plus, Trash2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Avatar, inputClass } from '../ui/misc';
import { useToast } from '../../context/ToastContext';
import { useUser } from '../../context/UserContext';
import { haptic } from '../../lib/feedback';
import { centsToInput, formatMoney, parseMoney, splitEqual, splitWeighted, sumShares, type Expense, type Shares, type Tab } from '../../lib/split';
import { deleteExpense, saveExpense } from '../../lib/tabs';

type Mode = 'equal' | 'weights' | 'exact';

const QUICK = [
  { emoji: '🍕', text: 'Cena' },
  { emoji: '🍻', text: 'Copas' },
  { emoji: '🚕', text: 'Taxi' },
  { emoji: '🛒', text: 'Compra' },
  { emoji: '⛽', text: 'Gasolina' },
  { emoji: '🎟️', text: 'Entradas' },
];

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex rounded-2xl bg-smoke p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => {
            haptic('tick');
            onChange(o.value);
          }}
          className={`relative flex-1 rounded-xl py-2 text-sm font-bold transition-colors ${value === o.value ? 'text-ink' : 'text-mute'}`}
        >
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 rounded-xl bg-white" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export { Segmented };

/** Detecta cómo se repartió un gasto guardado para poder editarlo cómodamente. */
function inferMode(e: Expense, members: string[]): Mode {
  const names = members.filter((m) => m in e.shares);
  const eq = splitEqual(e.amount_cents, names);
  return names.every((n) => eq[n] === e.shares[n]) && names.length === Object.keys(e.shares).length ? 'equal' : 'exact';
}

export function ExpenseSheet({
  open,
  onClose,
  tab,
  expense,
  transferPreset,
}: {
  open: boolean;
  onClose: () => void;
  tab: Tab;
  expense?: Expense | null;
  /** Para abrir directamente un «pago entre amigos» (al liquidar). */
  transferPreset?: { from: string; to: string; cents: number } | null;
}) {
  const { name: me } = useUser();
  const toast = useToast();
  const members = tab.members;

  const [kind, setKind] = useState<Expense['kind']>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [payer, setPayer] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>('equal');
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [exact, setExact] = useState<Record<string, string>>({});
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);

  // Rellena el formulario al abrir.
  useEffect(() => {
    if (!open) return;
    const defaultPayer = members.find((m) => m.toLowerCase() === me?.toLowerCase()) ?? members[0] ?? '';
    if (expense) {
      setKind(expense.kind);
      setTitle(expense.title);
      setAmount(centsToInput(expense.amount_cents));
      setPayer(expense.payer);
      const names = members.filter((m) => m in expense.shares);
      setSelected(names);
      setTo(names[0] ?? '');
      const m = inferMode(expense, members);
      setMode(m);
      setWeights(Object.fromEntries(names.map((n) => [n, 1])));
      setExact(Object.fromEntries(names.map((n) => [n, centsToInput(expense.shares[n])])));
    } else if (transferPreset) {
      setKind('transfer');
      setTitle('Pago');
      setAmount(centsToInput(transferPreset.cents));
      setPayer(transferPreset.from);
      setTo(transferPreset.to);
      setSelected([]);
    } else {
      setKind('expense');
      setTitle('');
      setAmount('');
      setPayer(defaultPayer);
      // Por defecto, entre todos los que están AHORA en la cuenta.
      setSelected([...members]);
      setMode('equal');
      setWeights(Object.fromEntries(members.map((n) => [n, 1])));
      setExact({});
      setTo(members.find((m) => m !== defaultPayer) ?? '');
    }
    setBusy(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense?.id, transferPreset]);

  const cents = parseMoney(amount);
  const orderedSel = members.filter((m) => selected.includes(m));

  const shares: Shares | null = useMemo(() => {
    if (kind === 'transfer') return cents && to ? { [to]: cents } : null;
    if (!cents || !orderedSel.length) return null;
    if (mode === 'equal') return splitEqual(cents, orderedSel);
    if (mode === 'weights') return splitWeighted(cents, Object.fromEntries(orderedSel.map((n) => [n, weights[n] ?? 1])));
    const out: Shares = {};
    for (const n of orderedSel) out[n] = parseMoney(exact[n] ?? '') ?? 0;
    return out;
  }, [kind, cents, to, orderedSel.join('|'), mode, JSON.stringify(weights), JSON.stringify(exact)]); // eslint-disable-line react-hooks/exhaustive-deps

  const exactLeft = mode === 'exact' && cents && shares ? cents - sumShares(shares) : 0;

  let problem = '';
  if (kind === 'expense' && !title.trim()) problem = 'Ponle un concepto';
  else if (!cents) problem = 'Pon un importe';
  else if (!payer) problem = kind === 'transfer' ? '¿Quién paga?' : '¿Quién ha pagado?';
  else if (kind === 'transfer' && (!to || to === payer)) problem = '¿A quién le paga?';
  else if (kind === 'expense' && !orderedSel.length) problem = 'Elige entre quién se reparte';
  else if (mode === 'exact' && kind === 'expense' && exactLeft !== 0) problem = exactLeft > 0 ? `Faltan ${formatMoney(exactLeft)} por repartir` : `Te pasas ${formatMoney(-exactLeft)}`;

  const save = async () => {
    if (problem || !shares || !cents) return;
    setBusy('save');
    try {
      await saveExpense(tab.id, { title: kind === 'transfer' ? `${payer} → ${to}` : title, amount_cents: cents, payer, shares, kind }, me ?? '', expense?.id);
      toast.success(expense ? 'Gasto actualizado' : kind === 'transfer' ? 'Pago apuntado 🤝' : 'Gasto añadido');
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!expense || !confirm(`¿Borrar «${expense.title}»?`)) return;
    setBusy('delete');
    try {
      await deleteExpense(expense.id);
      toast.success('Gasto borrado');
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  };

  const toggle = (n: string) => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]));
  const label = 'mb-2 text-[13px] font-bold tracking-wide text-mute uppercase';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={!!busy}
      title={expense ? 'Editar' : kind === 'transfer' ? 'Pago entre amigos' : 'Nuevo gasto'}
      footer={
        <div className="flex gap-2">
          {expense && <Button variant="danger" size="lg" aria-label="Borrar" icon={<Trash2 className="size-5" />} loading={busy === 'delete'} onClick={remove} />}
          <Button block size="lg" loading={busy === 'save'} disabled={!!problem} onClick={save} icon={<Check className="size-5" />}>
            {problem || 'Guardar'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1 pb-2">
        {!expense && !transferPreset && (
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'expense', label: '🧾 Gasto' },
              { value: 'transfer', label: '💸 Pago a alguien' },
            ]}
          />
        )}

        {/* Importe grande */}
        <div className="rounded-3xl bg-gradient-to-br from-mint/20 to-transparent p-4 ring-1 ring-mint/20">
          <label className="text-[13px] font-bold text-mint/80 uppercase" htmlFor="amount">
            Importe
          </label>
          <div className="mt-1 flex items-baseline gap-2">
            <input
              id="amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-transparent font-display text-5xl font-extrabold tracking-tight text-white outline-none placeholder:text-white/20"
            />
            <span className="font-display text-3xl font-extrabold text-mint">€</span>
          </div>
        </div>

        {kind === 'expense' && (
          <div>
            <input className={inputClass} placeholder="¿Qué es? (cena, copas, taxi…)" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
              {QUICK.map((q) => (
                <button key={q.text} type="button" onClick={() => setTitle(`${q.emoji} ${q.text}`)} className="shrink-0 rounded-full border border-line bg-smoke px-3 py-1.5 text-sm font-semibold text-soft active:scale-95">
                  {q.emoji} {q.text}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className={label}>{kind === 'transfer' ? 'Paga' : 'Ha pagado'}</p>
          <PeoplePicker people={members} value={payer} onChange={setPayer} />
        </div>

        {kind === 'transfer' ? (
          <div>
            <p className={label}>A</p>
            <PeoplePicker people={members.filter((m) => m !== payer)} value={to} onChange={setTo} />
            {payer && to && cents ? (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-smoke p-3 text-sm font-semibold text-soft">
                {payer} <ArrowRight className="size-4 text-mint" /> {to}: <span className="text-white">{formatMoney(cents)}</span>
              </p>
            ) : null}
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-end justify-between">
              <p className="text-[13px] font-bold tracking-wide text-mute uppercase">Para quién</p>
              <button type="button" className="text-sm font-bold text-flame" onClick={() => setSelected(selected.length === members.length ? [] : [...members])}>
                {selected.length === members.length ? 'Ninguno' : 'Todos'}
              </button>
            </div>
            <Segmented
              value={mode}
              onChange={(m) => {
                if (m === 'exact' && shares) setExact(Object.fromEntries(Object.entries(shares).map(([n, c]) => [n, centsToInput(c)])));
                setMode(m);
              }}
              options={[
                { value: 'equal', label: 'A partes iguales' },
                { value: 'weights', label: 'Por partes' },
                { value: 'exact', label: 'Importes' },
              ]}
            />
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-smoke/60">
              {members.map((n) => {
                const on = selected.includes(n);
                return (
                  <li key={n} className="flex items-center gap-3 px-3 py-2.5">
                    <button type="button" onClick={() => { haptic('tick'); toggle(n); }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className={`grid size-6 shrink-0 place-items-center rounded-lg border-2 transition ${on ? 'border-mint bg-mint text-ink' : 'border-white/20'}`}>{on && <Check className="size-4" strokeWidth={3} />}</span>
                      <Avatar name={n} size={30} />
                      <span className={`truncate font-semibold ${on ? '' : 'text-mute'}`}>{n}</span>
                    </button>
                    {on && mode === 'weights' && (
                      <span className="flex items-center gap-1">
                        <button type="button" aria-label="Menos" className="grid size-8 place-items-center rounded-full bg-ash active:scale-90" onClick={() => setWeights((w) => ({ ...w, [n]: Math.max(1, (w[n] ?? 1) - 1) }))}>
                          <Minus className="size-4" />
                        </button>
                        <span className="w-5 text-center font-display font-extrabold">{weights[n] ?? 1}</span>
                        <button type="button" aria-label="Más" className="grid size-8 place-items-center rounded-full bg-ash active:scale-90" onClick={() => setWeights((w) => ({ ...w, [n]: Math.min(20, (w[n] ?? 1) + 1) }))}>
                          <Plus className="size-4" />
                        </button>
                      </span>
                    )}
                    {on && mode === 'exact' ? (
                      <input
                        inputMode="decimal"
                        className="w-24 rounded-xl border border-line bg-ash px-2 py-1.5 text-right font-semibold outline-none focus:border-mint"
                        placeholder="0,00"
                        value={exact[n] ?? ''}
                        onChange={(e) => setExact((x) => ({ ...x, [n]: e.target.value }))}
                      />
                    ) : (
                      <span className={`w-20 text-right text-sm font-bold tabular-nums ${on ? 'text-white' : 'text-mute/50'}`}>{on && shares ? formatMoney(shares[n] ?? 0) : '—'}</span>
                    )}
                  </li>
                );
              })}
            </ul>
            {mode === 'exact' && cents ? (
              <p className={`mt-2 text-right text-sm font-bold ${exactLeft === 0 ? 'text-mint' : 'text-sun'}`}>
                {exactLeft === 0 ? '✓ Cuadra' : exactLeft > 0 ? `Quedan ${formatMoney(exactLeft)}` : `Sobran ${formatMoney(-exactLeft)}`}
              </p>
            ) : null}
            {!expense && members.length > selected.length && selected.length > 0 && (
              <p className="mt-2 text-xs text-mute">Solo pagan los marcados. Ideal si alguien no estaba o se ha sumado más tarde.</p>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function PeoplePicker({ people, value, onChange }: { people: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {people.map((n) => (
        <motion.button
          key={n}
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => {
            haptic('tick');
            onChange(n);
          }}
          className={`flex items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm font-semibold transition-colors ${value === n ? 'border-white bg-white text-ink' : 'border-line bg-smoke text-soft'}`}
        >
          <Avatar name={n} size={26} />
          {n}
        </motion.button>
      ))}
    </div>
  );
}
