import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Hand, Minus, Plus, RotateCcw, Settings2, Sparkles } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { BigButton, GameHero, GlowBackdrop, OptionRow, RulesSheet, SaveToRankings, ScoreChips, Section, TimeBar, useCountdown, type Rule } from '../../components/games/party';
import { Button } from '../../components/ui/Button';
import { Avatar, Toggle } from '../../components/ui/misc';
import { FriendPicker } from '../../components/FriendPicker';
import { drawStopCategories, drawStopLetter, STOP_EASY_LETTERS } from '../../lib/partyGames';
import { storage } from '../../lib/storage';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';

interface Settings {
  players: string[];
  count: number;
  classic: boolean;
  seconds: number;
  hard: boolean;
}
const DEFAULTS: Settings = { players: [], count: 6, classic: false, seconds: 0, hard: false };
const KEY = 'dc:stop-settings';
const ACCENT = '#34d399';
const GRAD = '!from-[#10b981] !to-[#0ea5e9]';

const RULES: Rule[] = [
  { emoji: '📝', title: 'Papel y boli', text: 'Cada uno en su papel. El móvil saca una letra y las categorías.' },
  { emoji: '🔤', title: 'Todo con esa letra', text: 'Escribe una palabra por categoría que empiece por la letra. Con la M: Marta, Melón, Madrid…' },
  { emoji: '✋', title: '¡STOP!', text: 'El primero que lo rellena todo pulsa STOP (o grita). Todos sueltan el boli.' },
  { emoji: '🧮', title: 'Puntos', text: '10 si nadie más la ha puesto, 5 si alguien la repite, 0 si está vacía o no vale. Cada uno apunta su total.' },
];

type Phase = { t: 'setup' } | { t: 'roll' } | { t: 'write' } | { t: 'score' } | { t: 'end' };

export default function StopPage() {
  const navigate = useNavigate();
  const [s, setS] = useState<Settings>(() => ({ ...DEFAULTS, ...storage.get<Partial<Settings>>(KEY, {}) }));
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [letter, setLetter] = useState('A');
  const [used, setUsed] = useState<string[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [roundPts, setRoundPts] = useState<Record<string, number>>({});
  const [rules, setRules] = useState(false);
  useEffect(() => storage.set(KEY, s), [s]);

  const roll = () => {
    unlockAudio();
    const l = drawStopLetter(used, s.hard);
    setLetter(l);
    setUsed((u) => [...u, l]);
    setCats(drawStopCategories(s.count, s.classic));
    setRoundPts(Object.fromEntries(s.players.map((p) => [p, 0])));
    setPhase({ t: 'roll' });
  };

  const start = () => {
    setScores(Object.fromEntries(s.players.map((p) => [p, 0])));
    setUsed([]);
    roll();
  };

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <GlowBackdrop color={ACCENT} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <GameHeader
          title="Stop"
          subtitle={phase.t === 'setup' ? 'Una letra, mil categorías' : `Ronda ${used.length}`}
          onBack={() => {
            if (phase.t === 'setup') navigate('/juegos');
            else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
          }}
        />
        <AnimatePresence mode="wait">
          <motion.div key={phase.t} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && (
              <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <GameHero gradient="from-[#10b981] via-[#0ea5e9] to-[#1e3a8a]" title="Sale la letra. Boli en mano. ¡STOP!" emoji="✋" onRules={() => setRules(true)} />
                <Section title="Jugadores" hint={s.players.length < 2 ? 'Mínimo 2' : `${s.players.length} jugando`}>
                  <FriendPicker value={s.players} onChange={(players) => setS({ ...s, players })} />
                </Section>
                <Section title="Ajustes">
                  <div className="divide-y divide-line rounded-2xl border border-line bg-smoke/60 px-4">
                    <OptionRow
                      label="Categorías"
                      accent={ACCENT}
                      value={s.count}
                      onChange={(count) => setS({ ...s, count })}
                      options={[
                        { v: 5, label: '5' },
                        { v: 6, label: '6' },
                        { v: 8, label: '8' },
                      ]}
                    />
                    <OptionRow
                      label="Tiempo límite"
                      accent={ACCENT}
                      value={s.seconds}
                      onChange={(seconds) => setS({ ...s, seconds })}
                      options={[
                        { v: 0, label: 'Sin' },
                        { v: 60, label: '1′' },
                        { v: 90, label: '1′30' },
                        { v: 120, label: '2′' },
                      ]}
                    />
                    <Toggle label="📋 Categorías clásicas (siempre las mismas)" checked={s.classic} onChange={(classic) => setS({ ...s, classic })} />
                    <Toggle label="😈 Letras difíciles (K, Ñ, Q, W, X, Y, Z)" checked={s.hard} onChange={(hard) => setS({ ...s, hard })} />
                  </div>
                </Section>
                <div className="sticky bottom-0 mt-auto pt-6 pb-1">
                  <BigButton gradient={GRAD} disabled={s.players.length < 2} onClick={start} icon={<Sparkles className="size-6" />}>
                    {s.players.length < 2 ? 'Añade al menos 2' : 'Sacar letra'}
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'roll' && <LetterRoll letter={letter} hard={s.hard} onDone={() => setPhase({ t: 'write' })} />}

            {phase.t === 'write' && <WriteStep letter={letter} cats={cats} seconds={s.seconds} onStop={() => setPhase({ t: 'score' })} />}

            {phase.t === 'score' && (
              <ScoreStep
                letter={letter}
                players={s.players}
                max={cats.length * 10}
                pts={roundPts}
                onChange={setRoundPts}
                total={scores}
                onSave={(end) => {
                  const next = { ...scores };
                  for (const p of s.players) next[p] = (next[p] ?? 0) + (roundPts[p] ?? 0);
                  setScores(next);
                  if (end) setPhase({ t: 'end' });
                  else roll();
                }}
              />
            )}

            {phase.t === 'end' && <End scores={scores} rounds={used.length} onAgain={start} onSetup={() => setPhase({ t: 'setup' })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <RulesSheet open={rules} onClose={() => setRules(false)} rules={RULES} footer="Si hay dudas de si una palabra vale, decide la mayoría. Sin piedad." />
    </div>
  );
}

function LetterRoll({ letter, hard, onDone }: { letter: string; hard: boolean; onDone: () => void }) {
  const [shown, setShown] = useState('?');
  const [final, setFinal] = useState(false);
  useEffect(() => {
    const pool = hard ? [...STOP_EASY_LETTERS, 'K', 'Ñ', 'Q', 'W', 'X', 'Y', 'Z'] : STOP_EASY_LETTERS;
    let i = 0;
    let delay = 50;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      i++;
      if (delay > 320) {
        setShown(letter);
        setFinal(true);
        sounds.win();
        haptic('success');
        t = setTimeout(onDone, 1300);
        return;
      }
      setShown(pool[Math.floor(Math.random() * pool.length)]);
      sounds.tick();
      haptic('tick');
      delay *= 1.12;
      t = setTimeout(step, delay);
    };
    t = setTimeout(step, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex flex-1 flex-col items-center justify-center pb-24">
      <p className="text-sm font-bold tracking-wider text-mute uppercase">{final ? '¡La letra es…!' : 'Sorteando…'}</p>
      <motion.div
        key={shown}
        initial={{ y: -20, opacity: 0.4 }}
        animate={final ? { y: 0, opacity: 1, scale: [1, 1.25, 1], rotate: [0, -6, 6, 0] } : { y: 0, opacity: 1 }}
        transition={{ duration: final ? 0.6 : 0.08 }}
        className={`mt-4 grid size-56 place-items-center rounded-[3rem] font-display text-[150px] leading-none font-extrabold ${final ? 'bg-gradient-to-br from-[#10b981] to-[#0ea5e9] shadow-[0_30px_80px_-20px_rgba(16,185,129,0.8)]' : 'bg-smoke'}`}
      >
        {shown}
      </motion.div>
    </div>
  );
}

function WriteStep({ letter, cats, seconds, onStop }: { letter: string; cats: string[]; seconds: number; onStop: () => void }) {
  const [stopped, setStopped] = useState(false);
  const stoppedRef = useRef(false);
  const stop = () => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    setStopped(true);
    sounds.stop();
    haptic('heavy');
    if ('vibrate' in navigator) navigator.vibrate?.([200, 60, 200]);
    setTimeout(onStop, 1400);
  };
  const timer = useCountdown(seconds || 1, seconds > 0 && !stopped, stop, 10);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {stopped && (
        <motion.div initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} className="fixed inset-0 z-50 grid place-items-center bg-[#ef4444]">
          <p className="font-display text-[120px] leading-none font-extrabold tracking-tight">STOP</p>
        </motion.div>
      )}
      <div className="flex items-center gap-4">
        <div className="grid size-24 shrink-0 place-items-center rounded-[1.75rem] bg-gradient-to-br from-[#10b981] to-[#0ea5e9] font-display text-7xl font-extrabold">{letter}</div>
        <p className="text-[15px] text-soft">
          Todo empieza por <b className="text-white">{letter}</b>. ¡A escribir!
        </p>
      </div>
      {seconds > 0 && (
        <div className="mt-4">
          <TimeBar left={timer.left} total={seconds} color={ACCENT} />
        </div>
      )}
      <div className="mt-4 grid flex-1 grid-cols-2 content-start gap-2">
        {cats.map((c, i) => (
          <motion.div key={c} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-2xl border border-line bg-smoke/70 px-3 py-3 font-display text-lg leading-tight font-extrabold">
            {c}
          </motion.div>
        ))}
      </div>
      <motion.button whileTap={{ scale: 0.95 }} onClick={stop} className="mt-4 flex h-28 w-full items-center justify-center gap-3 rounded-[2rem] bg-[#ef4444] font-display text-5xl font-extrabold shadow-[0_20px_50px_-12px_rgba(239,68,68,0.8)]">
        <Hand className="size-11" strokeWidth={2.5} /> ¡STOP!
      </motion.button>
    </div>
  );
}

function ScoreStep({ letter, players, max, pts, onChange, total, onSave }: { letter: string; players: string[]; max: number; pts: Record<string, number>; onChange: (p: Record<string, number>) => void; total: Record<string, number>; onSave: (end: boolean) => void }) {
  const set = (p: string, v: number) => {
    haptic('tick');
    onChange({ ...pts, [p]: Math.max(0, Math.min(max, v)) });
  };
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="py-2 text-center">
        <p className="font-display text-2xl font-extrabold">Recuento de la {letter}</p>
        <p className="mt-1 text-xs text-mute">10 única · 5 repetida · 0 vacía. Cada uno suma su papel (máx. {max}).</p>
      </div>
      <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
        {players.map((p) => (
          <div key={p} className="rounded-2xl border border-line bg-smoke/70 p-3">
            <div className="flex items-center gap-3">
              <Avatar name={p} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{p}</p>
                <p className="text-xs text-mute">Total: {(total[p] ?? 0) + (pts[p] ?? 0)}</p>
              </div>
              <button aria-label="Menos 5" onClick={() => set(p, (pts[p] ?? 0) - 5)} className="grid size-10 place-items-center rounded-xl bg-ash active:scale-90">
                <Minus className="size-4" />
              </button>
              <span className="w-12 text-center font-display text-3xl font-extrabold text-[#34d399]">{pts[p] ?? 0}</span>
              <button aria-label="Más 5" onClick={() => set(p, (pts[p] ?? 0) + 5)} className="grid size-10 place-items-center rounded-xl bg-ash active:scale-90">
                <Plus className="size-4" />
              </button>
            </div>
            <div className="mt-2 flex gap-1.5">
              <button onClick={() => set(p, (pts[p] ?? 0) + 10)} className="h-8 flex-1 rounded-full bg-[#34d399]/15 text-xs font-extrabold text-[#34d399] active:scale-95">
                +10 única
              </button>
              <button onClick={() => set(p, (pts[p] ?? 0) + 5)} className="h-8 flex-1 rounded-full bg-white/10 text-xs font-extrabold text-soft active:scale-95">
                +5 repe
              </button>
              <button onClick={() => set(p, 0)} className="h-8 rounded-full bg-white/5 px-3 text-xs font-bold text-mute active:scale-95">
                A cero
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-[1fr_1.4fr] gap-2">
        <Button variant="secondary" size="lg" onClick={() => onSave(true)}>
          Terminar
        </Button>
        <BigButton gradient={GRAD} className="!h-14 !text-base" onClick={() => onSave(false)} icon={<Sparkles className="size-5" />}>
          Siguiente letra
        </BigButton>
      </div>
    </div>
  );
}

function End({ scores, rounds, onAgain, onSetup }: { scores: Record<string, number>; rounds: number; onAgain: () => void; onSetup: () => void }) {
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  useEffect(() => {
    celebrate();
    sounds.win();
    haptic('success');
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="text-8xl">✍️</span>
        <h2 className="mt-3 font-display text-[42px] leading-[0.95] font-extrabold tracking-tight text-[#34d399]">{best ? `¡${best[0]} gana!` : '¡Fin!'}</h2>
        <p className="mt-1 text-soft">
          {rounds} {rounds === 1 ? 'letra' : 'letras'}
        </p>
        <div className="mt-6 w-full max-w-sm">
          <ScoreChips scores={scores} />
        </div>
      </div>
      <div className="grid gap-2">
        <BigButton gradient={GRAD} onClick={onAgain} icon={<RotateCcw className="size-6" />}>
          Otra partida
        </BigButton>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Ajustes
          </Button>
          <SaveToRankings game="Stop" emoji="✋" scores={scores} note={`${rounds} letras`} />
        </div>
      </div>
    </div>
  );
}
