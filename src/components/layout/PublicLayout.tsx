import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, Database, RotateCcw } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import IntroSplash from '../fx/IntroSplash';
import InAppBanner from './InAppBanner';
import LiveBanner from './LiveBanner';
import { useData } from '../../context/DataContext';
import { startSmoothScroll, stopSmoothScroll } from '../../lib/smoothScroll';

function PreviewBanner() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-amber-400/30 bg-[#1a1505] px-4 py-2.5 text-center text-[11px] text-amber-200 pb-safe sm:text-xs">
      <Database className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px" />
      <strong>MODO VISTA PREVIA:</strong> Supabase todavía no está configurado. Se muestran datos de demostración locales
      y la votación y el panel quedan pendientes de configuración (ver README).
    </div>
  );
}

export default function PublicLayout() {
  const { previewMode, error, reload, settings } = useData();
  // Scroll suave solo en el sitio público (el panel admin usa el scroll normal).
  useEffect(() => {
    startSmoothScroll();
    return stopSmoothScroll;
  }, []);
  return (
    <div className="relative min-h-dvh">
      <IntroSplash name={settings.event_name} />
      <Navbar />
      <InAppBanner />
      {error && (
        <div className="fixed inset-x-0 top-16 z-40 flex justify-center px-4 lg:top-[72px]">
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-red-500/40 bg-red-950 px-4 py-3 text-sm text-red-200 shadow-lg">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button onClick={() => void reload()} className="ml-1 inline-flex items-center gap-1 font-semibold text-red-100 underline">
              <RotateCcw className="h-3.5 w-3.5" /> Reintentar
            </button>
          </div>
        </div>
      )}
      <main>
        <Outlet />
      </main>
      <Footer />
      <LiveBanner />
      {previewMode && <PreviewBanner />}
      {previewMode && <div className="h-14" />}
    </div>
  );
}
