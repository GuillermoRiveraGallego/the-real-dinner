import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Check, ChevronRight, Eye, Minus, Plus, RotateCcw, Settings2, Trophy, Vote, X } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { Button } from '../../components/ui/Button';
import { Avatar, Chip, inputClass, Toggle } from '../../components/ui/misc';
import { Sheet } from '../../components/ui/Sheet';
import { FriendPicker } from '../../components/FriendPicker';
import { useEditGate } from '../../components/restaurant/EditGate';
import { useUser } from '../../context/UserContext';
import { useToast } from '../../context/ToastContext';
import {
  CATEGORIES,
  checkOutcome,
  customCategory,
  deal,
  DEFAULT_SETTINGS,
  maxImpostors,
  RULES,
  type Deal,
  type ImpostorSettings,
  type Outcome,
  type WordEntry,
} from '../../lib/impostor';
import { storage } from '../../lib/storage';
import { haptic, sounds } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';
import { addMatch, ensureGame } from '../../lib/rankings';
import { GROUP_ENABLED } from '../../lib/groupData';
import { addWord, deleteWord, pendingLocalWords, toEntries, uploadLocalWords, wordsStore } from '../../lib/impostorWords';

const SETTINGS_KEY = 'dc:impostor-settings';
const SCORES_KEY = 'dc:impostor-scores';
const SCORES_AT_KEY = 'dc:impostor-scores-at';
/** El marcador es «de la noche»: si la última partida fue hace más de 8 h, empieza de cero. */
const NIGHT_MS = 8 * 60 * 60 * 1000;
const RECENT_KEY = 'dc:impostor-recent';

type Phase =
  | { t: 'setup' }
  | { t: 'deal'; i: number; seen: boolean }
  | { t: 'clues'; round: number; turn: number }
  | { t: 'vote' }
  | { t: 'reveal'; who: string }
  | { t: 'guess'; who: string }
  | { t: 'end'; outcome: Exclude<Outcome, null>; stolenBy?: string };

/** Fondo: rojo «sus» con un brillo que respira. */
function Backdrop({ tone = 'red' }: { tone?: 'red' | 'grape' | 'mint' }) {
  const c = { red: '#ff3d5a', grape: '#8b5cf6', mint: '#22c55e' }[tone];
  return (
    <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <motion.div
        className="absolute top-[-20%] left-1/2 size-[140vmax] -translate-x-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${c}33 0%, transparent 55%)` }}
        animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

export default function ImpostorPage() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<ImpostorSettings>(() => ({ ...DEFAULT_SETTINGS, ...storage.get<Partial<ImpostorSettings>>(SETTINGS_KEY, {}) }));
  const { rows: groupWords } = wordsStore.use();
  const [localVersion, setLocalVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const localWords = useMemo(() => pendingLocalWords(groupWords), [groupWords, localVersion]);
  const custom = useMemo<WordEntry[]>(() => [...toEntries(groupWords), ...localWords], [groupWords, localWords]);
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [game, setGame] = useState<Deal | null>(null);
  const [alive, setAlive] = useState<string[]>([]);
  const [clues, setClues] = useState<{ who: string; word: string; round: number }[]>([]);
  const roundRef = useRef(1);
  const [scores, setScores] = useState<Record<string, number>>(() => (Date.now() - storage.get<number>(SCORES_AT_KEY, 0) > NIGHT_MS ? {} : storage.get(SCORES_KEY, {})));

  useEffect(() => storage.set(SETTINGS_KEY, settings), [settings]);
  useEffect(() => {
    storage.set(SCORES_KEY, scores);
    if (Object.keys(scores).length) storage.set(SCORES_AT_KEY, Date.now());
  }, [scores]);

  const pool = useMemo(() => (custom.length ? [...CATEGORIES, customCategory(custom)] : CATEGORIES), [custom]);

  const start = () => {
    const recent = storage.get<string[]>(RECENT_KEY, []);
    const d = deal(settings, pool, recent);
    storage.set(RECENT_KEY, [d.word, ...recent].slice(0, 60));
    setGame(d);
    setAlive(d.order);
    setClues([]);
    roundRef.current = 1;
    haptic('heavy');
    sounds.whoosh();
    setPhase({ t: 'deal', i: 0, seen: false });
  };

  const finish = (outcome: Exclude<Outcome, null>, stolenBy?: string) => {
    if (!game) return;
    const winners = outcome === 'group' ? settings.players.filter((p) => !game.impostors.includes(p)) : game.impostors;
    setScores((s) => {
      const next = { ...s };
      for (const w of winners) next[w] = (next[w] ?? 0) + (outcome === 'impostors' ? 3 : 1);
      return next;
    });
    setPhase({ t: 'end', outcome, stolenBy });
  };

  const expel = (who: string) => {
    if (!game) return;
    setAlive((a) => a.filter((p) => p !== who));
    setPhase({ t: 'reveal', who });
  };

  const afterReveal = (who: string) => {
    if (!game) return;
    const wasImpostor = game.impostors.includes(who);
    if (wasImpostor && settings.lastChance) return setPhase({ t: 'guess', who });
    continueOrEnd();
  };

  const continueOrEnd = () => {
    if (!game) return;
    // Modo caos sin impostor: expulsar a alguien es caer en la trampa.
    if (!game.impostors.length) return finish('impostors');
    const out = checkOutcome(alive, game.impostors);
    if (out) return finish(out);
    roundRef.current += 1;
    setPhase({ t: 'clues', round: roundRef.current, turn: 0 });
  };

  const tone = phase.t === 'end' ? (phase.outcome === 'group' ? 'mint' : 'red') : phase.t === 'setup' ? 'grape' : 'red';

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <Backdrop tone={tone} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <GameHeader
          title="El Impostor"
          subtitle={phase.t === 'setup' ? 'Uno no sabe la palabra. ¿Quién?' : game ? `${settings.players.length} jugadores · ${game.impostors.length === 1 ? '1 impostor' : `${game.impostors.length} impostores`}` : ''}
          onBack={() => {
            if (phase.t === 'setup') navigate('/juegos');
            else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
          }}
        />
        <AnimatePresence mode="wait">
          <motion.div key={phase.t + ('i' in phase ? phase.i : '')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.22 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && <Setup settings={settings} onChange={setSettings} custom={custom} onLocalChanged={() => setLocalVersion((v) => v + 1)} onStart={start} scores={scores} onResetScores={() => setScores({})} />}
            {phase.t === 'deal' && game && (
              <DealStep
                game={game}
                settings={settings}
                index={phase.i}
                onNext={() => {
                  if (phase.i + 1 < game.order.length) setPhase({ t: 'deal', i: phase.i + 1, seen: false });
                  else setPhase({ t: 'clues', round: 1, turn: 0 });
                }}
              />
            )}
            {phase.t === 'clues' && game && (
              <Clues
                order={game.order.filter((p) => alive.includes(p))}
                round={phase.round}
                turn={phase.turn}
                timer={settings.timer}
                clues={clues}
                onClue={(word) => {
                  const order = game.order.filter((p) => alive.includes(p));
                  const who = order[phase.turn];
                  if (word) setClues((c) => [...c, { who, word, round: phase.round }]);
                  if (phase.turn + 1 < order.length) setPhase({ ...phase, turn: phase.turn + 1 });
                  else setPhase({ ...phase, turn: order.length });
                }}
                onAnotherRound={() => {
                  roundRef.current = phase.round + 1;
                  setPhase({ t: 'clues', round: roundRef.current, turn: 0 });
                }}
                onVote={() => setPhase({ t: 'vote' })}
              />
            )}
            {phase.t === 'vote' && game && <VoteStep alive={game.order.filter((p) => alive.includes(p))} clues={clues} onExpel={expel} chaos={settings.chaos} onNoImpostor={() => finish(game.impostors.length ? 'impostors' : 'group')} onBack={() => {
                  roundRef.current += 1;
                  setPhase({ t: 'clues', round: roundRef.current, turn: 0 });
                }} />}
            {phase.t === 'reveal' && game && <Reveal who={phase.who} impostor={game.impostors.includes(phase.who)} left={game.impostors.filter((i) => alive.includes(i)).length} onNext={() => afterReveal(phase.who)} />}
            {phase.t === 'guess' && game && (
              <LastChance
                who={phase.who}
                word={game.word}
                onResult={(guessed) => (guessed ? finish('impostors', phase.who) : continueOrEnd())}
              />
            )}
            {phase.t === 'end' && game && (
              <EndScreen game={game} settings={settings} outcome={phase.outcome} stolenBy={phase.stolenBy} scores={scores} onAgain={start} onSetup={() => setPhase({ t: 'setup' })} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
function Setup({
  settings,
  onChange,
  custom,
  onLocalChanged,
  onStart,
  scores,
  onResetScores,
}: {
  settings: ImpostorSettings;
  onChange: (s: ImpostorSettings) => void;
  custom: WordEntry[];
  onLocalChanged: () => void;
  onStart: () => void;
  scores: Record<string, number>;
  onResetScores: () => void;
}) {
  const [rules, setRules] = useState(false);
  const [words, setWords] = useState(false);
  const set = <K extends keyof ImpostorSettings>(k: K, v: ImpostorSettings[K]) => onChange({ ...settings, [k]: v });
  const n = settings.players.length;
  const max = maxImpostors(n);
  const cats = custom.length ? [...CATEGORIES, customCategory(custom)] : CATEGORIES;
  const ranking = Object.entries(scores)
    .filter(([p]) => settings.players.includes(p))
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {/* Cabecera ilustrada */}
      <div className="relative mt-2 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ff3d5a] via-[#c026d3] to-[#4c1d95] p-5">
        <div className="relative z-10 max-w-[62%]">
          <p className="font-display text-[28px] leading-[0.95] font-extrabold tracking-tight">Todos saben la palabra. Menos uno.</p>
          <button onClick={() => setRules(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-xs font-bold active:scale-95">
            <BookOpen className="size-3.5" /> Cómo se juega
          </button>
        </div>
        <SpyArt />
      </div>

      <Section title="Jugadores" hint={n < 3 ? 'Mínimo 3' : `${n} jugando`}>
        <FriendPicker value={settings.players} onChange={(p) => onChange({ ...settings, players: p, impostors: Math.min(settings.impostors, maxImpostors(p.length)) })} />
      </Section>

      <Section title="Impostores">
        <div className="flex items-center justify-between rounded-2xl border border-line bg-smoke/70 p-2 pl-4">
          <span className="flex gap-1 text-2xl">{Array.from({ length: Math.min(settings.impostors, max) }, (_, i) => <span key={i}>🕵️</span>)}</span>
          <div className="flex items-center gap-2">
            <button aria-label="Menos" disabled={settings.impostors <= 1} onClick={() => set('impostors', settings.impostors - 1)} className="grid size-11 place-items-center rounded-xl bg-ash disabled:opacity-30 active:scale-90">
              <Minus className="size-5" />
            </button>
            <span className="w-8 text-center font-display text-2xl font-extrabold">{Math.min(settings.impostors, max)}</span>
            <button aria-label="Más" disabled={settings.impostors >= max} onClick={() => set('impostors', settings.impostors + 1)} className="grid size-11 place-items-center rounded-xl bg-ash disabled:opacity-30 active:scale-90">
              <Plus className="size-5" />
            </button>
          </div>
        </div>
        {n >= 3 && max === 1 && <p className="mt-1.5 text-xs text-mute">Con 5 o más jugadores puede haber 2 impostores.</p>}
      </Section>

      <Section title="Categorías" hint={<button className="font-bold text-flame" onClick={() => setWords(true)}>🤫 Palabras del grupo</button>}>
        <div className="grid grid-cols-2 gap-2">
          {cats.map((c) => {
            const on = settings.categories.includes(c.key);
            return (
              <motion.button
                key={c.key}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  haptic('tick');
                  const next = on ? settings.categories.filter((k) => k !== c.key) : [...settings.categories, c.key];
                  set('categories', next.length ? next : settings.categories);
                }}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-colors ${on ? 'border-[#ff3d5a] bg-[#ff3d5a]/15' : 'border-line bg-smoke/60'}`}
              >
                <span className="text-2xl">{c.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${on ? 'text-white' : 'text-soft'}`}>{c.label}</span>
                  <span className="block text-[11px] text-mute">{c.words.length} palabras</span>
                </span>
                {on && <Check className="size-4 shrink-0 text-[#ff3d5a]" strokeWidth={3} />}
              </motion.button>
            );
          })}
        </div>
      </Section>

      <Section title="Reglas de la casa">
        <div className="divide-y divide-line rounded-2xl border border-line bg-smoke/60 px-4">
          <Toggle label="💡 El impostor recibe una pista" checked={settings.hint} onChange={(v) => set('hint', v)} />
          <Toggle label="🗂️ El impostor ve la categoría" checked={settings.showCategory} onChange={(v) => set('showCategory', v)} />
          <Toggle label="🎯 Última oportunidad: si le pillan, puede adivinar la palabra" checked={settings.lastChance} onChange={(v) => set('lastChance', v)} />
          <Toggle label="🌀 Modo caos: a veces no hay impostor" checked={settings.chaos} onChange={(v) => set('chaos', v)} />
          <div className="flex items-center justify-between gap-3 py-3">
            <span className="text-[15px] font-medium text-soft">⏱️ Tiempo por pista</span>
            <div className="flex gap-1.5">
              {[0, 15, 30].map((t) => (
                <Chip key={t} size="sm" active={settings.timer === t} onClick={() => set('timer', t)}>
                  {t ? `${t}s` : 'Sin'}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {ranking.length > 0 && (
        <Section title="Marcador de la noche" hint={<button className="font-bold text-mute" onClick={() => confirm('¿Poner el marcador a cero?') && onResetScores()}>Reiniciar</button>}>
          <div className="flex flex-wrap gap-2">
            {ranking.map(([p, s], i) => (
              <span key={p} className="flex items-center gap-2 rounded-full bg-smoke py-1 pr-3 pl-1 text-sm font-semibold">
                <Avatar name={p} size={24} /> {i === 0 ? '👑 ' : ''}
                {p} <span className="font-display font-extrabold text-sun">{s}</span>
              </span>
            ))}
          </div>
        </Section>
      )}

      <div className="sticky bottom-0 mt-auto pt-6 pb-1">
        <Button block size="xl" disabled={n < 3} onClick={onStart} className="!bg-gradient-to-r !from-[#ff3d5a] !to-[#c026d3] !text-white shadow-[0_16px_40px_-10px_rgba(255,61,90,0.8)]" icon={<Eye className="size-6" />}>
          {n < 3 ? `Faltan ${3 - n} jugadores` : 'Repartir cartas'}
        </Button>
      </div>

      <Sheet open={rules} onClose={() => setRules(false)} title="Cómo se juega">
        <ol className="space-y-3 pt-1 pb-4">
          {RULES.map((r, i) => (
            <li key={r.title} className="flex gap-3 rounded-2xl bg-smoke p-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ash text-xl">{r.emoji}</span>
              <div>
                <p className="font-display font-extrabold">
                  {i + 1}. {r.title}
                </p>
                <p className="mt-0.5 text-sm text-soft">{r.text}</p>
              </div>
            </li>
          ))}
          <li className="rounded-2xl border border-sun/30 bg-sun/10 p-3.5 text-sm text-sun">
            Puntos de la noche: si gana el grupo, +1 para cada uno que no era impostor. Si gana el impostor, +3 para él.
          </li>
        </ol>
      </Sheet>
      <CustomWordsSheet open={words} onClose={() => setWords(false)} onLocalChanged={onLocalChanged} />
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2.5 flex items-end justify-between gap-2">
        <h2 className="font-display text-xl leading-none font-extrabold tracking-tight">{title}</h2>
        {hint && <span className="text-sm text-mute">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function SpyArt() {
  return (
    <div className="absolute top-1/2 right-2 -translate-y-1/2">
      <div className="relative h-[120px] w-[120px]">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute grid h-[86px] w-[62px] place-items-center rounded-xl bg-white text-2xl shadow-xl"
            style={{ left: 10 + i * 22, top: 16 + (i === 1 ? -8 : 0), rotate: (i - 1) * 14 }}
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3 }}
          >
            {i === 2 ? <span className="text-3xl">🕵️</span> : <span className="text-[10px] font-black text-ink/70">PIZZA</span>}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function CustomWordsSheet({ open, onClose, onLocalChanged }: { open: boolean; onClose: () => void; onLocalChanged: () => void }) {
  const { rows, status, error } = wordsStore.use();
  const { name: me } = useUser();
  const toast = useToast();
  const gate = useEditGate();
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const local = pendingLocalWords(rows);

  const add = () => {
    const w = word.trim();
    if (!w) return;
    gate.run(async () => {
      setBusy(true);
      try {
        await addWord(w, hint, me ?? '');
        haptic('success');
        setWord('');
        setHint('');
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy(false);
      }
    });
  };

  const remove = (id: string, w: string) => {
    if (!confirm(`¿Quitar «${w}» para todo el grupo?`)) return;
    gate.run(async () => {
      try {
        await deleteWord(id);
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  };

  const upload = () =>
    gate.run(async () => {
      setBusy(true);
      try {
        const n = await uploadLocalWords(me ?? '');
        onLocalChanged();
        toast.success(n ? `${n} ${n === 1 ? 'palabra subida' : 'palabras subidas'} al grupo 🤫` : 'Ya estaban todas en el grupo');
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy(false);
      }
    });

  return (
    <Sheet open={open} onClose={onClose} title="Palabras del grupo">
      <div className="space-y-4 pt-1 pb-4">
        <p className="text-sm text-soft">Bromas internas, sitios vuestros, gente que conocéis todos… Se comparten con todo el grupo y salen en la categoría 🤫 «Del grupo».</p>
        {!GROUP_ENABLED && <p className="rounded-2xl border border-sun/30 bg-sun/10 p-3 text-sm text-sun">Necesita Supabase configurado.</p>}
        {status === 'error' && error && <p className="rounded-2xl border border-nope/30 bg-nope/10 p-3 text-sm text-nope">{error}</p>}
        {local.length > 0 && GROUP_ENABLED && (
          <div className="rounded-2xl border border-sun/30 bg-sun/10 p-3">
            <p className="text-sm text-sun">
              Tienes {local.length} {local.length === 1 ? 'palabra guardada' : 'palabras guardadas'} solo en este móvil: {local.map((w) => w.word).join(', ')}.
            </p>
            <Button size="sm" className="mt-2" loading={busy} onClick={upload}>
              Compartirlas con el grupo
            </Button>
          </div>
        )}
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input className={inputClass} placeholder="Palabra (p. ej. «El piso de Nacho»)" value={word} maxLength={40} onChange={(e) => setWord(e.target.value)} />
          <div className="flex gap-2">
            <input className={inputClass} placeholder="Pista para el impostor" value={hint} maxLength={40} onChange={(e) => setHint(e.target.value)} />
            <Button type="submit" size="lg" loading={busy} disabled={!word.trim() || !GROUP_ENABLED} icon={<Plus className="size-5" />} aria-label="Añadir" />
          </div>
        </form>
        <ul className="space-y-1.5">
          {rows.map((w) => (
            <li key={w.id} className="flex items-center gap-3 rounded-xl bg-smoke px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{w.word}</span>
                {w.created_by && <span className="block text-[11px] text-mute">por {w.created_by}</span>}
              </span>
              <span className="shrink-0 text-xs text-mute">💡 {w.hint || '—'}</span>
              <button aria-label={`Quitar ${w.word}`} onClick={() => remove(w.id, w.word)} className="shrink-0 text-mute active:scale-90">
                <X className="size-4" />
              </button>
            </li>
          ))}
          {!rows.length && status === 'ready' && <li className="py-4 text-center text-sm text-mute">Aún no hay ninguna. ¡Estrenad la lista!</li>}
        </ul>
      </div>
      {gate.sheet}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Reparto: pasar el móvil, mantener pulsado para ver la carta
// ---------------------------------------------------------------------------
function DealStep({ game, settings, index, onNext }: { game: Deal; settings: ImpostorSettings; index: number; onNext: () => void }) {
  const player = game.order[index];
  const [ready, setReady] = useState(false);
  const [peek, setPeek] = useState(false);
  const [seen, setSeen] = useState(false);
  const isImpostor = game.impostors.includes(player);
  const last = index === game.order.length - 1;

  if (!ready) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center">
        <Progress total={game.order.length} done={index} />
        <p className="mt-10 text-sm font-bold tracking-widest text-mute uppercase">Pásale el móvil a</p>
        <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mt-5">
          <Avatar name={player} size={110} />
        </motion.div>
        <h2 className="mt-4 font-display text-5xl font-extrabold tracking-tight">{player}</h2>
        <p className="mt-2 text-soft">Que nadie más mire 👀</p>
        <Button size="xl" variant="light" className="mt-10 w-full max-w-xs" onClick={() => setReady(true)}>
          Soy {player}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center select-none">
      <p className="text-sm font-bold tracking-widest text-mute uppercase">{player}, tu carta</p>
      <div className="relative mt-6 h-[380px] w-[min(80vw,290px)] [perspective:1200px]">
        <motion.div
          className="relative size-full [transform-style:preserve-3d]"
          animate={{ rotateY: peek ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            setPeek(true);
            setSeen(true);
            haptic(isImpostor ? 'heavy' : 'tap');
          }}
          onPointerUp={() => setPeek(false)}
          onPointerCancel={() => setPeek(false)}
          onContextMenu={(e) => e.preventDefault()}
          style={{ touchAction: 'none' }}
        >
          {/* Dorso */}
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[2rem] border-4 border-white/10 bg-[repeating-linear-gradient(45deg,#2a0f1c_0_14px,#3a1226_14px_28px)] shadow-2xl [backface-visibility:hidden]">
            <motion.span className="text-7xl" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>
              🤫
            </motion.span>
            <p className="mt-4 font-display text-xl font-extrabold">Mantén pulsado</p>
            <p className="text-sm text-white/60">y suelta para esconderla</p>
          </div>
          {/* Cara */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center rounded-[2rem] p-6 shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)] ${
              isImpostor ? 'bg-gradient-to-br from-[#ff3d5a] to-[#7f1d1d]' : 'bg-white text-ink'
            }`}
          >
            {isImpostor ? (
              <>
                <span className="text-7xl">🕵️</span>
                <p className="mt-3 font-display text-[40px] leading-[0.9] font-extrabold tracking-tight">ERES EL IMPOSTOR</p>
                {game.impostors.length > 1 && <p className="mt-2 text-sm font-bold text-white/80">Hay {game.impostors.length} impostores</p>}
                <div className="mt-5 space-y-1.5">
                  {settings.showCategory && <p className="rounded-full bg-black/25 px-3 py-1 text-sm font-bold">{game.category.emoji} {game.category.label}</p>}
                  {settings.hint && <p className="rounded-full bg-black/25 px-3 py-1 text-sm font-bold">💡 Pista: {game.hint || 'esta no tiene, ¡improvisa!'}</p>}
                  {!settings.hint && !settings.showCategory && <p className="text-sm text-white/80">Sin pistas. Escucha y disimula.</p>}
                </div>
              </>
            ) : (
              <>
                <span className="rounded-full bg-ink/5 px-3 py-1 text-xs font-bold tracking-wider text-ink/60 uppercase">
                  {game.category.emoji} {game.category.label}
                </span>
                <p className="mt-4 text-sm font-bold text-ink/50 uppercase">La palabra es</p>
                <p className="mt-1 font-display text-[44px] leading-[0.95] font-extrabold tracking-tight text-balance break-words">{game.word}</p>
                <p className="mt-5 text-sm text-ink/60">No la digas. Da pistas sin regalarla.</p>
              </>
            )}
          </div>
        </motion.div>
      </div>
      <div className="mt-8 h-16 w-full max-w-xs">
        <AnimatePresence>
          {seen && !peek && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Button
                block
                size="xl"
                variant="light"
                icon={<ChevronRight className="size-6" />}
                onClick={() => {
                  sounds.pop();
                  onNext();
                }}
              >
                {last ? '¡Empezamos!' : 'Visto, siguiente'}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Progress({ total, done }: { total: number; done: number }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 rounded-full transition-all ${i < done ? 'w-5 bg-white' : i === done ? 'w-8 bg-[#ff3d5a]' : 'w-5 bg-white/15'}`} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rondas de pistas
// ---------------------------------------------------------------------------
function Clues({
  order,
  round,
  turn,
  timer,
  clues,
  onClue,
  onAnotherRound,
  onVote,
}: {
  order: string[];
  round: number;
  turn: number;
  timer: number;
  clues: { who: string; word: string; round: number }[];
  onClue: (word: string) => void;
  onAnotherRound: () => void;
  onVote: () => void;
}) {
  const [word, setWord] = useState('');
  const current = order[turn];
  const done = turn >= order.length;

  return (
    <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold tracking-wider uppercase">Ronda {round}</span>
        <span className="text-xs font-semibold text-mute">Una palabra cada uno · sin repetir</span>
      </div>

      {/* Orden */}
      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {order.map((p, i) => {
          const said = clues.find((c) => c.who === p && c.round === round);
          return (
            <div key={p} className={`flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-2xl p-2 transition ${i === turn ? 'bg-white/12 ring-2 ring-[#ff3d5a]' : i < turn ? 'opacity-60' : 'opacity-90'}`}>
              <Avatar name={p} size={38} />
              <span className="w-full truncate text-center text-[11px] font-bold">{p}</span>
              <span className="h-4 w-full truncate text-center text-[10px] text-mute">{said?.word ?? (i < turn ? '✓' : '')}</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
        {!done ? (
          <>
            <p className="text-sm font-bold tracking-widest text-mute uppercase">{turn === 0 && round === 1 ? 'Empieza' : 'Turno de'}</p>
            <motion.div key={current} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }} className="mt-4">
              {timer > 0 ? <TimerRing key={`${round}-${turn}`} seconds={timer} name={current} /> : <Avatar name={current} size={120} />}
            </motion.div>
            <h2 className="mt-4 font-display text-5xl font-extrabold tracking-tight">{current}</h2>
            <p className="mt-1 text-soft">Di una palabra relacionada</p>
            <form
              className="mt-6 flex w-full max-w-sm gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                haptic('tap');
                sounds.tick();
                onClue(word.trim());
                setWord('');
              }}
            >
              <input className={`${inputClass} bg-black/30`} placeholder="Apuntarla (opcional)" value={word} maxLength={30} onChange={(e) => setWord(e.target.value)} />
              <Button type="submit" size="lg" variant="light" icon={<ChevronRight className="size-5" />}>
                {word.trim() ? '' : 'Dicha'}
              </Button>
            </form>
          </>
        ) : (
          <>
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, -10, 10, 0] }} className="text-7xl">
              🤔
            </motion.span>
            <h2 className="mt-4 font-display text-4xl font-extrabold tracking-tight">¿Sospecháis de alguien?</h2>
            <p className="mt-2 max-w-xs text-soft">Debatid. Cuando estéis listos, señalad todos a la vez.</p>
            {clues.length > 0 && <ClueLog clues={clues} />}
            <div className="mt-8 grid w-full max-w-sm gap-2.5">
              <Button size="xl" onClick={onVote} className="!bg-gradient-to-r !from-[#ff3d5a] !to-[#c026d3] !text-white" icon={<Vote className="size-6" />}>
                ¡A votar!
              </Button>
              <Button size="lg" variant="secondary" onClick={onAnotherRound} icon={<RotateCcw className="size-5" />}>
                Otra ronda de pistas
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ClueLog({ clues }: { clues: { who: string; word: string; round: number }[] }) {
  return (
    <div className="mt-5 flex max-w-sm flex-wrap justify-center gap-1.5">
      {clues.map((c, i) => (
        <span key={i} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold">
          <span className="text-mute">{c.who}:</span> {c.word}
        </span>
      ))}
    </div>
  );
}

function TimerRing({ seconds, name }: { seconds: number; name: string }) {
  const [left, setLeft] = useState(seconds);
  const started = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - started.current) / 1000));
      setLeft((prev) => {
        if (l !== prev && l <= 5 && l > 0) sounds.beep();
        if (l === 0 && prev !== 0) {
          sounds.beep(true);
          haptic('warning');
        }
        return l;
      });
    }, 200);
    return () => clearInterval(id);
  }, [seconds]);
  const r = 64;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[148px]">
      <svg viewBox="0 0 148 148" className="absolute inset-0 -rotate-90">
        <circle cx="74" cy="74" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="8" />
        <circle cx="74" cy="74" r={r} fill="none" stroke={left <= 5 ? '#ff3d5a' : '#fff'} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - left / seconds)} style={{ transition: 'stroke-dashoffset 0.25s linear' }} />
      </svg>
      <div className="absolute inset-[14px] grid place-items-center">
        <Avatar name={name} size={120} />
      </div>
      <span className={`absolute -right-1 -bottom-1 grid size-12 place-items-center rounded-full font-display text-xl font-extrabold ${left <= 5 ? 'bg-[#ff3d5a]' : 'bg-white text-ink'}`}>{left}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Votación y revelación
// ---------------------------------------------------------------------------
function VoteStep({
  alive,
  clues,
  onExpel,
  onBack,
  chaos,
  onNoImpostor,
}: {
  alive: string[];
  clues: { who: string; word: string; round: number }[];
  onExpel: (who: string) => void;
  onBack: () => void;
  chaos: boolean;
  onNoImpostor: () => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="text-center">
        <p className="text-sm font-bold tracking-widest text-mute uppercase">3, 2, 1… ¡señalad!</p>
        <h2 className="mt-1 font-display text-4xl font-extrabold tracking-tight">¿A quién expulsáis?</h2>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {alive.map((p) => (
          <motion.button
            key={p}
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              haptic('tick');
              setSel(p);
            }}
            className={`relative flex flex-col items-center gap-2 rounded-3xl border-2 p-3 transition-colors ${sel === p ? 'border-[#ff3d5a] bg-[#ff3d5a]/20' : 'border-line bg-smoke/60'}`}
          >
            <Avatar name={p} size={56} />
            <span className="w-full truncate text-sm font-bold">{p}</span>
            {sel === p && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-2 -right-2 text-2xl">
                👉
              </motion.span>
            )}
          </motion.button>
        ))}
      </div>
      {clues.length > 0 && <div className="flex justify-center"><ClueLog clues={clues} /></div>}
      <div className="mt-auto grid gap-2 pt-6">
        <Button size="xl" disabled={!sel} onClick={() => sel && onExpel(sel)} className="!bg-gradient-to-r !from-[#ff3d5a] !to-[#c026d3] !text-white">
          {sel ? `Expulsar a ${sel}` : 'Elegid a uno'}
        </Button>
        {chaos && (
          <Button variant="secondary" onClick={() => confirm('¿Seguro que no hay impostor? Si lo hay, gana él.') && onNoImpostor()}>
            🌀 ¡No hay impostor!
          </Button>
        )}
        <Button variant="ghost" onClick={onBack}>
          Mejor otra ronda de pistas
        </Button>
      </div>
    </div>
  );
}

function Reveal({ who, impostor, left, onNext }: { who: string; impostor: boolean; left: number; onNext: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    sounds.heartbeat();
    const a = setTimeout(() => sounds.heartbeat(), 800);
    const b = setTimeout(() => {
      setShown(true);
      if (impostor) {
        sounds.win();
        haptic('success');
      } else {
        sounds.nope();
        haptic('warning');
      }
    }, 1900);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [impostor]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center">
      <motion.div animate={shown ? { scale: 1, rotate: 0 } : { scale: [1, 1.06, 1] }} transition={shown ? { type: 'spring' } : { duration: 0.8, repeat: Infinity }}>
        <div className={`rounded-full p-1.5 transition-colors duration-500 ${shown ? (impostor ? 'bg-mint' : 'bg-[#ff3d5a]') : 'bg-white/20'}`}>
          <Avatar name={who} size={130} />
        </div>
      </motion.div>
      <h2 className="mt-5 font-display text-4xl font-extrabold tracking-tight">{who}…</h2>
      <AnimatePresence>
        {shown && (
          <motion.div initial={{ opacity: 0, scale: 0.6, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mt-3">
            <p className={`font-display text-[44px] leading-none font-extrabold tracking-tight ${impostor ? 'text-mint' : 'text-[#ff3d5a]'}`}>{impostor ? 'ERA EL IMPOSTOR' : 'ERA INOCENTE'}</p>
            <p className="mt-3 text-soft">{impostor ? (left > 0 ? `¡Bien visto! Pero aún queda ${left} impostor${left > 1 ? 'es' : ''}…` : '¡Bien visto!') : 'Uy. El impostor sigue entre vosotros 😈'}</p>
            <Button size="xl" variant="light" className="mt-8 w-full max-w-xs" onClick={onNext} icon={<ChevronRight className="size-6" />}>
              Continuar
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LastChance({ who, word, onResult }: { who: string; word: string; onResult: (guessed: boolean) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center">
      <span className="text-6xl">🎯</span>
      <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight">Última oportunidad</h2>
      <p className="mt-2 max-w-xs text-soft">
        <b className="text-white">{who}</b>, di en voz alta cuál crees que es la palabra. Si aciertas, ¡ganas igualmente!
      </p>
      <button onClick={() => setShow((s) => !s)} className="mt-6 rounded-2xl border border-dashed border-white/25 px-5 py-3 font-display text-2xl font-extrabold">
        {show ? word : 'Toca para ver la palabra'}
      </button>
      <div className="mt-8 grid w-full max-w-xs grid-cols-2 gap-2">
        <Button size="lg" variant="danger" onClick={() => onResult(true)}>
          Ha acertado
        </Button>
        <Button size="lg" variant="secondary" onClick={() => onResult(false)}>
          Ha fallado
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Final
// ---------------------------------------------------------------------------
function EndScreen({
  game,
  settings,
  outcome,
  stolenBy,
  scores,
  onAgain,
  onSetup,
}: {
  game: Deal;
  settings: ImpostorSettings;
  outcome: 'group' | 'impostors';
  stolenBy?: string;
  scores: Record<string, number>;
  onAgain: () => void;
  onSetup: () => void;
}) {
  const { name: me } = useUser();
  const toast = useToast();
  const gate = useEditGate();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    celebrate();
    sounds.win();
    haptic('success');
  }, []);

  const noImpostor = game.impostors.length === 0;
  const groupWon = outcome === 'group';

  const save = () =>
    gate.run(async () => {
      setSaving(true);
      try {
        const g = await ensureGame('Impostor', '🕵️', me ?? '');
        const winners = groupWon ? settings.players.filter((p) => !game.impostors.includes(p)) : game.impostors;
        await addMatch(
          g.id,
          settings.players.map((p) => ({ name: p, place: winners.includes(p) ? 1 : 2 })),
          `Palabra: ${game.word}${game.impostors.length ? ` · Impostor: ${game.impostors.join(', ')}` : ''}`,
          me ?? '',
        );
        setSaved(true);
        toast.success('Guardado en Rankings 🏆');
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setSaving(false);
      }
    });

  const ranking = Object.entries(scores)
    .filter(([p]) => settings.players.includes(p))
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
        <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 10 }} className="text-8xl">
          {noImpostor ? '🌀' : groupWon ? '🎉' : '😈'}
        </motion.span>
        <h2 className={`mt-3 font-display text-[44px] leading-[0.95] font-extrabold tracking-tight ${groupWon ? 'text-mint' : 'text-[#ff3d5a]'}`}>
          {noImpostor ? (groupWon ? '¡Bien visto: no había impostor!' : '¡No había impostor! 🌀') : groupWon ? '¡Gana el grupo!' : stolenBy ? `¡${stolenBy} roba la victoria!` : game.impostors.length > 1 ? '¡Ganan los impostores!' : '¡Gana el impostor!'}
        </h2>

        <div className="mt-6 w-full max-w-sm rounded-3xl bg-white p-4 text-ink">
          <p className="text-xs font-bold text-ink/50 uppercase">
            {game.category.emoji} {game.category.label} · la palabra era
          </p>
          <p className="font-display text-4xl font-extrabold tracking-tight">{game.word}</p>
          {settings.hint && !noImpostor && <p className="mt-1 text-sm text-ink/60">💡 Pista del impostor: {game.hint || '(ninguna)'}</p>}
        </div>

        {!noImpostor && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {game.impostors.map((p) => (
              <span key={p} className="flex items-center gap-2 rounded-full bg-[#ff3d5a]/20 py-1 pr-3.5 pl-1 font-bold ring-1 ring-[#ff3d5a]/50">
                <Avatar name={p} size={28} /> 🕵️ {p}
              </span>
            ))}
          </div>
        )}

        {ranking.length > 0 && (
          <div className="mt-6 w-full max-w-sm">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider text-mute uppercase">
              <Trophy className="size-3.5" /> Marcador de la noche
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {ranking.map(([p, s], i) => (
                <span key={p} className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
                  {i === 0 ? '👑 ' : ''}
                  {p} <b className="text-sun">{s}</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-2">
        <Button size="xl" onClick={onAgain} className="!bg-gradient-to-r !from-[#ff3d5a] !to-[#c026d3] !text-white" icon={<RotateCcw className="size-6" />}>
          Otra partida
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Ajustes
          </Button>
          {GROUP_ENABLED && !noImpostor && (
            <Button variant="secondary" loading={saving} disabled={saved} onClick={save} icon={saved ? <Check className="size-5" /> : <Trophy className="size-5" />}>
              {saved ? 'Guardada' : 'A Rankings'}
            </Button>
          )}
        </div>
      </div>
      {gate.sheet}
    </div>
  );
}
