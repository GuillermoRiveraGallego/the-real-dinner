import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Flame, RotateCcw, Settings2 } from 'lucide-react';
import { GameHeader } from '../../components/games/GameHeader';
import { BigButton, GameHero, GlowBackdrop, OptionRow, RulesSheet, SaveToRankings, ScoreChips, Section, Stepper, type Rule } from '../../components/games/party';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/misc';
import { FriendPicker } from '../../components/FriendPicker';
import { drawBombPrompt, fuseMs, type BombMode, type BombPrompt, type FuseLength } from '../../lib/partyGames';
import { storage } from '../../lib/storage';
import { haptic, sounds, unlockAudio } from '../../lib/feedback';
import { celebrate } from '../../lib/celebrate';

interface Settings {
  players: string[];
  mode: BombMode;
  fuse: FuseLength;
  lives: number;
}
const DEFAULTS: Settings = { players: [], mode: 'mix', fuse: 'normal', lives: 3 };
const KEY = 'dc:bomb-settings';
const ACCENT = '#f97316';

const RULES: Rule[] = [
  { emoji: '🎯', title: 'Sale un tema', text: 'Por ejemplo «marcas de coche», o una sílaba que tiene que llevar la palabra («TA» → patata).' },
  { emoji: '💣', title: 'Enciende la mecha', text: 'El que tiene el móvil dice una palabra que valga y pulsa «¡Pasa!». Le toca al siguiente.' },
  { emoji: '🚫', title: 'Sin repetir', text: 'No vale repetir ni tardar una eternidad. Si el grupo dice que no vale, toca decir otra.' },
  { emoji: '💥', title: 'Explota cuando quiere', text: 'La mecha dura un tiempo secreto. Al que le explote en las manos pierde una vida.' },
  { emoji: '👑', title: 'El último en pie gana', text: 'Sin vidas, fuera. Cuando solo queda uno, se acaba.' },
];

type Phase = { t: 'setup' } | { t: 'ready' } | { t: 'live' } | { t: 'boom'; who: string } | { t: 'end' };

export default function BombPage() {
  const navigate = useNavigate();
  const [s, setS] = useState<Settings>(() => ({ ...DEFAULTS, ...storage.get<Partial<Settings>>(KEY, {}) }));
  const [phase, setPhase] = useState<Phase>({ t: 'setup' });
  const [lives, setLives] = useState<Record<string, number>>({});
  const [out, setOut] = useState<string[]>([]);
  const [holder, setHolder] = useState(0);
  const [prompt, setPrompt] = useState<BombPrompt | null>(null);
  const [passes, setPasses] = useState(0);
  const [rules, setRules] = useState(false);
  useEffect(() => storage.set(KEY, s), [s]);

  const alive = s.players.filter((p) => (lives[p] ?? 0) > 0);

  const newRound = (startIdx: number) => {
    setPrompt(drawBombPrompt(s.mode));
    setHolder(startIdx);
    setPasses(0);
    setPhase({ t: 'ready' });
  };

  const start = () => {
    unlockAudio();
    setLives(Object.fromEntries(s.players.map((p) => [p, s.lives])));
    setOut([]);
    newRound(Math.floor(Math.random() * s.players.length));
  };

  const nextAliveIdx = (from: number, livesMap = lives) => {
    for (let k = 1; k <= s.players.length; k++) {
      const i = (from + k) % s.players.length;
      if ((livesMap[s.players[i]] ?? 0) > 0) return i;
    }
    return from;
  };

  const explode = () => {
    const who = s.players[holder];
    const next = { ...lives, [who]: (lives[who] ?? 1) - 1 };
    setLives(next);
    if (next[who] <= 0) setOut((o) => [...o, who]);
    setPhase({ t: 'boom', who });
  };

  const afterBoom = (who: string) => {
    const stillAlive = s.players.filter((p) => (lives[p] ?? 0) > 0);
    if (stillAlive.length <= 1) {
      setPhase({ t: 'end' });
      return;
    }
    const idx = s.players.indexOf(who);
    newRound((lives[who] ?? 0) > 0 ? idx : nextAliveIdx(idx));
  };

  // Puntuación para Rankings: cuanto más tarde caes, mejor.
  const finalScores = Object.fromEntries(s.players.map((p) => [p, out.includes(p) ? out.indexOf(p) + 1 : s.players.length]));

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <GlowBackdrop color={phase.t === 'boom' ? '#ff3d5a' : ACCENT} />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <GameHeader
          title="La Bomba"
          subtitle={phase.t === 'setup' ? 'Que no te explote en las manos' : `${alive.length} en pie`}
          onBack={() => {
            if (phase.t === 'setup') navigate('/juegos');
            else if (confirm('¿Salir de la partida?')) setPhase({ t: 'setup' });
          }}
        />
        <AnimatePresence mode="wait">
          <motion.div key={phase.t} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
            {phase.t === 'setup' && (
              <div className="flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <GameHero gradient="from-[#f97316] via-[#ef4444] to-[#7f1d1d]" title="Di una palabra y pasa. Rápido." emoji="💣" onRules={() => setRules(true)} />
                <Section title="Jugadores" hint={s.players.length < 2 ? 'Mínimo 2' : 'En el orden en que estáis sentados'}>
                  <FriendPicker value={s.players} onChange={(players) => setS({ ...s, players })} />
                </Section>
                <Section title="Ajustes">
                  <div className="divide-y divide-line rounded-2xl border border-line bg-smoke/60 px-4">
                    <OptionRow
                      label="Qué sale"
                      accent={ACCENT}
                      value={s.mode}
                      onChange={(mode) => setS({ ...s, mode })}
                      options={[
                        { v: 'topics', label: 'Temas' },
                        { v: 'syllables', label: 'Sílabas' },
                        { v: 'mix', label: 'Mezcla' },
                      ]}
                    />
                    <OptionRow
                      label="Mecha"
                      accent={ACCENT}
                      value={s.fuse}
                      onChange={(fuse) => setS({ ...s, fuse })}
                      options={[
                        { v: 'short', label: 'Corta' },
                        { v: 'normal', label: 'Normal' },
                        { v: 'long', label: 'Larga' },
                      ]}
                    />
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="text-[15px] font-medium text-soft">Vidas</span>
                      <Stepper value={s.lives} min={1} max={5} onChange={(l) => setS({ ...s, lives: l })} render={(v) => '❤️'.repeat(v)} />
                    </div>
                  </div>
                </Section>
                <div className="sticky bottom-0 mt-auto pt-6 pb-1">
                  <BigButton gradient="!from-[#f97316] !to-[#ef4444]" disabled={s.players.length < 2} onClick={start} icon={<Flame className="size-6" />}>
                    {s.players.length < 2 ? 'Añade al menos 2' : 'Empezar'}
                  </BigButton>
                </div>
              </div>
            )}

            {phase.t === 'ready' && prompt && (
              <div className="flex flex-1 flex-col items-center justify-center px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center">
                <PromptCard prompt={prompt} />
                <div className="mt-8 flex items-center gap-2 text-soft">
                  Empieza <Avatar name={s.players[holder]} size={28} /> <b className="text-white">{s.players[holder]}</b>
                </div>
                <LivesRow players={s.players} lives={lives} max={s.lives} />
                <BigButton gradient="!from-[#f97316] !to-[#ef4444]" className="mt-8 max-w-xs" onClick={() => (haptic('heavy'), setPhase({ t: 'live' }))} icon={<Flame className="size-6" />}>
                  Encender mecha
                </BigButton>
                <button className="mt-3 text-sm font-bold text-mute" onClick={() => setPrompt(drawBombPrompt(s.mode))}>
                  Otro tema
                </button>
              </div>
            )}

            {phase.t === 'live' && prompt && (
              <LiveBomb
                fuse={s.fuse}
                prompt={prompt}
                holder={s.players[holder]}
                next={s.players[nextAliveIdx(holder)]}
                passes={passes}
                onPass={() => {
                  setHolder((h) => nextAliveIdx(h));
                  setPasses((p) => p + 1);
                }}
                onBoom={explode}
              />
            )}

            {phase.t === 'boom' && <BoomScreen who={phase.who} livesLeft={lives[phase.who] ?? 0} passes={passes} onNext={() => afterBoom(phase.who)} />}

            {phase.t === 'end' && (
              <EndScreen
                winner={alive[0]}
                scores={finalScores}
                onAgain={start}
                onSetup={() => setPhase({ t: 'setup' })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <RulesSheet open={rules} onClose={() => setRules(false)} rules={RULES} />
    </div>
  );
}

function PromptCard({ prompt, small }: { prompt: BombPrompt; small?: boolean }) {
  return (
    <motion.div initial={{ scale: 0.8, rotate: -3, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className={`w-full max-w-sm rounded-[2rem] bg-white text-ink shadow-2xl ${small ? 'p-4' : 'p-6'}`}>
      <p className="text-xs font-extrabold tracking-wider text-ink/50 uppercase">{prompt.kind === 'topic' ? 'Tema' : 'Palabras que lleven'}</p>
      <p className={`mt-1 font-display leading-[0.95] font-extrabold tracking-tight ${prompt.kind === 'syllable' ? (small ? 'text-6xl' : 'text-8xl') + ' text-[#ef4444]' : small ? 'text-2xl' : 'text-[34px]'}`}>{prompt.text}</p>
    </motion.div>
  );
}

function LivesRow({ players, lives, max }: { players: string[]; lives: Record<string, number>; max: number }) {
  return (
    <div className="mt-5 flex flex-wrap justify-center gap-1.5">
      {players.map((p) => {
        const l = lives[p] ?? 0;
        return (
          <span key={p} className={`flex items-center gap-1.5 rounded-full bg-white/10 py-1 pr-2.5 pl-1 text-xs font-semibold ${l <= 0 ? 'opacity-35 line-through' : ''}`}>
            <Avatar name={p} size={22} /> {p} <span className="tracking-tighter">{l > 0 ? '❤️'.repeat(l) + '🖤'.repeat(Math.max(0, max - l)) : '💀'}</span>
          </span>
        );
      })}
    </div>
  );
}

function LiveBomb({ fuse, prompt, holder, next, passes, onPass, onBoom }: { fuse: FuseLength; prompt: BombPrompt; holder: string; next: string; passes: number; onPass: () => void; onBoom: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const boom = useRef(onBoom);
  boom.current = onBoom;

  useEffect(() => {
    const total = fuseMs(fuse);
    const t0 = Date.now();
    let lastTick = 0;
    let raf = 0;
    const loop = () => {
      const e = Date.now() - t0;
      // El tic-tac se acelera con el tiempo transcurrido, sin delatar cuánto queda.
      const gap = Math.max(140, 650 - e / 60);
      if (e - lastTick > gap) {
        lastTick = e;
        sounds.fuse();
        setElapsed(e);
      }
      if (e >= total) {
        sounds.boom();
        haptic('warning');
        if ('vibrate' in navigator) navigator.vibrate?.([300, 80, 300]);
        boom.current();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fuse]);

  const speed = Math.max(0.25, 0.9 - elapsed / 60000);

  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <PromptCard prompt={prompt} small />
      <div className="relative flex flex-1 items-center justify-center">
        <motion.div animate={{ scale: [1, 1.08, 1], rotate: [-3, 3, -3] }} transition={{ duration: speed, repeat: Infinity }} className="relative text-[150px] leading-none drop-shadow-[0_0_40px_rgba(249,115,22,0.6)]">
          💣
          <motion.span className="absolute -top-2 right-3 text-5xl" animate={{ opacity: [1, 0.3, 1], scale: [1, 1.3, 1] }} transition={{ duration: 0.25, repeat: Infinity }}>
            ✨
          </motion.span>
        </motion.div>
      </div>
      <div className="mb-3 text-center">
        <p className="text-sm font-semibold text-mute">Tiene la bomba</p>
        <AnimatePresence mode="popLayout">
          <motion.p key={holder + passes} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -60, opacity: 0 }} className="font-display text-4xl font-extrabold tracking-tight">
            {holder}
          </motion.p>
        </AnimatePresence>
      </div>
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => {
          haptic('tap');
          sounds.pop();
          onPass();
        }}
        className="flex h-28 w-full items-center justify-center gap-3 rounded-[2rem] bg-gradient-to-r from-[#f97316] to-[#ef4444] font-display text-4xl font-extrabold shadow-[0_20px_50px_-12px_rgba(249,115,22,0.8)]"
      >
        ¡Pasa! <ArrowRight className="size-9" strokeWidth={3} />
      </motion.button>
      <p className="mt-2 text-center text-xs text-mute">Después va {next}</p>
    </div>
  );
}

function BoomScreen({ who, livesLeft, passes, onNext }: { who: string; livesLeft: number; passes: number; onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center">
      <motion.div className="pointer-events-none fixed inset-0 z-50 bg-white" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />
      <motion.div initial={{ scale: 3, rotate: 20 }} animate={{ scale: 1, rotate: 0, x: [0, -12, 12, -8, 8, 0] }} transition={{ duration: 0.6 }} className="text-[130px] leading-none">
        💥
      </motion.div>
      <h2 className="mt-2 font-display text-[54px] leading-none font-extrabold tracking-tight text-[#ff3d5a]">¡BOOM!</h2>
      <div className="mt-5 flex items-center gap-3">
        <Avatar name={who} size={56} />
        <p className="text-left font-display text-2xl leading-tight font-extrabold">
          {who}
          <span className="block text-base font-semibold text-soft">{livesLeft > 0 ? `Le quedan ${'❤️'.repeat(livesLeft)}` : 'Eliminado 💀'}</span>
        </p>
      </div>
      <p className="mt-4 text-sm text-mute">{passes === 1 ? "1 pase" : `${passes} pases`} antes de explotar</p>
      <Button size="xl" variant="light" className="mt-10 w-full max-w-xs" onClick={onNext}>
        Siguiente ronda
      </Button>
    </div>
  );
}

function EndScreen({ winner, scores, onAgain, onSetup }: { winner?: string; scores: Record<string, number>; onAgain: () => void; onSetup: () => void }) {
  useEffect(() => {
    celebrate();
    sounds.win();
    haptic('success');
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {winner && <Avatar name={winner} size={110} ring />}
        <h2 className="mt-4 font-display text-[44px] leading-[0.95] font-extrabold tracking-tight text-sun">¡{winner} sobrevive!</h2>
        <p className="mt-2 text-soft">Último en pie. Nervios de acero.</p>
        <div className="mt-6 w-full max-w-sm">
          <p className="mb-2 text-xs font-bold tracking-wider text-mute uppercase">Clasificación (quién aguantó más)</p>
          <ScoreChips scores={scores} />
        </div>
      </div>
      <div className="grid gap-2">
        <BigButton gradient="!from-[#f97316] !to-[#ef4444]" onClick={onAgain} icon={<RotateCcw className="size-6" />}>
          Revancha
        </BigButton>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onSetup} icon={<Settings2 className="size-5" />}>
            Ajustes
          </Button>
          <SaveToRankings game="La Bomba" emoji="💣" scores={scores} note={`Ganó ${winner ?? '—'}`} />
        </div>
      </div>
    </div>
  );
}
