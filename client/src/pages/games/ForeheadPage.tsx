import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Play, RotateCcw, Settings2, SkipForward, X } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { BigButton, GameHero, GlowBackdrop, OptionRow, PassPhone, RulesSheet, SaveToRankings, ScoreChips, Section, TimeBar, useCountdown, type Rule } from '../../components/games/party';
import { Button } from '../../components/ui/Button';
import { Toggle } from '../../components/ui/misc';
import { FriendPicker } from '../../components/FriendPicker';
import { CATEGORIES } from '../../lib/impostor';
import { drawFresh } from '../../lib/partyGames';
import { storage } from '../../lib/storage';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';

interface Settings {
  players: string[];
  categories: string[];
  seconds: number;
  tilt: boolean;
}
const DEFAULTS: Settings = { players: [], categories: ['pena', 'famosos', 'cine', 'animales', 'zaragoza'], seconds: 60, tilt: true };
const KEY = 'dc:forehead-settings';
const ACCENT = '#22d3ee';
const GRAD = '!from-[#06b6d4] !to-[#6366f1]';

const RULES: Rule[] = [
  { emoji: '📱', title: 'Móvil a la frente', text: 'En vertical, con la pantalla mirando al grupo. Tú no ves la palabra; los demás sí.' },
  { emoji: '🗣️', title: 'Te dan pistas', text: 'Describen, imitan o cantan, pero sin decir la palabra.' },
  { emoji: '⬇️', title: 'Acierto: móvil hacia abajo', text: 'Inclina la pantalla hacia el suelo. Si te atascas, hacia el techo para pasar.' },
  { emoji: '⏱️', title: 'Contra el reloj', text: 'Cuantas más aciertes antes de que acabe el tiempo, mejor. Luego le toca al siguiente.' },
];

type Result = { word: string; ok: boolean };
type Phase = { t: 'setup' } | { t: 'pass'; i: number } | { t: 'count'; i: number } | { t: 'play'; i: number } | { t: 'turn'; i: number } | { t: 'end' };

type OrientationPermission = { requestPermission?: () => Promise<'granted' | 'denied'> };

async function askTiltPermission(): Promise<boolean> {
  const DOE = (typeof window !== 'undefined' ? window.DeviceOrientationEvent : undefined) as unknown as OrientationPermission | undefined;
  if (!DOE) return false;
  if (typeof DOE.requestPermission === 'function') {
    try {
      return (await DOE.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

export default function ForeheadPage() {
  const navigate = useNavigate();
  const [s, setS] = useState<Settings>(() => ({ ...DEFAULTS, ...storage.get<Partial<Settings>>(KEY, {}) }));
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [scores, setScores] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Result[]>([]);
  const [tiltOk, setTiltOk] = useState(false);
  const [rules, setRules] = useState(false);
  useEffect(() => storage.set(KEY, s), [s]);

  const words = CATEGORIES.filter((c) => s.categories.includes(c.key)).flatMap((c) => c.words.map((w) => w.word));

  const start = () => {
    unlockAudio();
    setScores(Object.fromEntries(s.players.map((p) => [p, 0])));
    setPhase({ t: 'pass', i: 0 });
  };

  const endTurn = (i: number, res: Result[]) => {
    setResults(res);
    setPhase({ t: 'turn', i });
  };

  const commitTurn = (i: number) => {
    const p = s.players[i];
    setScores((sc) => ({ ...sc, [p]: (sc[p] ?? 0) + results.filter((r) => r.ok).length }));
    if (i + 1 < s.players.length) setPhase({ t: 'pass', i: i + 1 });
    else setPhase({ t: 'end' });
  };

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <GlowBackdrop color={ACCENT} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        {phase.t !== 'play' && phase.t !== 'count' && (
          <GameHeader
            title="En la frente"
            subtitle={phase.t === 'setup' ? 'Adivina lo que llevas en la frente' : `Turno ${'i' in phase ? phase.i + 1 : s.players.length} de ${s.players.length}`}
            onBack={() => {
              if (phase.t === 'setup') navigate('/juegos');
              else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
            }}
          />
        )}
        <AnimatePresence mode="wait">
          <motion.div key={phase.t + ('i' in phase ? phase.i : '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && (
              <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <GameHero gradient="from-[#06b6d4] via-[#3b82f6] to-[#4c1d95]" title="Todos lo saben menos tú." emoji="🤯" onRules={() => setRules(true)} />
                <Section title="Jugadores" hint={s.players.length < 1 ? 'Al menos 1' : `${s.players.length} turnos`}>
                  <FriendPicker value={s.players} onChange={(players) => setS({ ...s, players })} />
                </Section>
                <Section title="Mazos" hint={`${words.length} palabras`}>
                  <div className="grid grid-cols-2 gap-2">
                    {CATEGORIES.map((c) => {
                      const on = s.categories.includes(c.key);
                      return (
                        <motion.button
                          key={c.key}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => {
                            haptic('tick');
                            const next = on ? s.categories.filter((k) => k !== c.key) : [...s.categories, c.key];
                            if (next.length) setS({ ...s, categories: next });
                          }}
                          className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-colors ${on ? 'border-[#22d3ee] bg-[#22d3ee]/15' : 'border-line bg-smoke/60'}`}
                        >
                          <span className="text-2xl">{c.emoji}</span>
                          <span className={`min-w-0 flex-1 truncate text-sm font-bold ${on ? 'text-white' : 'text-soft'}`}>{c.label}</span>
                          {on && <Check className="size-4 shrink-0 text-[#22d3ee]" strokeWidth={3} />}
                        </motion.button>
                      );
                    })}
                  </div>
                </Section>
                <Section title="Ajustes">
                  <div className="divide-y divide-line rounded-2xl border border-line bg-smoke/60 px-4">
                    <OptionRow
                      label="Tiempo por turno"
                      accent={ACCENT}
                      value={s.seconds}
                      onChange={(seconds) => setS({ ...s, seconds })}
                      options={[
                        { v: 30, label: '30s' },
                        { v: 60, label: '60s' },
                        { v: 90, label: '90s' },
                      ]}
                    />
                    <Toggle label="📐 Inclinar el móvil para acertar o pasar" checked={s.tilt} onChange={(tilt) => setS({ ...s, tilt })} />
                  </div>
                  <p className="mt-2 text-xs text-mute">Si la inclinación no va bien en tu móvil, desactívala: saldrán botones para que los toque el grupo.</p>
                </Section>
                <div className="sticky bottom-0 mt-auto pt-6 pb-1">
                  <BigButton gradient={GRAD} disabled={!s.players.length} onClick={start} icon={<Play className="size-6" />}>
                    {s.players.length ? 'Empezar' : 'Añade jugadores'}
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'pass' && (
              <PassPhone
                name={s.players[phase.i]}
                color={ACCENT}
                title={<>Le toca a {s.players[phase.i]}</>}
                text="Ponte el móvil en la frente, en vertical y con la pantalla hacia el grupo. ¡Sin mirar!"
                cta="¡Estoy listo!"
                onReady={async () => {
                  unlockAudio();
                  if (s.tilt) setTiltOk(await askTiltPermission());
                  setPhase({ t: 'count', i: phase.i });
                }}
              />
            )}

            {phase.t === 'count' && <Countdown onDone={() => setPhase({ t: 'play', i: phase.i })} />}

            {phase.t === 'play' && <PlayTurn words={words} seconds={s.seconds} tilt={s.tilt && tiltOk} onEnd={(res) => endTurn(phase.i, res)} />}

            {phase.t === 'turn' && (
              <TurnSummary
                name={s.players[phase.i]}
                results={results}
                onToggle={(k) => setResults((r) => r.map((x, j) => (j === k ? { ...x, ok: !x.ok } : x)))}
                last={phase.i + 1 >= s.players.length}
                onNext={() => commitTurn(phase.i)}
              />
            )}

            {phase.t === 'end' && (
              <End
                scores={scores}
                onAgain={() => setPhase({ t: 'pass', i: 0 })}
                onSetup={() => setPhase({ t: 'setup' })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <RulesSheet open={rules} onClose={() => setRules(false)} rules={RULES} footer="Cada acierto es un punto. «Otra ronda» suma a lo que ya llevabais." />
    </div>
  );
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    sounds.beep();
    const id = setInterval(() => {
      setN((x) => {
        if (x <= 1) {
          clearInterval(id);
          setTimeout(onDone, 0);
          return 0;
        }
        sounds.beep(x === 2);
        haptic('tick');
        return x - 1;
      });
    }, 900);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex flex-1 items-center justify-center bg-[#0891b2]">
      <AnimatePresence mode="popLayout">
        <motion.span key={n} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} className="font-display text-[180px] leading-none font-extrabold">
          {n || '¡YA!'}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function PlayTurn({ words, seconds, tilt, onEnd }: { words: string[]; seconds: number; tilt: boolean; onEnd: (r: Result[]) => void }) {
  const [word, setWord] = useState(() => drawFresh(words, (w) => w, 'dc:forehead-recent')[0]);
  const [flash, setFlash] = useState<null | 'ok' | 'pass'>(null);
  const res = useRef<Result[]>([]);
  const armed = useRef(false);
  const busy = useRef(false);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onEnd(res.current);
  };
  const { left } = useCountdown(seconds, true, finish);

  const mark = (ok: boolean) => {
    if (busy.current || done.current) return;
    busy.current = true;
    res.current = [...res.current, { word, ok }];
    setFlash(ok ? 'ok' : 'pass');
    if (ok) {
      sounds.like();
      haptic('success');
    } else {
      sounds.nope();
      haptic('warning');
    }
    setTimeout(() => {
      setWord(drawFresh(words, (w) => w, 'dc:forehead-recent')[0]);
      setFlash(null);
      busy.current = false;
    }, 750);
  };
  const markRef = useRef(mark);
  markRef.current = mark;

  useEffect(() => {
    if (!tilt) return;
    // beta ≈ 90 con el móvil vertical; hacia 180 = pantalla al suelo; hacia 0 = pantalla al techo.
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null) return;
      const b = e.beta;
      const down = b > 140 || b < -140;
      const up = b > -40 && b < 40;
      const neutral = b > 60 && b < 120;
      if (neutral) armed.current = true;
      else if (armed.current && (down || up)) {
        armed.current = false;
        markRef.current(down);
      }
    };
    window.addEventListener('deviceorientation', onTilt);
    return () => window.removeEventListener('deviceorientation', onTilt);
  }, [tilt]);

  const bg = flash === 'ok' ? 'bg-[#16a34a]' : flash === 'pass' ? 'bg-[#ea580c]' : 'bg-[#0e7490]';
  return (
    <div className={`fixed inset-0 z-40 flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] transition-colors duration-200 ${bg}`}>
      <TimeBar left={left} total={seconds} color="#fff" />
      <div className="flex flex-1 items-center justify-center text-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={flash ?? word}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.2, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="font-display text-[clamp(44px,15vw,84px)] leading-[0.95] font-extrabold tracking-tight break-words"
          >
            {flash === 'ok' ? '¡SÍ! ✅' : flash === 'pass' ? 'Paso ⏭️' : word}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => mark(false)} className="flex h-20 items-center justify-center gap-2 rounded-3xl bg-black/25 text-xl font-extrabold active:scale-95">
          <SkipForward className="size-6" /> Pasar
        </button>
        <button onClick={() => mark(true)} className="flex h-20 items-center justify-center gap-2 rounded-3xl bg-white text-xl font-extrabold text-ink active:scale-95">
          <Check className="size-7" strokeWidth={3} /> Acierto
        </button>
      </div>
      <p className="mt-2 text-center text-xs font-semibold text-white/60">{tilt ? '⬇️ Pantalla al suelo: acierto · ⬆️ al techo: pasar' : 'El grupo toca los botones'}</p>
    </div>
  );
}

function TurnSummary({ name, results, onToggle, onNext, last }: { name: string; results: Result[]; onToggle: (i: number) => void; onNext: () => void; last: boolean }) {
  const hits = results.filter((r) => r.ok).length;
  useEffect(() => {
    sounds.win();
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="py-4 text-center">
        <p className="text-sm font-semibold text-mute">{name} ha acertado</p>
        <p className="font-display text-8xl leading-none font-extrabold text-[#22d3ee]">{hits}</p>
        <p className="mt-1 text-xs text-mute">Toca una palabra para corregirla si el móvil se ha liado</p>
      </div>
      <div className="flex-1 space-y-1.5 overflow-y-auto">
        {results.map((r, i) => (
          <button key={i} onClick={() => (haptic('tick'), onToggle(i))} className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-bold ${r.ok ? 'bg-mint/15 text-white' : 'bg-smoke text-mute line-through'}`}>
            {r.word}
            {r.ok ? <Check className="size-5 text-mint" strokeWidth={3} /> : <X className="size-5" />}
          </button>
        ))}
        {!results.length && <p className="py-6 text-center text-mute">Ni una. Ha sido un turno… tranquilo 😅</p>}
      </div>
      <BigButton gradient={GRAD} className="mt-4" onClick={onNext}>
        {last ? 'Ver resultados' : 'Siguiente jugador'}
      </BigButton>
    </div>
  );
}

function End({ scores, onAgain, onSetup }: { scores: Record<string, number>; onAgain: () => void; onSetup: () => void }) {
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  useEffect(() => {
    celebrate();
    sounds.win();
    haptic('success');
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="text-8xl">🏆</span>
        <h2 className="mt-3 font-display text-[42px] leading-[0.95] font-extrabold tracking-tight text-[#22d3ee]">{best ? `¡${best[0]} arrasa!` : '¡Fin!'}</h2>
        <p className="mt-1 text-soft">{best ? `${best[1]} aciertos` : ''}</p>
        <div className="mt-6 w-full max-w-sm">
          <ScoreChips scores={scores} />
        </div>
      </div>
      <div className="grid gap-2">
        <BigButton gradient={GRAD} onClick={onAgain} icon={<RotateCcw className="size-6" />}>
          Otra ronda (suma puntos)
        </BigButton>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Ajustes
          </Button>
          <SaveToRankings game="En la frente" emoji="🤯" scores={scores} note={best ? `Mejor: ${best[0]} (${best[1]})` : ''} />
        </div>
      </div>
    </div>
  );
}
