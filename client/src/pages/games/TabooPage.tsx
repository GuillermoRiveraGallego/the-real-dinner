import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, Check, Play, RotateCcw, Settings2, Shuffle, SkipForward } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { BigButton, GameHero, GlowBackdrop, OptionRow, RulesSheet, SaveToRankings, Section, TimeBar, useCountdown, type Rule } from '../../components/games/party';
import { Button } from '../../components/ui/Button';
import { Avatar, Toggle } from '../../components/ui/misc';
import { FriendPicker } from '../../components/FriendPicker';
import { drawTaboo, splitTeams, type TabooCard } from '../../lib/partyGames';
import { storage } from '../../lib/storage';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';

interface Settings {
  players: string[];
  teams: [string[], string[]];
  seconds: number;
  laps: number;
  passPenalty: boolean;
}
const DEFAULTS: Settings = { players: [], teams: [[], []], seconds: 60, laps: 1, passPenalty: false };
const KEY = 'dc:taboo-settings';
const ACCENT = '#a855f7';
const GRAD = '!from-[#a855f7] !to-[#ec4899]';
const TEAM = [
  { name: 'Equipo Rojo', emoji: '🔴', color: '#f43f5e' },
  { name: 'Equipo Azul', emoji: '🔵', color: '#3b82f6' },
];

const RULES: Rule[] = [
  { emoji: '👥', title: 'Dos equipos', text: 'Por turnos, uno de cada equipo coge el móvil y describe palabras a los suyos.' },
  { emoji: '🚫', title: 'Sin decir las prohibidas', text: 'Debajo de cada palabra hay 4 que no puedes decir (ni la propia palabra, ni gestos).' },
  { emoji: '👀', title: 'El otro equipo vigila', text: 'Alguien del equipo contrario mira la pantalla. Si dices una prohibida, pulsa 🚫 y restáis un punto.' },
  { emoji: '⏱️', title: 'Contra el reloj', text: 'Acierto +1. Puedes pasar si te atascas. Al acabar la partida, gana el equipo con más puntos.' },
];

type Turn = { team: 0 | 1; describer: string };
type Phase = { t: 'setup' } | { t: 'pass'; k: number } | { t: 'play'; k: number } | { t: 'turn'; k: number; delta: number; log: Log[] } | { t: 'end' };
type Log = { word: string; r: 'ok' | 'pass' | 'foul' };

/** Orden de turnos: alterna equipos y rota quién describe dentro de cada uno. */
function schedule(teams: [string[], string[]], laps: number): Turn[] {
  const n = Math.max(teams[0].length, teams[1].length) * laps;
  const out: Turn[] = [];
  for (let i = 0; i < n; i++) {
    for (const t of [0, 1] as const) out.push({ team: t, describer: teams[t][i % teams[t].length] });
  }
  return out;
}

export default function TabooPage() {
  const navigate = useNavigate();
  const [s, setS] = useState<Settings>(() => ({ ...DEFAULTS, ...storage.get<Partial<Settings>>(KEY, {}) }));
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [turns, setTurns] = useState<Turn[]>([]);
  const [points, setPoints] = useState<[number, number]>([0, 0]);
  const [rules, setRules] = useState(false);
  useEffect(() => storage.set(KEY, s), [s]);

  // Mantén los equipos coherentes con la lista de jugadores.
  const setPlayers = (players: string[]) => {
    const keep: [string[], string[]] = [s.teams[0].filter((p) => players.includes(p)), s.teams[1].filter((p) => players.includes(p))];
    for (const p of players) if (!keep[0].includes(p) && !keep[1].includes(p)) (keep[0].length <= keep[1].length ? keep[0] : keep[1]).push(p);
    setS({ ...s, players, teams: keep });
  };
  const movePlayer = (p: string) => {
    haptic('tick');
    const inA = s.teams[0].includes(p);
    setS({ ...s, teams: inA ? [s.teams[0].filter((x) => x !== p), [...s.teams[1], p]] : [[...s.teams[0], p], s.teams[1].filter((x) => x !== p)] });
  };

  const ready = s.teams[0].length >= 2 && s.teams[1].length >= 2;

  const start = () => {
    unlockAudio();
    setTurns(schedule(s.teams, s.laps));
    setPoints([0, 0]);
    setPhase({ t: 'pass', k: 0 });
  };

  const scores: Record<string, number> = Object.fromEntries([...s.teams[0].map((p) => [p, points[0]]), ...s.teams[1].map((p) => [p, points[1]])]);

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <GlowBackdrop color={'k' in phase && turns[phase.k] ? TEAM[turns[phase.k].team].color : ACCENT} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        {phase.t !== 'play' && (
          <GameHeader
            title="Palabra prohibida"
            subtitle={
              phase.t === 'setup' ? 'Descríbela sin decir lo obvio' : (
                <>
                  🔴 {points[0]} · 🔵 {points[1]}
                  {'k' in phase ? ` · turno ${phase.k + 1}/${turns.length}` : ''}
                </>
              )
            }
            onBack={() => {
              if (phase.t === 'setup') navigate('/juegos');
              else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
            }}
          />
        )}
        <AnimatePresence mode="wait">
          <motion.div key={phase.t + ('k' in phase ? phase.k : '')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && (
              <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <GameHero gradient="from-[#a855f7] via-[#d946ef] to-[#be185d]" title="Descríbela. Sin decir lo que dirías." emoji="🚫" onRules={() => setRules(true)} />
                <Section title="Jugadores" hint={s.players.length < 4 ? 'Mínimo 4' : `${s.players.length} jugando`}>
                  <FriendPicker value={s.players} onChange={setPlayers} />
                </Section>
                {s.players.length > 0 && (
                  <Section
                    title="Equipos"
                    hint={
                      <button className="inline-flex items-center gap-1 font-bold text-[#c084fc]" onClick={() => (haptic('tap'), setS({ ...s, teams: splitTeams(s.players) }))}>
                        <Shuffle className="size-3.5" /> Sortear
                      </button>
                    }
                  >
                    <div className="grid grid-cols-2 gap-2">
                      {([0, 1] as const).map((t) => (
                        <div key={t} className="rounded-2xl border p-3" style={{ borderColor: TEAM[t].color + '66', background: TEAM[t].color + '14' }}>
                          <p className="mb-2 text-sm font-extrabold" style={{ color: TEAM[t].color }}>
                            {TEAM[t].emoji} {TEAM[t].name}
                          </p>
                          <div className="flex flex-col gap-1.5">
                            {s.teams[t].map((p) => (
                              <button key={p} onClick={() => movePlayer(p)} className="flex items-center gap-2 rounded-xl bg-black/20 px-2 py-1.5 text-left text-sm font-semibold active:scale-95">
                                <Avatar name={p} size={22} /> <span className="truncate">{p}</span>
                              </button>
                            ))}
                            {!s.teams[t].length && <p className="text-xs text-mute">Vacío</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-mute">Toca a alguien para cambiarle de equipo.</p>
                  </Section>
                )}
                <Section title="Ajustes">
                  <div className="divide-y divide-line rounded-2xl border border-line bg-smoke/60 px-4">
                    <OptionRow
                      label="Tiempo por turno"
                      accent={ACCENT}
                      value={s.seconds}
                      onChange={(seconds) => setS({ ...s, seconds })}
                      options={[
                        { v: 45, label: '45s' },
                        { v: 60, label: '60s' },
                        { v: 90, label: '90s' },
                      ]}
                    />
                    <OptionRow
                      label="Vueltas"
                      accent={ACCENT}
                      value={s.laps}
                      onChange={(laps) => setS({ ...s, laps })}
                      options={[
                        { v: 1, label: '1' },
                        { v: 2, label: '2' },
                        { v: 3, label: '3' },
                      ]}
                    />
                    <Toggle label="⏭️ Pasar resta un punto" checked={s.passPenalty} onChange={(passPenalty) => setS({ ...s, passPenalty })} />
                  </div>
                </Section>
                <div className="sticky bottom-0 mt-auto pt-6 pb-1">
                  <BigButton gradient={GRAD} disabled={!ready} onClick={start} icon={<Play className="size-6" />}>
                    {s.players.length < 4 ? 'Añade al menos 4' : !ready ? 'Mínimo 2 por equipo' : 'Empezar'}
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'pass' && turns[phase.k] && (
              <div className="flex flex-1 flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center">
                <span className="rounded-full px-4 py-1.5 text-sm font-extrabold" style={{ background: TEAM[turns[phase.k].team].color + '33', color: TEAM[turns[phase.k].team].color }}>
                  {TEAM[turns[phase.k].team].emoji} Turno del {TEAM[turns[phase.k].team].name}
                </span>
                <div className="mt-6">
                  <Avatar name={turns[phase.k].describer} size={104} ring />
                </div>
                <h2 className="mt-5 font-display text-[34px] leading-[0.95] font-extrabold tracking-tight">Describe {turns[phase.k].describer}</h2>
                <p className="mt-3 max-w-xs text-[15px] text-soft">Alguien del {TEAM[turns[phase.k].team === 0 ? 1 : 0].name.toLowerCase()} se pone a su lado para vigilar las prohibidas 👀</p>
                <Button size="xl" onClick={() => (haptic('heavy'), setPhase({ t: 'play', k: phase.k }))} className="mt-10 w-full max-w-xs !text-white" style={{ background: TEAM[turns[phase.k].team].color }}>
                  ¡Dale!
                </Button>
              </div>
            )}

            {phase.t === 'play' && turns[phase.k] && (
              <PlayTurn
                seconds={s.seconds}
                color={TEAM[turns[phase.k].team].color}
                passPenalty={s.passPenalty}
                onEnd={(log) => {
                  const delta = log.reduce((a, l) => a + (l.r === 'ok' ? 1 : l.r === 'foul' ? -1 : s.passPenalty ? -1 : 0), 0);
                  setPhase({ t: 'turn', k: phase.k, delta, log });
                }}
              />
            )}

            {phase.t === 'turn' && turns[phase.k] && (
              <TurnSummary
                team={turns[phase.k].team}
                delta={phase.delta}
                log={phase.log}
                last={phase.k + 1 >= turns.length}
                onNext={() => {
                  const t = turns[phase.k].team;
                  setPoints((p) => (t === 0 ? [p[0] + phase.delta, p[1]] : [p[0], p[1] + phase.delta]));
                  setPhase(phase.k + 1 >= turns.length ? { t: 'end' } : { t: 'pass', k: phase.k + 1 });
                }}
              />
            )}

            {phase.t === 'end' && <End points={points} teams={s.teams} scores={scores} onAgain={start} onSetup={() => setPhase({ t: 'setup' })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <RulesSheet open={rules} onClose={() => setRules(false)} rules={RULES} />
    </div>
  );
}

function PlayTurn({ seconds, color, passPenalty, onEnd }: { seconds: number; color: string; passPenalty: boolean; onEnd: (log: Log[]) => void }) {
  const [card, setCard] = useState<TabooCard>(() => drawTaboo());
  const [log, setLog] = useState<Log[]>([]);
  const [flash, setFlash] = useState<Log['r'] | null>(null);
  const logRef = useRef<Log[]>([]);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onEnd(logRef.current);
  };
  const { left } = useCountdown(seconds, true, finish);

  const act = (r: Log['r']) => {
    if (done.current) return;
    const next = [...logRef.current, { word: card.word, r }];
    logRef.current = next;
    setLog(next);
    setFlash(r);
    if (r === 'ok') {
      sounds.like();
      haptic('success');
    } else if (r === 'foul') {
      sounds.nope();
      haptic('warning');
    } else haptic('tap');
    setCard(drawTaboo());
    setTimeout(() => setFlash(null), 350);
  };

  const pts = log.reduce((a, l) => a + (l.r === 'ok' ? 1 : l.r === 'foul' ? -1 : passPenalty ? -1 : 0), 0);
  const flashBg = flash === 'ok' ? 'bg-[#16a34a]/40' : flash === 'foul' ? 'bg-[#ef4444]/50' : flash === 'pass' ? 'bg-white/10' : '';

  return (
    <div className={`flex flex-1 flex-col px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] transition-colors ${flashBg}`}>
      <TimeBar left={left} total={seconds} color={color} />
      <p className="mt-2 text-center text-sm font-bold text-mute">
        Llevas <span className="text-white">{pts >= 0 ? `+${pts}` : pts}</span>
      </p>
      <div className="flex flex-1 items-center justify-center py-4">
        <AnimatePresence mode="popLayout">
          <motion.div key={card.word} initial={{ x: 120, rotate: 6, opacity: 0 }} animate={{ x: 0, rotate: 0, opacity: 1 }} exit={{ x: -120, rotate: -6, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }} className="w-full max-w-sm overflow-hidden rounded-[2rem] bg-white text-ink shadow-2xl">
            <div className="px-6 pt-6 pb-5 text-center" style={{ background: color }}>
              <p className="font-display text-[40px] leading-none font-extrabold tracking-tight text-white">{card.word}</p>
            </div>
            <ul className="space-y-1 px-6 py-5">
              {card.banned.map((b) => (
                <li key={b} className="flex items-center gap-2.5 text-xl font-bold">
                  <Ban className="size-5 shrink-0 text-[#ef4444]" /> {b}
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
        <button onClick={() => act('foul')} className="flex h-20 flex-col items-center justify-center rounded-3xl bg-[#ef4444]/20 text-sm font-extrabold text-[#fca5a5] ring-1 ring-[#ef4444]/40 active:scale-95">
          <Ban className="size-6" /> ¡La dijo!
        </button>
        <button onClick={() => act('pass')} className="flex h-20 flex-col items-center justify-center rounded-3xl bg-smoke text-sm font-extrabold text-soft active:scale-95">
          <SkipForward className="size-6" /> Pasar
        </button>
        <button onClick={() => act('ok')} className="flex h-20 flex-col items-center justify-center rounded-3xl bg-white text-base font-extrabold text-ink active:scale-95">
          <Check className="size-7" strokeWidth={3} /> ¡Acierto!
        </button>
      </div>
    </div>
  );
}

function TurnSummary({ team, delta, log, last, onNext }: { team: 0 | 1; delta: number; log: Log[]; last: boolean; onNext: () => void }) {
  useEffect(() => {
    sounds.stop();
    haptic('warning');
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="py-4 text-center">
        <p className="text-sm font-semibold text-mute">⏰ ¡Tiempo! {TEAM[team].emoji} {TEAM[team].name}</p>
        <p className="font-display text-8xl leading-none font-extrabold" style={{ color: TEAM[team].color }}>
          {delta >= 0 ? `+${delta}` : delta}
        </p>
      </div>
      <div className="flex-1 space-y-1.5 overflow-y-auto">
        {log.map((l, i) => (
          <div key={i} className={`flex items-center justify-between rounded-2xl px-4 py-2.5 font-bold ${l.r === 'ok' ? 'bg-mint/15' : l.r === 'foul' ? 'bg-[#ef4444]/15 text-[#fca5a5]' : 'bg-smoke text-mute'}`}>
            {l.word}
            <span>{l.r === 'ok' ? '✅' : l.r === 'foul' ? '🚫' : '⏭️'}</span>
          </div>
        ))}
      </div>
      <Button size="xl" className="mt-4 w-full !text-white" style={{ background: TEAM[team].color }} onClick={onNext}>
        {last ? 'Ver resultados' : 'Siguiente turno'}
      </Button>
    </div>
  );
}

function End({ points, teams, scores, onAgain, onSetup }: { points: [number, number]; teams: [string[], string[]]; scores: Record<string, number>; onAgain: () => void; onSetup: () => void }) {
  const w = points[0] === points[1] ? -1 : points[0] > points[1] ? 0 : 1;
  useEffect(() => {
    celebrate();
    sounds.win();
    haptic('success');
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="text-8xl">{w === -1 ? '🤝' : TEAM[w].emoji}</span>
        <h2 className="mt-3 font-display text-[42px] leading-[0.95] font-extrabold tracking-tight" style={{ color: w === -1 ? '#fff' : TEAM[w].color }}>
          {w === -1 ? '¡Empate!' : `¡Gana el ${TEAM[w].name}!`}
        </h2>
        <div className="mt-6 grid w-full max-w-sm grid-cols-2 gap-2">
          {([0, 1] as const).map((t) => (
            <div key={t} className="rounded-3xl p-4" style={{ background: TEAM[t].color + '22' }}>
              <p className="font-display text-5xl font-extrabold" style={{ color: TEAM[t].color }}>
                {points[t]}
              </p>
              <p className="mt-1 text-xs font-semibold text-soft">{teams[t].join(', ')}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <BigButton gradient={GRAD} onClick={onAgain} icon={<RotateCcw className="size-6" />}>
          Revancha
        </BigButton>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Equipos
          </Button>
          <SaveToRankings game="Palabra prohibida" emoji="🚫" scores={scores} note={`🔴 ${points[0]} – ${points[1]} 🔵`} />
        </div>
      </div>
    </div>
  );
}
