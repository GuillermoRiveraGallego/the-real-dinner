import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { UserProvider, useUser } from './context/UserContext';
import { ToastProvider } from './context/ToastContext';
import { DrawProvider } from './context/DrawContext';
import { BottomNav } from './components/layout/BottomNav';
import { UpdatePrompt } from './components/layout/PwaStatus';
import { NameGate } from './components/NameGate';
import { AccessGate } from './components/AccessGate';
import { SUPABASE_ENABLED, getSavedCode } from './lib/supabase';
import { checkSavedCode, forgetCode } from './lib/restaurants';
import { findMember, useMemberNames } from './lib/members';
import { Skeleton } from './components/ui/misc';
import HomePage from './pages/HomePage';
import RestaurantsPage from './pages/RestaurantsPage';
import DecidePage from './pages/DecidePage';

const RestaurantDetailPage = lazy(() => import('./pages/RestaurantDetailPage'));
const WheelPage = lazy(() => import('./pages/games/WheelPage'));
const FingersPage = lazy(() => import('./pages/games/FingersPage'));
const SwipePage = lazy(() => import('./pages/games/SwipePage'));
const EliminationPage = lazy(() => import('./pages/games/EliminationPage'));
const GamesPage = lazy(() => import('./pages/GamesPage'));
const ImpostorPage = lazy(() => import('./pages/games/ImpostorPage'));
const BombPage = lazy(() => import('./pages/games/BombPage'));
const ForeheadPage = lazy(() => import('./pages/games/ForeheadPage'));
const ThermometerPage = lazy(() => import('./pages/games/ThermometerPage'));
const TabooPage = lazy(() => import('./pages/games/TabooPage'));
const StopPage = lazy(() => import('./pages/games/StopPage'));
const BetsPage = lazy(() => import('./pages/BetsPage'));
const RankingsPage = lazy(() => import('./pages/RankingsPage'));
const BillsPage = lazy(() => import('./pages/BillsPage'));
const BillDetailPage = lazy(() => import('./pages/BillDetailPage'));
const PlansPage = lazy(() => import('./pages/PlansPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.main
        key={location.pathname}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2, ease: [0.25, 0.8, 0.25, 1] }}
        className="mx-auto w-full max-w-lg"
      >
        <Suspense fallback={<PageFallback />}>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/restaurantes" element={<RestaurantsPage />} />
            <Route path="/restaurantes/:id" element={<RestaurantDetailPage />} />
            <Route path="/decidir" element={<DecidePage />} />
            <Route path="/decidir/ruleta" element={<WheelPage />} />
            <Route path="/decidir/dedos" element={<FingersPage />} />
            <Route path="/decidir/tinder" element={<SwipePage />} />
            <Route path="/decidir/eliminacion" element={<EliminationPage />} />
            <Route path="/juegos" element={<GamesPage />} />
            <Route path="/juegos/impostor" element={<ImpostorPage />} />
            <Route path="/juegos/bomba" element={<BombPage />} />
            <Route path="/juegos/frente" element={<ForeheadPage />} />
            <Route path="/juegos/termometro" element={<ThermometerPage />} />
            <Route path="/juegos/prohibida" element={<TabooPage />} />
            <Route path="/juegos/stop" element={<StopPage />} />
            <Route path="/juegos/porras" element={<BetsPage />} />
            <Route path="/juegos/rankings" element={<RankingsPage />} />
            <Route path="/planes" element={<PlansPage />} />
            <Route path="/cuentas" element={<BillsPage />} />
            <Route path="/cuentas/:id" element={<BillDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </motion.main>
    </AnimatePresence>
  );
}

function Shell() {
  const [unlocked, setUnlocked] = useState(() => !SUPABASE_ENABLED || !!getSavedCode());
  const [reason, setReason] = useState('');

  // Si el código del grupo cambia, el guardado deja de valer: se vuelve a pedir.
  useEffect(() => {
    if (!SUPABASE_ENABLED || !unlocked) return;
    void checkSavedCode().then((ok) => {
      if (ok === false) {
        forgetCode();
        setReason('El código del grupo ha cambiado. Escribe el nuevo.');
        setUnlocked(false);
      }
    });
  }, [unlocked]);

  return (
    <>
      <UpdatePrompt />
      {unlocked ? (
        <Inside />
      ) : (
        // Recarga para que todo se descargue ya con el código.
        <AccessGate reason={reason} onUnlocked={() => window.location.reload()} />
      )}
    </>
  );
}

function Inside() {
  const { name, setName } = useUser();
  const { names, ready } = useMemberNames();
  const { pathname } = useLocation();
  const listed = name && ready && names.length ? findMember(names, name) : name;

  // «nacho» → «Nacho»: se ajusta solo al nombre de la lista.
  useEffect(() => {
    if (name && listed && listed !== name) setName(listed);
  }, [name, listed, setName]);

  // Los juegos ocupan toda la pantalla: sin barra inferior.
  const immersive = pathname.startsWith('/decidir/') || /^\/juegos\/(impostor|bomba|frente|termometro|prohibida|stop)$/.test(pathname);

  return (
    <>
      {!name ? (
        <NameGate />
      ) : !listed ? (
        <NameGate message={`Ahora elegimos el nombre de una lista común para que nadie salga repetido. ¿Cuál eres?`} />
      ) : (
        <>
          <div className={immersive ? '' : 'pb-[calc(env(safe-area-inset-bottom)+7rem)]'}>
            <AnimatedRoutes />
          </div>
          {!immersive && <BottomNav />}
        </>
      )}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
        <UserProvider>
          <ToastProvider>
            <DrawProvider>
              <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
                <Shell />
              </BrowserRouter>
            </DrawProvider>
          </ToastProvider>
        </UserProvider>
    </MotionConfig>
  );
}
