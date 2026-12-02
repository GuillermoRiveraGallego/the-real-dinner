import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProvider, useUser } from './context/UserContext';
import { ToastProvider } from './context/ToastContext';
import { DrawProvider, useDraw } from './context/DrawContext';
import { BottomNav } from './components/layout/BottomNav';
import { OfflineBanner, UpdatePrompt } from './components/layout/PwaStatus';
import { NameGate } from './components/NameGate';
import { VisitSheet } from './components/visit/VisitSheet';
import { Skeleton } from './components/ui/misc';
import HomePage from './pages/HomePage';
import RestaurantsPage from './pages/RestaurantsPage';
import DecidePage from './pages/DecidePage';

const RestaurantDetailPage = lazy(() => import('./pages/RestaurantDetailPage'));
const RankingPage = lazy(() => import('./pages/RankingPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const WheelPage = lazy(() => import('./pages/games/WheelPage'));
const FingersPage = lazy(() => import('./pages/games/FingersPage'));
const SwipePage = lazy(() => import('./pages/games/SwipePage'));
const EliminationPage = lazy(() => import('./pages/games/EliminationPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      // Intenta la red aunque el navegador diga "offline": el service worker responde con la caché.
      networkMode: 'offlineFirst',
    },
    mutations: {
      // Las escrituras nunca se quedan "en pausa" fingiendo estar pendientes: fallan y se avisa.
      networkMode: 'always',
      retry: 0,
    },
  },
});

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
            <Route path="/ranking" element={<RankingPage />} />
            <Route path="/historial" element={<HistoryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </motion.main>
    </AnimatePresence>
  );
}

function Shell() {
  const { name } = useUser();
  const { pathname } = useLocation();
  const { pendingVisit, closeVisit, participants } = useDraw();
  // Los juegos ocupan toda la pantalla: sin barra inferior.
  const immersive = pathname.startsWith('/decidir/');

  return (
    <>
      <OfflineBanner />
      <UpdatePrompt />
      {!name ? (
        <NameGate />
      ) : (
        <>
          <div className={immersive ? '' : 'pb-[calc(env(safe-area-inset-bottom)+7rem)]'}>
            <AnimatedRoutes />
          </div>
          {!immersive && <BottomNav />}
          <VisitSheet
            open={!!pendingVisit}
            onClose={closeVisit}
            draft={
              pendingVisit
                ? { restaurantId: pendingVisit.restaurant.id, method: pendingVisit.method, decidedBy: pendingVisit.decidedBy, attendees: participants }
                : undefined
            }
          />
        </>
      )}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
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
    </QueryClientProvider>
  );
}
