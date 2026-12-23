import { lazy, Suspense, useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { DataProvider } from './context/DataContext';
import { VotesProvider } from './context/VotesContext';
import PublicLayout from './components/layout/PublicLayout';
import Home from './pages/Home';
import CategoryPage from './pages/CategoryPage';
import NotFound from './pages/NotFound';
import Spinner from './components/ui/Spinner';
import { scrollToTarget } from './lib/smoothScroll';

// El panel se carga aparte: los visitantes nunca descargan su código.
const AdminApp = lazy(() => import('./admin/AdminApp'));
// El modo presentación también va aparte (solo lo descarga quien lo abre).
const Presentation = lazy(() => import('./pages/Presentation'));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        // Espera a que se pinte la sección.
        requestAnimationFrame(() => scrollToTarget(el));
        return;
      }
    }
    scrollToTarget(0, { immediate: true });
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ScrollManager />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <div className="grid min-h-dvh place-items-center">
                  <Spinner label="Cargando panel…" />
                </div>
              }
            >
              <AdminApp />
            </Suspense>
          }
        />
        <Route
          element={
            <DataProvider>
              <Outlet />
            </DataProvider>
          }
        >
          <Route
            path="presentacion"
            element={
              <Suspense
                fallback={
                  <div className="grid min-h-dvh place-items-center">
                    <Spinner label="Cargando presentación…" />
                  </div>
                }
              >
                <Presentation />
              </Suspense>
            }
          />
          <Route
            element={
              <VotesProvider>
                <PublicLayout />
              </VotesProvider>
            }
          >
            <Route index element={<Home />} />
            <Route path="categoria/:slug" element={<CategoryPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </MotionConfig>
  );
}
