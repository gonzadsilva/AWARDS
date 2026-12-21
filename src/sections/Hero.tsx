import { motion } from 'framer-motion';
import { ChevronDown, Sparkles } from 'lucide-react';
import Particles from '../components/fx/Particles';
import Trophy from '../components/fx/Trophy';
import Countdown from '../components/Countdown';
import { useData } from '../context/DataContext';
import { useGoToSection } from '../components/layout/Navbar';

const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const { settings } = useData();
  const go = useGoToSection();
  const words = settings.event_name.trim().split(/\s+/);
  const accent = words.length > 1 ? words.pop()! : '';
  const main = words.join(' ');

  return (
    <section id="inicio" className="relative isolate flex min-h-[100svh] items-center overflow-hidden pb-16 pt-24 sm:pt-28">
      {/* fondo cinematográfico */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(57,255,20,.20),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_100%,rgba(16,42,24,.9),transparent_70%)]" />
        <div className="absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]" />
        <div className="absolute left-1/2 top-[18%] h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-neon/[0.08] blur-[100px]" />
        {/* haces de luz */}
        <div className="absolute -top-20 left-[18%] h-[120%] w-24 -rotate-[18deg] bg-gradient-to-b from-neon/20 via-neon/5 to-transparent blur-2xl animate-pulse-glow" />
        <div className="absolute -top-20 right-[18%] h-[120%] w-24 rotate-[18deg] bg-gradient-to-b from-neon/20 via-neon/5 to-transparent blur-2xl animate-pulse-glow [animation-delay:1.5s]" />
        <Particles density={1.1} />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-abyss to-transparent" />
      </div>

      <div className="container-x relative flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          className="chip border-neon/30 bg-neon/5 px-3 py-1.5 !text-[10px] text-snow/80 backdrop-blur sm:!text-[11px]"
        >
          <Sparkles className="h-3 w-3 text-neon" />
          Edición {settings.event_year} · Organizado por <span className="text-neon">{settings.organizer_name}</span>
        </motion.div>

        {/* escenario del trofeo */}
        <div className="relative mt-6 grid place-items-center sm:mt-8">
          <div
            className="absolute h-64 w-64 animate-spin-slow rounded-full opacity-70 sm:h-80 sm:w-80"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(57,255,20,.16) 0deg 4deg, transparent 4deg 18deg)',
              maskImage: 'radial-gradient(circle, black 20%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 70%)',
            }}
          />
          <div className="absolute h-48 w-48 rounded-full border border-neon/20 sm:h-60 sm:w-60" />
          <div className="absolute h-36 w-36 rounded-full border border-neon/10 sm:h-44 sm:w-44" />
          <motion.div
            initial={{ opacity: 0, scale: 0.7, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: 0.15 }}
            className="relative animate-floaty"
          >
            <Trophy className="h-40 w-32 sm:h-52 sm:w-44" />
          </motion.div>
          <div className="absolute -bottom-3 h-6 w-40 rounded-[50%] bg-neon/30 blur-xl" />
        </div>

        <h1 className="mt-8 font-display font-black uppercase leading-[0.88] tracking-[-0.03em]">
          <motion.span
            className="block text-[clamp(2.9rem,12.5vw,8.5rem)] text-snow [text-shadow:0_0_40px_rgba(57,255,20,.25)]"
            initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.9, ease, delay: 0.3 }}
          >
            {main}
          </motion.span>
          {accent && (
            <motion.span
              className="text-neon-gradient text-glow block bg-[length:200%_auto] text-[clamp(2.9rem,12.5vw,8.5rem)] animate-shimmer"
              initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.9, ease, delay: 0.45 }}
            >
              {accent}
            </motion.span>
          )}
        </h1>

        <motion.p
          className="mt-6 max-w-2xl font-display text-sm font-semibold uppercase tracking-[0.18em] text-snow sm:text-lg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.8 }}
        >
          {settings.subtitle}
        </motion.p>
        <motion.p
          className="mt-4 max-w-xl text-sm leading-relaxed text-snow/60 sm:text-base"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85, duration: 0.8 }}
        >
          {settings.description}
        </motion.p>

        <motion.div
          className="mt-9 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1, duration: 0.7, ease }}
        >
          <button onClick={() => go('categorias')} className="btn-neon !px-7 !py-4">
            Explorar categorías
          </button>
          <button onClick={() => go('nominados')} className="btn-ghost !px-7 !py-4">
            Ver nominados
          </button>
        </motion.div>

        <motion.div
          className="mt-12 rounded-3xl border border-white/[0.06] bg-graphite/40 px-5 py-6 backdrop-blur-md sm:px-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.15, duration: 0.7, ease }}
        >
          <Countdown date={settings.event_date} />
        </motion.div>

        <button
          onClick={() => go('categorias')}
          className="mt-10 hidden flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-snow/35 transition hover:text-neon sm:flex"
          aria-label="Bajar a las categorías"
        >
          Descubrí los premios
          <ChevronDown className="h-4 w-4 animate-bounce" />
        </button>
      </div>
    </section>
  );
}
