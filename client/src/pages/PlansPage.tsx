import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { List, Map as MapIcon, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Avatar, Chip, EmptyState } from '../components/ui/misc';
import { SyncNotice } from '../components/layout/PageHeader';
import { PlansMap } from '../components/plans/PlanMap';
import { PlanDetailSheet, PlanFormSheet } from '../components/plans/PlanSheets';
import { useEditGate } from '../components/restaurant/EditGate';
import { useUser } from '../context/UserContext';
import { useToast } from '../context/ToastContext';
import { countdown, createPlan, daysUntil, deletePlan, formatPlanDate, markDone, plansStore, savePlan, sortPlans, toggleJoin, type Plan } from '../lib/plans';
import { GROUP_ENABLED } from '../lib/groupData';
import { storage } from '../lib/storage';
import { haptic } from '../lib/feedback';
import { celebrate } from '../lib/celebrate';

type View = 'list' | 'map';
type Tab = 'todo' | 'done';

export default function PlansPage() {
  const { rows, status, error } = plansStore.use();
  const { name } = useUser();
  const me = name ?? '';
  const toast = useToast();
  const gate = useEditGate();
  const [view, setViewState] = useState<View>(() => storage.get<View>('dc:plans-view', 'list'));
  const [tab, setTab] = useState<Tab>('todo');
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [form, setForm] = useState<{ open: boolean; plan: Plan | null }>({ open: false, plan: null });

  const setView = (v: View) => {
    haptic('tick');
    storage.set('dc:plans-view', v);
    setViewState(v);
  };

  const list = useMemo(() => sortPlans(rows.filter((p) => (tab === 'done' ? p.done : !p.done))), [rows, tab]);
  const todoCount = rows.filter((p) => !p.done).length;
  const doneCount = rows.length - todoCount;
  const withoutPin = list.filter((p) => p.lat == null).length;
  const detailPlan = rows.find((p) => p.id === detail) ?? null;
  const selectedPlan = list.find((p) => p.id === selected) ?? null;

  const act = (fn: () => Promise<unknown>, ok?: string) =>
    gate.run(async () => {
      try {
        await fn();
        if (ok) toast.success(ok);
      } catch (e) {
        toast.error((e as Error).message);
      }
    });

  const join = (p: Plan) => act(async () => {
    const was = p.people.includes(me);
    await toggleJoin(p, me);
    haptic(was ? 'tap' : 'success');
  });

  const done = (p: Plan, d: boolean) =>
    act(async () => {
      await markDone(p, d);
      if (d) {
        celebrate();
        haptic('success');
      }
    }, d ? '¡Plan hecho! ✅' : undefined);

  const remove = (p: Plan) => {
    if (!confirm(`¿Borrar «${p.title}» para todo el grupo?`)) return;
    act(async () => {
      await deletePlan(p.id);
      setDetail(null);
      setSelected(null);
    }, 'Plan borrado');
  };

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-mute">Lo que tenemos pendiente</p>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight">
            Planes <span className="text-flame">por hacer</span>
          </h1>
        </div>
        {GROUP_ENABLED && (
          <Button icon={<Plus className="size-5" />} onClick={() => gate.run(() => setForm({ open: true, plan: null }))}>
            Plan
          </Button>
        )}
      </header>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <Chip size="sm" active={tab === 'todo'} onClick={() => setTab('todo')}>
            Por hacer{todoCount ? ` · ${todoCount}` : ''}
          </Chip>
          <Chip size="sm" active={tab === 'done'} onClick={() => setTab('done')}>
            Hechos{doneCount ? ` · ${doneCount}` : ''}
          </Chip>
        </div>
        <div className="flex rounded-full bg-smoke p-1" role="tablist" aria-label="Vista">
          {(
            [
              ['list', List, 'Lista'],
              ['map', MapIcon, 'Mapa'],
            ] as const
          ).map(([v, Icon, label]) => (
            <button key={v} role="tab" aria-selected={view === v} aria-label={label} onClick={() => setView(v)} className={`flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold transition-colors ${view === v ? 'bg-white text-ink' : 'text-mute'}`}>
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <SyncNotice status={status} error={error} />

      <AnimatePresence mode="wait">
        {view === 'map' ? (
          <motion.div key="map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative -mx-4 mt-3">
            <PlansMap plans={list} selectedId={selected} onSelect={(p) => setSelected(p?.id ?? null)} className="h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-15.5rem)] min-h-[320px]" />
            {withoutPin > 0 && (
              <button onClick={() => setView('list')} className="absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink/85 px-3 py-1.5 text-xs font-bold text-soft backdrop-blur">
                {withoutPin} sin ubicación · ver lista
              </button>
            )}
            <AnimatePresence>
              {selectedPlan && (
                <motion.div key={selectedPlan.id} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="absolute inset-x-4 bottom-4 z-10">
                  <PlanCard plan={selectedPlan} me={me} onOpen={() => setDetail(selectedPlan.id)} onJoin={() => join(selectedPlan)} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 space-y-2.5">
            {list.map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                <PlanCard plan={p} me={me} onOpen={() => setDetail(p.id)} onJoin={() => join(p)} />
              </motion.div>
            ))}
            {status !== 'loading' && !list.length && (
              <EmptyState
                emoji={tab === 'done' ? '📸' : '🗺️'}
                title={tab === 'done' ? 'Aún no habéis hecho ninguno' : 'No hay planes pendientes'}
                text={tab === 'done' ? 'Cuando hagáis un plan, márcalo como hecho y aparecerá aquí.' : 'Apunta ese sitio al que siempre decís que vais a ir.'}
                action={
                  tab === 'todo' &&
                  GROUP_ENABLED && (
                    <Button icon={<Plus className="size-5" />} onClick={() => gate.run(() => setForm({ open: true, plan: null }))}>
                      Añadir el primero
                    </Button>
                  )
                }
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <PlanDetailSheet
        plan={detailPlan}
        me={me}
        onClose={() => setDetail(null)}
        onJoin={join}
        onDone={done}
        onEdit={(p) => gate.run(() => setForm({ open: true, plan: p }))}
        onDelete={remove}
      />
      <PlanFormSheet
        open={form.open}
        initial={form.plan}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSave={async (d) => {
          if (form.plan) {
            await savePlan(form.plan.id, d);
            toast.success('Plan actualizado');
          } else {
            const p = await createPlan(d, me);
            setTab('todo');
            setSelected(p.id);
            toast.success('Plan añadido 🗺️');
          }
        }}
      />
      {gate.sheet}
    </div>
  );
}

function PlanCard({ plan: p, me, onOpen, onJoin }: { plan: Plan; me: string; onOpen: () => void; onJoin: () => void }) {
  const joined = p.people.includes(me);
  const soon = p.plan_date && !p.done ? daysUntil(p.plan_date) : null;
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-line bg-smoke/90 p-3 backdrop-blur">
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-3xl ${p.done ? 'bg-mint/15' : 'bg-ash'}`}>{p.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[17px] leading-tight font-extrabold">{p.title}</span>
          <span className="block truncate text-xs text-mute">{p.place ? `📍 ${p.place.split(', ').slice(0, 2).join(', ')}` : 'Sin ubicación'}</span>
          <span className="mt-1 flex items-center gap-2">
            {p.done ? (
              <span className="rounded-full bg-mint/15 px-2 py-0.5 text-[11px] font-bold text-mint">✅ {p.done_at ? formatPlanDate(p.done_at) : 'Hecho'}</span>
            ) : p.plan_date ? (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${soon != null && soon < 0 ? 'bg-white/10 text-mute' : soon != null && soon <= 7 ? 'bg-flame/20 text-flame' : 'bg-sun/15 text-sun'}`}>
                {formatPlanDate(p.plan_date)} · {soon != null && soon < 0 ? '¿Lo hicisteis?' : countdown(p.plan_date)}
              </span>
            ) : null}
            {p.people.length > 0 && (
              <span className="flex items-center -space-x-1.5">
                {p.people.slice(0, 4).map((n) => (
                  <Avatar key={n} name={n} size={20} />
                ))}
                {p.people.length > 4 && <span className="pl-2.5 text-[11px] font-bold text-mute">+{p.people.length - 4}</span>}
              </span>
            )}
          </span>
        </span>
      </button>
      {!p.done && (
        <button
          onClick={onJoin}
          aria-label={joined ? 'Ya no me apunto' : 'Me apunto'}
          className={`grid size-11 shrink-0 place-items-center rounded-2xl text-xl transition-colors active:scale-90 ${joined ? 'bg-flame text-ink' : 'bg-white/[0.07]'}`}
        >
          {joined ? '🙋' : '✋'}
        </button>
      )}
    </div>
  );
}
