import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Trophy from './Trophy';
import BrandLogo, { LOGO_URL } from '../BrandLogo';

const SESSION_KEY = 'lkq_intro_seen';
const DURATION_MS = 1800;

/**
 * Presentación inicial con el logo y el nombre, igual en celular y en PC.
 * Sale cada vez que alguien entra al sitio (una vez por visita: no se repite
 * al navegar entre páginas ni al recargar). Se puede saltear con un toque.
 * Si el sistema pide "reducir movimiento" se muestra igual, sin los movimientos
 * (lo resuelve MotionConfig en App.tsx).
 */
export default function IntroSplash({ name }: { name: string }) {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
      localStorage.removeItem('lkq_intro_seen_at'); // limpieza de la versión anterior (1 vez por día)
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => setShow(false), DURATION_MS);
    return () => clearTimeout(t);
  }, [show]);

  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop()! : '';
  const first = words.join(' ');

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-abyss"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45 } }}
          onClick={() => setShow(false)}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(42,120,58,.45),transparent_55%)]" />
          <div className="relative flex flex-col items-center px-6 text-center">
            <motion.div
              initial={{ y: 24, scale: 0.7, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {LOGO_URL ? <BrandLogo className="h-28 sm:h-36" framed={false} /> : <Trophy className="h-36 w-28 sm:h-44 sm:w-36" />}
            </motion.div>
            <div className="mt-7 overflow-hidden">
              <motion.h1
                className="font-display text-4xl font-black uppercase tracking-tight sm:text-6xl"
                initial={{ y: '110%' }}
                animate={{ y: 0 }}
                transition={{ delay: 0.35, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="text-snow">{first}</span> {last && <span className="text-neon-gradient">{last}</span>}
              </motion.h1>
            </div>
            <motion.div
              className="mt-5 h-px w-48 origin-center bg-gradient-to-r from-transparent via-neon to-transparent"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.7, duration: 0.6 }}
            />
          </div>
          <button
            className="absolute bottom-6 right-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-snow/40 hover:text-snow"
            onClick={() => setShow(false)}
          >
            Saltear
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
