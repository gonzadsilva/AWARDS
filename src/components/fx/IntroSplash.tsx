import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Trophy from './Trophy';

const KEY = 'lkq_intro_seen';

/** Presentación inicial (una vez por sesión, se puede saltear). */
export default function IntroSplash({ name }: { name: string }) {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      return sessionStorage.getItem(KEY) !== '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => setShow(false), 3000);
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
          exit={{ opacity: 0, transition: { duration: 0.7 } }}
          onClick={() => setShow(false)}
        >
          <motion.div
            className="absolute h-[140vmax] w-[140vmax] rounded-full"
            style={{ background: 'conic-gradient(from 0deg, transparent, rgba(57,255,20,.12), transparent 20%, rgba(57,255,20,.08), transparent 45%, rgba(57,255,20,.12), transparent 70%)' }}
            initial={{ rotate: 0, opacity: 0 }}
            animate={{ rotate: 60, opacity: 1 }}
            transition={{ duration: 3, ease: 'easeOut' }}
          />
          <motion.div
            className="absolute h-72 w-72 rounded-full bg-neon/20 blur-3xl"
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 1.6, 1.1], opacity: [0, 1, 0.6] }}
            transition={{ duration: 1.6 }}
          />
          <div className="relative flex flex-col items-center px-6 text-center">
            <motion.div
              initial={{ y: 40, scale: 0.6, opacity: 0, filter: 'blur(12px)' }}
              animate={{ y: 0, scale: 1, opacity: 1, filter: 'blur(0px)' }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            >
              <Trophy className="h-40 w-32 sm:h-52 sm:w-44" />
            </motion.div>
            <div className="mt-8 overflow-hidden">
              <motion.h1
                className="font-display text-4xl font-black uppercase tracking-tight sm:text-6xl"
                initial={{ y: '110%' }}
                animate={{ y: 0 }}
                transition={{ delay: 0.7, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="text-snow">{first}</span> {last && <span className="text-neon-gradient text-glow">{last}</span>}
              </motion.h1>
            </div>
            <motion.div
              className="mt-5 h-px w-48 bg-gradient-to-r from-transparent via-neon to-transparent"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 1.3, duration: 0.8 }}
            />
            <motion.p
              className="eyebrow mt-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.6 }}
            >
              La ceremonia está por comenzar
            </motion.p>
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
