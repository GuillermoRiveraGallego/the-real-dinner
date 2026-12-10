import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { haptic, unlockAudio } from '../lib/feedback';
import { betsStore, isOpen } from '../lib/bets';
import { matchesStore } from '../lib/rankings';

export default function GamesPage() {
  const { rows: bets } = betsStore.use();
  const { rows: matches } = matchesStore.use();
  const live = bets.filter((b) => isOpen(b)).length;

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <p className="text-sm font-semibold text-mute">Para la sobremesa (y lo que surja)</p>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight">
        A <span className="text-bubble">jugar</span>
      </h1>

      {/* Impostor: tarjeta grande */}
      <motion.div initial={{ opacity: 0, y: 24, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} className="mt-6">
        <Link
          to="/juegos/impostor"
          onClick={() => {
            haptic('heavy');
            unlockAudio();
          }}
          className="relative block h-[230px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ff3d5a] via-[#c026d3] to-[#4c1d95] p-5 shadow-[0_24px_50px_-20px_rgba(255,61,90,0.7)] active:scale-[0.98]"
        >
          <div className="relative z-10 flex h-full max-w-[60%] flex-col">
            <span className="w-fit rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">3+ jugadores · Un móvil</span>
            <h2 className="mt-2 font-display text-[40px] leading-[0.9] font-extrabold tracking-tight">El Impostor</h2>
            <p className="mt-2 text-[13px] leading-snug font-medium text-white/85">Todos tienen la palabra secreta menos uno. Pistas, sospechas y votación.</p>
            <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-ink">
              Jugar <ChevronRight className="size-4" />
            </span>
          </div>
          <ImpostorArt />
        </Link>
      </motion.div>

      <h2 className="mt-8 mb-3 font-display text-[22px] leading-none font-extrabold tracking-tight">🎉 De sobremesa</h2>
      <div className="grid grid-cols-2 gap-3">
        <Tile to="/juegos/bomba" delay={0.05} bg="from-[#f97316] to-[#991b1b]" emoji="💣" title="La Bomba" text="Di una palabra y pasa" />
        <Tile to="/juegos/frente" delay={0.08} bg="from-[#06b6d4] to-[#4338ca]" emoji="🤯" title="En la frente" text="Adivina tu palabra" />
        <Tile to="/juegos/termometro" delay={0.11} bg="from-[#facc15] to-[#e11d48]" emoji="🌡️" title="Termómetro" text="Una pista, mucho debate" dark />
        <Tile to="/juegos/prohibida" delay={0.14} bg="from-[#a855f7] to-[#be185d]" emoji="🚫" title="Prohibida" text="Por equipos, sin decir…" />
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.17, type: 'spring', stiffness: 260, damping: 22 }} className="mt-3">
        <Link to="/juegos/stop" onClick={() => haptic('tap')} className="relative flex h-[96px] items-center overflow-hidden rounded-[1.75rem] bg-gradient-to-r from-[#10b981] to-[#0e7490] px-5 active:scale-[0.98]">
          <div className="relative">
            <h3 className="font-display text-[26px] leading-none font-extrabold tracking-tight">Stop ✋</h3>
            <p className="mt-1 text-xs font-semibold text-white/75">El de toda la vida: una letra, papel y boli</p>
          </div>
          <motion.span className="absolute right-4 font-display text-[64px] leading-none font-extrabold text-white/25" animate={{ rotate: [-6, 6, -6] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
            M
          </motion.span>
        </Link>
      </motion.div>

      <h2 className="mt-8 mb-3 font-display text-[22px] leading-none font-extrabold tracking-tight">🔥 Piques del grupo</h2>
      <div className="grid grid-cols-2 gap-3">
        <Tile to="/juegos/porras" delay={0.08} bg="from-sun to-[#b45309]" emoji="🎯" title="Porras" text={live ? `${live} en juego` : 'Apostad por lo que sea'} dark />
        <Tile to="/juegos/rankings" delay={0.14} bg="from-grape to-[#3b0764]" emoji="🏆" title="Rankings" text={matches.length ? `${matches.length} partidas` : 'FIFA, pádel, mus…'} />
      </div>

      <Link to="/decidir" className="mt-6 block text-center text-xs text-mute">
        ¿Buscabais la ruleta? Está en <span className="font-bold text-flame">Sitios → ¿No os decidís?</span> 🎲
      </Link>
    </div>
  );
}

function Tile({ to, bg, emoji, title, text, delay, dark }: { to: string; bg: string; emoji: string; title: string; text: string; delay: number; dark?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, type: 'spring', stiffness: 260, damping: 22 }}>
      <Link to={to} onClick={() => haptic('tap')} className={`relative flex h-[150px] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-br ${bg} p-4 active:scale-[0.97] ${dark ? 'text-ink' : ''}`}>
        <motion.span className="absolute -right-3 -bottom-4 text-[84px] leading-none" animate={{ rotate: [-6, 6, -6] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
          {emoji}
        </motion.span>
        <h3 className="relative font-display text-[24px] leading-none font-extrabold tracking-tight">{title}</h3>
        <p className={`relative mt-1 text-xs font-semibold ${dark ? 'text-ink/70' : 'text-white/75'}`}>{text}</p>
      </Link>
    </motion.div>
  );
}

function ImpostorArt() {
  const people = ['#FFC93C', '#22C55E', '#3B82F6', '#ff3d5a'];
  return (
    <div className="absolute right-3 bottom-4 h-[150px] w-[140px]">
      {people.map((c, i) => {
        const spy = i === 3;
        return (
          <motion.div
            key={i}
            className="absolute flex flex-col items-center"
            style={{ left: (i % 2) * 62 + 6, top: Math.floor(i / 2) * 72 }}
            animate={spy ? { y: [0, -6, 0], rotate: [-4, 4, -4] } : { y: [0, -3, 0] }}
            transition={{ duration: spy ? 1.4 : 2.2, repeat: Infinity, delay: i * 0.2 }}
          >
            <span className="grid size-12 place-items-center rounded-full text-2xl shadow-lg" style={{ background: c }}>
              {spy ? '🕵️' : '🙂'}
            </span>
            <span className={`mt-1 rounded-md px-1.5 py-0.5 text-[9px] font-black ${spy ? 'bg-black text-[#ff3d5a]' : 'bg-white text-ink'}`}>{spy ? '¿¿??' : 'PIZZA'}</span>
          </motion.div>
        );
      })}
    </div>
  );
}
