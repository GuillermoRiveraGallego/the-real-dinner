import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, Check, ExternalLink, Link2, MapPin, Navigation, Pencil, Search, Trash2, Undo2, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { Avatar, inputClass } from '../ui/misc';
import { PickerMap } from './PlanMap';
import { countdown, formatPlanDate, geocode, guessPlanEmoji, mapsUrl, PLAN_KINDS, type GeoResult, type Plan, type PlanDraft } from '../../lib/plans';
import { haptic } from '../../lib/feedback';

const EMPTY: PlanDraft = { title: '', emoji: '📍', place: '', lat: null, lng: null, plan_date: null, link: '', note: '' };

const IDEAS = ['Monasterio de Veruela', 'Mirador del Moncayo', 'Concierto en Zaragoza', 'Escapada a Barcelona', 'Ruta por los Pirineos'];

/** Crear o editar un plan: lo justo arriba (nombre, tipo, sitio) y lo opcional después. */
export function PlanFormSheet({ open, onClose, initial, onSave }: { open: boolean; onClose: () => void; initial?: Plan | null; onSave: (d: PlanDraft) => Promise<void> }) {
  const [d, setD] = useState<PlanDraft>(EMPTY);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<GeoResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [focus, setFocus] = useState(0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  // Mientras no se elija el tipo a mano, se sugiere a partir del nombre.
  const [kindTouched, setKindTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setD(initial ? { title: initial.title, emoji: initial.emoji, place: initial.place, lat: initial.lat, lng: initial.lng, plan_date: initial.plan_date, link: initial.link, note: initial.note } : EMPTY);
    setQ('');
    setResults(null);
    setSearchErr('');
    setErr('');
    setKindTouched(!!initial);
  }, [open, initial]);

  const set = <K extends keyof PlanDraft>(k: K, v: PlanDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setTitle = (title: string) => setD((x) => ({ ...x, title, emoji: kindTouched ? x.emoji : (guessPlanEmoji(title) ?? '📍') }));

  const search = async () => {
    const text = (q || d.title).trim();
    if (!text) return;
    setSearching(true);
    setSearchErr('');
    try {
      const r = await geocode(text);
      setResults(r);
      if (!r.length) setSearchErr('No lo encuentro. Prueba con otro nombre o toca el mapa para poner el pin.');
    } catch (e) {
      setSearchErr((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const choose = (r: GeoResult) => {
    haptic('tap');
    setD((x) => {
      const title = x.title || r.name;
      const emoji = kindTouched ? x.emoji : (guessPlanEmoji(`${title} ${r.name}`) ?? x.emoji);
      return { ...x, lat: r.lat, lng: r.lng, place: [r.name, r.detail].filter(Boolean).join(', ').slice(0, 200), title, emoji };
    });
    setResults(null);
    setFocus((f) => f + 1);
  };

  const submit = async () => {
    if (!d.title.trim()) return setErr('Ponle un nombre al plan');
    setSaving(true);
    setErr('');
    try {
      await onSave(d);
      haptic('success');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      persistent={saving}
      title={initial ? 'Editar plan' : 'Nuevo plan'}
      footer={
        <>
          {err && <p className="mb-2 text-sm font-semibold text-nope">{err}</p>}
          <Button block size="lg" loading={saving} onClick={submit} icon={<Check className="size-5" />}>
            {initial ? 'Guardar cambios' : 'Añadir plan'}
          </Button>
        </>
      }
    >
      <div className="space-y-5 pt-1 pb-2">
        <div>
          <input className={`${inputClass} font-display text-lg font-bold`} placeholder="¿Qué plan? (p. ej. Monasterio de Veruela)" value={d.title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          {!initial && !d.title && (
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {IDEAS.map((i) => (
                <button key={i} onClick={() => setTitle(i)} className="shrink-0 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-soft active:scale-95">
                  {i}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm font-bold text-soft">Tipo</p>
          <div className="grid grid-cols-6 gap-1.5">
            {PLAN_KINDS.map((k) => (
              <button
                key={k.emoji}
                aria-label={k.label}
                title={k.label}
                onClick={() => (haptic('tick'), setKindTouched(true), set('emoji', k.emoji))}
                className={`flex flex-col items-center gap-0.5 rounded-2xl py-2 transition-colors ${d.emoji === k.emoji ? 'bg-flame/20 ring-2 ring-flame' : 'bg-smoke'}`}
              >
                <span className="text-2xl">{k.emoji}</span>
                <span className="text-[9px] font-bold text-mute">{k.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center justify-between text-sm font-bold text-soft">
            Dónde
            {d.lat != null && (
              <button className="text-xs font-bold text-mute" onClick={() => setD((x) => ({ ...x, lat: null, lng: null, place: '' }))}>
                Quitar ubicación
              </button>
            )}
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <input className={inputClass} placeholder={d.title ? `Buscar «${d.title}»…` : 'Buscar un sitio…'} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
            <Button type="submit" size="lg" variant="secondary" loading={searching} icon={<Search className="size-5" />} aria-label="Buscar" />
          </form>
          {searchErr && <p className="mt-2 text-xs text-sun">{searchErr}</p>}
          {results && results.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-2xl border border-line bg-smoke">
              {results.map((r, i) => (
                <li key={i}>
                  <button onClick={() => choose(r)} className="flex w-full items-start gap-2.5 border-b border-line px-3 py-2.5 text-left last:border-0 active:bg-white/5">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-flame" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{r.name}</span>
                      <span className="block truncate text-xs text-mute">{r.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {open && (
            <PickerMap
              className="mt-2 h-48 rounded-2xl border border-line"
              value={d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : null}
              emoji={d.emoji}
              focus={focus}
              onPick={(lat, lng) => {
                haptic('tick');
                setD((x) => ({ ...x, lat, lng, place: x.place || 'Punto en el mapa' }));
              }}
            />
          )}
          <p className="mt-1.5 text-xs text-mute">{d.lat != null ? `📍 ${d.place || 'Ubicación elegida'} · arrastra el pin para afinar` : 'Busca el sitio o toca el mapa para poner el pin. También puedes dejarlo sin ubicación.'}</p>
        </div>

        <div className="space-y-4">
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-soft">
              <CalendarDays className="size-4" /> Fecha <span className="font-normal text-mute">(opcional)</span>
            </span>
            <div className="relative">
              <input type="date" className={`${inputClass} block min-w-0 appearance-none !py-3 pr-12 [&::-webkit-date-and-time-value]:text-left`} value={d.plan_date ?? ''} onChange={(e) => set('plan_date', e.target.value || null)} />
              {d.plan_date && (
                <button aria-label="Quitar fecha" onClick={() => set('plan_date', null)} className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/10">
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-soft">
              <Link2 className="size-4" /> Enlace <span className="font-normal text-mute">(opcional)</span>
            </span>
            <input className={`${inputClass} !py-3`} placeholder="Entradas, web, Instagram…" inputMode="url" value={d.link} onChange={(e) => set('link', e.target.value)} />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-soft">Nota</span>
          <textarea className={`${inputClass} min-h-20 resize-none`} placeholder="Precio, cómo ir, qué llevar…" maxLength={500} value={d.note} onChange={(e) => set('note', e.target.value)} />
        </label>
      </div>
    </Sheet>
  );
}

/** Ficha de un plan con las acciones rápidas. */
export function PlanDetailSheet({
  plan,
  me,
  onClose,
  onJoin,
  onDone,
  onEdit,
  onDelete,
}: {
  plan: Plan | null;
  me: string;
  onClose: () => void;
  onJoin: (p: Plan) => void;
  onDone: (p: Plan, done: boolean) => void;
  onEdit: (p: Plan) => void;
  onDelete: (p: Plan) => void;
}) {
  const p = plan;
  const joined = !!p && p.people.includes(me);
  return (
    <Sheet open={!!p} onClose={onClose}>
      {p && (
        <div className="space-y-4 pb-3">
          <div className="flex items-start gap-3">
            <motion.span initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="grid size-16 shrink-0 place-items-center rounded-3xl bg-smoke text-4xl">
              {p.emoji}
            </motion.span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight">{p.title}</h2>
              {p.place && <p className="mt-0.5 line-clamp-2 text-sm text-mute">📍 {p.place}</p>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {p.done ? (
              <span className="rounded-full bg-mint/15 px-3 py-1 text-sm font-bold text-mint">✅ Hecho{p.done_at ? ` · ${formatPlanDate(p.done_at)}` : ''}</span>
            ) : p.plan_date ? (
              <span className="rounded-full bg-sun/15 px-3 py-1 text-sm font-bold text-sun">
                🗓️ {formatPlanDate(p.plan_date)} · {countdown(p.plan_date)}
              </span>
            ) : (
              <span className="rounded-full bg-white/[0.07] px-3 py-1 text-sm font-semibold text-soft">Sin fecha todavía</span>
            )}
          </div>

          {p.note && <p className="rounded-2xl bg-smoke p-3.5 text-[15px] whitespace-pre-wrap text-soft">{p.note}</p>}

          <div>
            <p className="mb-2 text-sm font-bold text-soft">{p.people.length ? `Se apuntan (${p.people.length})` : 'Aún no se apunta nadie'}</p>
            <div className="flex flex-wrap gap-1.5">
              {p.people.map((n) => (
                <span key={n} className="flex items-center gap-1.5 rounded-full bg-smoke py-1 pr-3 pl-1 text-sm font-semibold">
                  <Avatar name={n} size={24} /> {n}
                </span>
              ))}
            </div>
          </div>

          {!p.done && (
            <Button block size="lg" variant={joined ? 'secondary' : 'primary'} onClick={() => onJoin(p)}>
              {joined ? 'Ya no me apunto' : '🙋 ¡Me apunto!'}
            </Button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <a href={mapsUrl(p)} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-smoke text-[15px] font-bold active:bg-ash">
              <Navigation className="size-4" /> Cómo llegar
            </a>
            {p.link ? (
              <a href={p.link} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-smoke text-[15px] font-bold active:bg-ash">
                <ExternalLink className="size-4" /> Enlace
              </a>
            ) : (
              <Button variant="secondary" onClick={() => onEdit(p)} icon={<Pencil className="size-4" />}>
                Editar
              </Button>
            )}
          </div>

          <Button block variant="secondary" onClick={() => onDone(p, !p.done)} icon={p.done ? <Undo2 className="size-4" /> : <Check className="size-4" />}>
            {p.done ? 'Volver a «por hacer»' : 'Marcar como hecho'}
          </Button>

          <div className="flex items-center justify-between pt-1 text-sm">
            <span className="text-xs text-mute">{p.created_by ? `Lo propuso ${p.created_by}` : ''}</span>
            <div className="flex gap-4">
              {p.link && (
                <button className="flex items-center gap-1 font-bold text-soft" onClick={() => onEdit(p)}>
                  <Pencil className="size-4" /> Editar
                </button>
              )}
              <button className="flex items-center gap-1 font-bold text-nope" onClick={() => onDelete(p)}>
                <Trash2 className="size-4" /> Borrar
              </button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
