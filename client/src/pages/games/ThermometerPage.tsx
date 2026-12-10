import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, RotateCcw, Settings2, Shuffle, Thermometer } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { BigButton, GameHero, GlowBackdrop, OptionRow, PassPhone, RulesSheet, SaveToRankings, ScoreChips, Section, type Rule } from '../../components/games/party';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/misc';
import { FriendPicker } from '../../components/FriendPicker';
import { drawSpectrum, THERMO_BANDS, thermoPoints, thermoTarget } from '../../lib/partyGames';
import { storage } from '../../lib/storage';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';

interface Settings {
  players: string[];
  rounds: number;
}
const DEFAULTS: Settings = { players: [], rounds: 1 };
const KEY = 'dc:thermo-settings';
const ACCENT = '#facc15';
const GRAD = '!from-[#facc15] !to-[#f43f5e]';

const RULES: Rule[] = [
  { emoji: '🌡️', title: 'Un termómetro con dos extremos', text: 'Por ejemplo «Cutre ↔ Pijo». El móvil esconde un punto secreto en algún sitio.' },
  { emoji: '🤫', title: 'Uno ve dónde está', text: 'Le pasáis el móvil, mira el punto y dice UNA pista en voz alta. Si el punto está muy a la derecha: «cenar en el Ritz».' },
  { emoji: '🗣️', title: 'El resto debate', text: 'Movéis la aguja hasta donde creéis que está. Aquí se discute de verdad.' },
  { emoji: '🎯', title: 'Cuanto más cerca, más puntos', text: 'En el centro 4, cerca 3, rozando 2. Los puntos son para quien dio la pista.' },
];

const BAND_COLORS = ['#f43f5e', '#fb923c', '#facc15'];

type Phase = { t: 'setup' } | { t: 'pass'; turn: number } | { t: 'secret'; turn: number } | { t: 'guess'; turn: number } | { t: 'reveal'; turn: number; pts: number } | { t: 'end' };

interface Round {
  spectrum: [string, string];
  target: number;
}

export default function ThermometerPage() {
  const navigate = useNavigate();
  const [s, setS] = useState<Settings>(() => ({ ...DEFAULTS, ...storage.get<Partial<Settings>>(KEY, {}) }));
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [round, setRound] = useState<Round | null>(null);
  const [guess, setGuess] = useState(50);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [team, setTeam] = useState(0);
  const [rules, setRules] = useState(false);
  useEffect(() => storage.set(KEY, s), [s]);

  const totalTurns = s.players.length * s.rounds;
  const giver = (turn: number) => s.players[turn % s.players.length];

  const newRound = (turn: number) => {
    setRound({ spectrum: drawSpectrum(), target: thermoTarget() });
    setGuess(50);
    setPhase({ t: 'pass', turn });
  };

  const start = () => {
    unlockAudio();
    setScores(Object.fromEntries(s.players.map((p) => [p, 0])));
    setTeam(0);
    newRound(0);
  };

  const reveal = (turn: number) => {
    if (!round) return;
    const pts = thermoPoints(round.target, guess);
    setScores((sc) => ({ ...sc, [giver(turn)]: (sc[giver(turn)] ?? 0) + pts }));
    setTeam((t) => t + pts);
    setPhase({ t: 'reveal', turn, pts });
  };

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <GlowBackdrop color={ACCENT} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <GameHeader
          title="El Termómetro"
          subtitle={phase.t === 'setup' ? 'Afinad entre los dos extremos' : 'turn' in phase ? `Ronda ${phase.turn + 1} de ${totalTurns} · ${team} pts del grupo` : `${team} pts del grupo`}
          onBack={() => {
            if (phase.t === 'setup') navigate('/juegos');
            else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
          }}
        />
        <AnimatePresence mode="wait">
          <motion.div key={phase.t + ('turn' in phase ? phase.turn : '')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && (
              <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <GameHero gradient="from-[#facc15] via-[#fb923c] to-[#be123c]" title="Una pista. Un punto secreto. Mucho debate." emoji="🌡️" onRules={() => setRules(true)} />
                <Section title="Jugadores" hint={s.players.length < 2 ? 'Mínimo 2' : `${totalTurns} rondas`}>
                  <FriendPicker value={s.players} onChange={(players) => setS({ ...s, players })} />
                </Section>
                <Section title="Ajustes">
                  <div className="rounded-2xl border border-line bg-smoke/60 px-4">
                    <OptionRow
                      label="Pistas por persona"
                      accent={ACCENT}
                      value={s.rounds}
                      onChange={(rounds) => setS({ ...s, rounds })}
                      options={[
                        { v: 1, label: '1' },
                        { v: 2, label: '2' },
                        { v: 3, label: '3' },
                      ]}
                    />
                  </div>
                </Section>
                <div className="sticky bottom-0 mt-auto pt-6 pb-1">
                  <BigButton gradient={GRAD} disabled={s.players.length < 2} onClick={start} icon={<Thermometer className="size-6" />}>
                    {s.players.length < 2 ? 'Añade al menos 2' : 'Empezar'}
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'pass' && (
              <PassPhone
                name={giver(phase.turn)}
                color={ACCENT}
                title={<>Pásale el móvil a {giver(phase.turn)}</>}
                text="Va a ver dónde está el punto secreto. Los demás, ¡no miréis!"
                cta={`Soy ${giver(phase.turn)}`}
                onReady={() => setPhase({ t: 'secret', turn: phase.turn })}
              />
            )}

            {phase.t === 'secret' && round && (
              <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <p className="mt-2 text-center text-sm font-semibold text-mute">Solo para {giver(phase.turn)} 🤫</p>
                <Dial spectrum={round.spectrum} target={round.target} showTarget />
                <div className="rounded-2xl bg-smoke p-4 text-center text-[15px] text-soft">
                  Piensa en algo que esté justo ahí entre <b className="text-white">{round.spectrum[0]}</b> y <b className="text-white">{round.spectrum[1]}</b>, y dilo en voz alta.
                </div>
                <div className="mt-auto grid gap-2 pt-4">
                  <BigButton gradient={GRAD} onClick={() => (haptic('heavy'), setPhase({ t: 'guess', turn: phase.turn }))} icon={<EyeOff className="size-6" />}>
                    Ocultar y pasar al grupo
                  </BigButton>
                  <Button variant="ghost" icon={<Shuffle className="size-4" />} onClick={() => setRound({ spectrum: drawSpectrum(), target: thermoTarget() })}>
                    Otro termómetro
                  </Button>
                </div>
              </div>
            )}

            {phase.t === 'guess' && round && (
              <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <p className="mt-2 text-center text-sm font-semibold text-mute">
                  Pista de {giver(phase.turn)} · arrastrad la aguja
                </p>
                <Dial spectrum={round.spectrum} guess={guess} onGuess={setGuess} />
                <div className="mt-auto pt-4">
                  <BigButton gradient={GRAD} onClick={() => reveal(phase.turn)} icon={<Eye className="size-6" />}>
                    ¡Revelar!
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'reveal' && round && (
              <RevealStep
                round={round}
                guess={guess}
                pts={phase.pts}
                giver={giver(phase.turn)}
                last={phase.turn + 1 >= totalTurns}
                onNext={() => (phase.turn + 1 >= totalTurns ? setPhase({ t: 'end' }) : newRound(phase.turn + 1))}
              />
            )}

            {phase.t === 'end' && <End scores={scores} team={team} turns={totalTurns} onAgain={start} onSetup={() => setPhase({ t: 'setup' })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <RulesSheet open={rules} onClose={() => setRules(false)} rules={RULES} footer="Además de los puntos de cada uno, se suma la puntuación del grupo: a ver si batís vuestro récord." />
    </div>
  );
}

// ---------------------------------------------------------------------------
// El dial: semicírculo 0 (izquierda) → 100 (derecha)
// ---------------------------------------------------------------------------
const W = 320;
const CX = W / 2;
const CY = 175;
const R = 150;

const toAngle = (v: number) => Math.PI * (1 - v / 100); // 0 → π (izq), 100 → 0 (dcha)
const pt = (v: number, r = R) => [CX + r * Math.cos(toAngle(v)), CY - r * Math.sin(toAngle(v))] as const;

function wedge(from: number, to: number) {
  const a = Math.max(0, from);
  const b = Math.min(100, to);
  const [x1, y1] = pt(a);
  const [x2, y2] = pt(b);
  return `M ${CX} ${CY} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`;
}

function Dial({ spectrum, target, showTarget, guess, onGuess, revealed }: { spectrum: [string, string]; target?: number; showTarget?: boolean; guess?: number; onGuess?: (v: number) => void; revealed?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const last = useRef(-1);

  const fromEvent = (e: React.PointerEvent) => {
    const svg = ref.current;
    if (!svg || !onGuess) return;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * (CY + 20);
    const ang = Math.atan2(Math.max(0, CY - y), x - CX);
    const v = Math.round(Math.min(100, Math.max(0, 100 * (1 - ang / Math.PI))));
    if (v !== last.current && v % 5 === 0) haptic('tick');
    last.current = v;
    onGuess(v);
  };

  return (
    <div className="my-4">
      <div className="mb-2 flex items-end justify-between gap-3">
        <span className="max-w-[45%] rounded-2xl bg-[#3b82f6]/20 px-3 py-2 font-display text-lg leading-tight font-extrabold text-[#93c5fd]">⬅ {spectrum[0]}</span>
        <span className="max-w-[45%] rounded-2xl bg-[#f43f5e]/20 px-3 py-2 text-right font-display text-lg leading-tight font-extrabold text-[#fda4af]">{spectrum[1]} ➡</span>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${CY + 20}`}
        className={`w-full touch-none select-none ${onGuess ? 'cursor-grab' : ''}`}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          fromEvent(e);
        }}
        onPointerMove={(e) => e.buttons && fromEvent(e)}
      >
        <defs>
          <linearGradient id="thermo-grad" x1="0" x2="1">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <path d={wedge(0, 100)} fill="url(#thermo-grad)" opacity={0.22} />
        {Array.from({ length: 21 }, (_, i) => {
          const [x1, y1] = pt(i * 5, R);
          const [x2, y2] = pt(i * 5, R - (i % 2 ? 8 : 14));
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgb(255 255 255 / 0.35)" strokeWidth={2} />;
        })}
        {target != null && (showTarget || revealed) && (
          <motion.g initial={revealed ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: revealed ? 0.15 : 0 }}>
            {[...THERMO_BANDS].reverse().map((b, i) => (
              <path key={b.points} d={wedge(target - b.within, target + b.within)} fill={BAND_COLORS[THERMO_BANDS.length - 1 - i]} />
            ))}
            {THERMO_BANDS.map((b, i) => {
              const off = i === 0 ? 0 : (THERMO_BANDS[i - 1].within + b.within) / 2;
              return [-1, 1].map((side) => {
                const v = target + side * off;
                if (v < 1 || v > 99 || (i === 0 && side === 1)) return null;
                const [x, y] = pt(v, R - 24);
                return (
                  <text key={`${b.points}${side}`} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="#0b0b0f" fontWeight={800} fontSize={15}>
                    {b.points}
                  </text>
                );
              });
            })}
          </motion.g>
        )}
        {guess != null && (() => {
          const [x, y] = pt(guess, R - 6);
          return (
            <g>
              <line x1={CX} y1={CY} x2={x} y2={y} stroke="#fff" strokeWidth={6} strokeLinecap="round" />
              <circle cx={x} cy={y} r={10} fill="#fff" />
            </g>
          );
        })()}
        <circle cx={CX} cy={CY} r={16} fill="#fff" />
        <circle cx={CX} cy={CY} r={7} fill="#0b0b0f" />
      </svg>
    </div>
  );
}

function RevealStep({ round, guess, pts, giver, last, onNext }: { round: Round; guess: number; pts: number; giver: string; last: boolean; onNext: () => void }) {
  useEffect(() => {
    if (pts >= 3) {
      sounds.win();
      haptic('success');
      if (pts === 4) celebrate();
    } else if (pts) sounds.like();
    else {
      sounds.nope();
      haptic('warning');
    }
  }, [pts]);
  const msg = ['Ni frío ni caliente… ni cerca 🥶', '', 'Rozando 👌', '¡Muy cerca! 🔥', '¡EN EL CLAVO! 🎯'][pts];
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <Dial spectrum={round.spectrum} target={round.target} revealed guess={guess} />
      <div className="text-center">
        <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.3 }} className="font-display text-7xl leading-none font-extrabold text-sun">
          +{pts}
        </motion.p>
        <p className="mt-2 font-display text-2xl font-extrabold">{msg}</p>
        <p className="mt-2 flex items-center justify-center gap-2 text-sm text-soft">
          Para <Avatar name={giver} size={22} /> {giver}
        </p>
      </div>
      <div className="mt-auto pt-4">
        <BigButton gradient={GRAD} onClick={onNext}>
          {last ? 'Ver resultados' : 'Siguiente'}
        </BigButton>
      </div>
    </div>
  );
}

function End({ scores, team, turns, onAgain, onSetup }: { scores: Record<string, number>; team: number; turns: number; onAgain: () => void; onSetup: () => void }) {
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const pct = turns ? team / (turns * 4) : 0;
  const verdict = pct >= 0.75 ? 'Telepatía nivel dios 🧠' : pct >= 0.5 ? 'Muy buena sintonía 🔥' : pct >= 0.3 ? 'Se puede mejorar 😅' : '¿Os conocéis de algo? 🥶';
  const record = Math.max(team, storage.get<number>('dc:thermo-record', 0));
  useEffect(() => {
    storage.set('dc:thermo-record', record);
    celebrate();
    sounds.win();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="text-7xl">🌡️</span>
        <p className="mt-3 text-sm font-bold tracking-wider text-mute uppercase">Puntos del grupo</p>
        <p className="font-display text-8xl leading-none font-extrabold text-sun">{team}</p>
        <p className="mt-1 font-display text-xl font-extrabold">{verdict}</p>
        <p className="mt-1 text-xs text-mute">Récord en este móvil: {record}</p>
        {best && (
          <div className="mt-6 w-full max-w-sm">
            <p className="mb-2 text-xs font-bold tracking-wider text-mute uppercase">Mejores pistas</p>
            <ScoreChips scores={scores} />
          </div>
        )}
      </div>
      <div className="grid gap-2">
        <BigButton gradient={GRAD} onClick={onAgain} icon={<RotateCcw className="size-6" />}>
          Otra partida
        </BigButton>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Ajustes
          </Button>
          <SaveToRankings game="El Termómetro" emoji="🌡️" scores={scores} note={`Grupo: ${team} pts`} />
        </div>
      </div>
    </div>
  );
}
