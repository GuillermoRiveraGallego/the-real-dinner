import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { haptic, unlockAudio } from '../lib/feedback';
import { WHEEL_COLORS } from '../lib/wheel';

const MODES = [
  {
    to: '/decidir/ruleta',
    title: 'Ruleta',
    text: 'Gira, sufre y acata. Lo que salga, va a misa.',
    tag: 'Clásico',
    bg: 'from-flame to-[#c2350a]',
    art: <WheelArt />,
  },
  {
    to: '/decidir/dedos',
    title: 'Dedos',
    text: 'Todos el dedo en la pantalla. Al elegido le toca decidir.',
    tag: 'Multitáctil',
    bg: 'from-[#3b82f6] to-[#1e3a8a]',
    art: <FingersArt />,
  },
  {
    to: '/decidir/tinder',
    title: 'Swipe',
    text: 'Pasaos el móvil y deslizad. Gana lo que más os pone.',
    tag: 'Por turnos',
    bg: 'from-bubble to-[#9d174d]',
    art: <SwipeArt />,
  },
  {
    to: '/decidir/eliminacion',
    title: 'Eliminación',
    text: 'Duelos a muerte entre restaurantes. Solo puede quedar uno.',
    tag: 'Torneo',
    bg: 'from-grape to-[#3b0764]',
    art: <VersusArt />,
  },
];

export default function DecidePage() {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <Link to="/restaurantes" className="mb-2 inline-flex items-center gap-1 rounded-full bg-smoke py-1.5 pr-3 pl-2 text-xs font-bold text-soft active:scale-95">
        <ChevronLeft className="size-4" /> Restaurantes
      </Link>
      <p className="text-sm font-semibold text-mute">Cuatro formas de acabar con el debate</p>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight">
        ¿Cómo lo <span className="text-flame">decidimos</span>?
      </h1>

      <div className="mt-6 grid gap-3.5">
        {MODES.map((m, i) => (
          <motion.div key={m.to} initial={{ opacity: 0, y: 24, rotate: i % 2 ? 1.5 : -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: i * 0.07, type: 'spring', stiffness: 260, damping: 22 }}>
            <Link
              to={m.to}
              onClick={() => {
                haptic('heavy');
                unlockAudio();
              }}
              className={`relative flex h-[150px] overflow-hidden rounded-[1.75rem] bg-gradient-to-br ${m.bg} p-5 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.8)] transition active:scale-[0.97]`}
            >
              <div className="relative z-10 flex max-w-[58%] flex-col">
                <span className="w-fit rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">{m.tag}</span>
                <h2 className="mt-2 font-display text-[32px] leading-none font-extrabold tracking-tight">{m.title}</h2>
                <p className="mt-1.5 text-[13px] leading-snug font-medium text-white/85">{m.text}</p>
              </div>
              <div className="absolute top-1/2 right-0 -translate-y-1/2">{m.art}</div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function WheelArt() {
  const n = 8;
  return (
    <motion.svg viewBox="-50 -50 100 100" className="mr-[-30px] size-[170px] drop-shadow-2xl" animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}>
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        return <path key={i} d={`M0 0 L${45 * Math.sin(a0)} ${-45 * Math.cos(a0)} A45 45 0 0 1 ${45 * Math.sin(a1)} ${-45 * Math.cos(a1)}Z`} fill={WHEEL_COLORS[(i + 1) % WHEEL_COLORS.length]} stroke="#0b0b0c" strokeWidth="1.2" />;
      })}
      <circle r="9" fill="#0b0b0c" />
      <circle r="4" fill="#fff" />
    </motion.svg>
  );
}

function FingersArt() {
  const dots = [
    { x: 30, y: 30, c: '#FFC93C', d: 0 },
    { x: 95, y: 20, c: '#FF3D7F', d: 0.3 },
    { x: 70, y: 85, c: '#22C55E', d: 0.6 },
    { x: 120, y: 75, c: '#fff', d: 0.9 },
  ];
  return (
    <div className="relative mr-3 h-[120px] w-[150px]">
      {dots.map((d, i) => (
        <motion.span
          key={i}
          className="absolute size-11 rounded-full border-[5px]"
          style={{ left: d.x - 22, top: d.y - 22, borderColor: d.c, boxShadow: `0 0 24px ${d.c}` }}
          animate={{ scale: [1, 1.18, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: d.d }}
        />
      ))}
    </div>
  );
}

function SwipeArt() {
  return (
    <div className="relative mr-6 h-[120px] w-[110px]">
      <div className="absolute inset-0 translate-x-3 rotate-[10deg] rounded-2xl bg-white/25" />
      <motion.div
        className="absolute inset-0 grid place-items-center rounded-2xl bg-white text-5xl shadow-2xl"
        animate={{ rotate: [-6, 8, -6], x: [-4, 8, -4] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        🍕
        <span className="absolute top-2 left-2 rotate-[-14deg] rounded border-2 border-mint px-1 text-[10px] font-black text-mint">ME APETECE</span>
      </motion.div>
    </div>
  );
}

function VersusArt() {
  return (
    <div className="relative mr-4 flex h-[120px] w-[150px] items-center justify-center">
      <motion.div className="grid size-16 rotate-[-10deg] place-items-center rounded-2xl bg-white/90 text-4xl shadow-xl" animate={{ x: [0, 8, 0] }} transition={{ duration: 1, repeat: Infinity }}>
        🍔
      </motion.div>
      <span className="z-10 -mx-3 rounded-full bg-sun px-2 py-1 font-display text-sm font-black text-ink shadow-lg">VS</span>
      <motion.div className="grid size-16 rotate-[10deg] place-items-center rounded-2xl bg-white/90 text-4xl shadow-xl" animate={{ x: [0, -8, 0] }} transition={{ duration: 1, repeat: Infinity }}>
        🌮
      </motion.div>
    </div>
  );
}
