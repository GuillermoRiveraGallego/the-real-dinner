import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { House, UtensilsCrossed, MapPinned, Gamepad2, Wallet } from 'lucide-react';
import { haptic } from '../../lib/feedback';

const ITEMS = [
  { to: '/', label: 'Inicio', icon: House },
  { to: '/restaurantes', label: 'Sitios', icon: UtensilsCrossed },
  { to: '/planes', label: 'Planes', icon: MapPinned, center: true },
  { to: '/juegos', label: 'Juegos', icon: Gamepad2 },
  { to: '/cuentas', label: 'Cuentas', icon: Wallet },
];

export function BottomNav() {
  const { pathname } = useLocation();
  // «Decidir» vive dentro de Sitios: su pestaña se queda encendida.
  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to) || (to === '/restaurantes' && pathname.startsWith('/decidir')));

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
    >
      <div className="relative flex h-[68px] items-stretch rounded-[1.75rem] border border-white/[0.07] bg-coal/85 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] backdrop-blur-2xl backdrop-saturate-150">
        {ITEMS.map(({ to, label, icon: Icon, center }) => {
          const active = isActive(to);
          if (center) {
            return (
              <NavLink key={to} to={to} onClick={() => haptic('heavy')} className="relative flex flex-1 justify-center" aria-label={label}>
                <motion.span
                  whileTap={{ scale: 0.88, rotate: -12 }}
                  animate={active ? { rotate: [0, -8, 8, 0] } : { rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                  className="absolute -top-5 grid size-[58px] place-items-center rounded-[1.3rem] bg-gradient-to-br from-flame-400 to-flame-600 text-ink shadow-[0_12px_30px_-6px_rgba(255,92,26,0.85)] ring-[5px] ring-ink"
                >
                  <Icon className="size-7" strokeWidth={2.4} />
                </motion.span>
                <span className={`mt-auto mb-[7px] text-[11px] font-extrabold tracking-wide ${active ? 'text-flame' : 'text-mute'}`}>{label}</span>
              </NavLink>
            );
          }
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => haptic('tick')}
              className="relative flex flex-1 flex-col items-center justify-center gap-1"
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <motion.span layoutId="nav-pill" className="absolute inset-x-1.5 inset-y-2 rounded-2xl bg-white/[0.07]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
              )}
              <Icon className={`relative size-[22px] transition-colors ${active ? 'text-flame' : 'text-mute'}`} strokeWidth={active ? 2.5 : 2} />
              <span className={`relative text-[11px] font-bold transition-colors ${active ? 'text-white' : 'text-mute'}`}>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
