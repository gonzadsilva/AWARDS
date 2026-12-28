import { motion } from 'framer-motion';
import { ChevronDown, Sparkles } from 'lucide-react';
import Particles from '../components/fx/Particles';
import copaUrl from '../assets/copa.webp';
import Countdown from '../components/Countdown';
import { streamLink } from '../lib/live';
import BrandLogo, { LOGO_URL } from '../components/BrandLogo';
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
      {/* Fondo: solo gradientes estáticos (sin filtros blur, que eran lo más pesado). */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(42,120,58,.45),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(81,154,94,.16),transparent_40%)]" />
        <div className="absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]" />
        {/* haces de luz */}
        <div className="absolute -top-10 left-[14%] h-[115%] w-40 -rotate-[18deg] bg-[linear-gradient(to_bottom,rgba(81,154,94,.22),transparent_75%)] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]" />
        <div className="absolute -top-10 right-[14%] h-[115%] w-40 rotate-[18deg] bg-[linear-gradient(to_bottom,rgba(81,154,94,.22),transparent_75%)] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]" />
        <Particles density={0.7} />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-abyss to-transparent" />
      </div>

      <div className="container-x relative flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="flex items-center gap-3 rounded-full border border-neon/30 bg-abyss/70 py-1.5 pl-1.5 pr-4"
        >
          {LOGO_URL ? (
            <BrandLogo className="h-6" framed={false} alt={settings.organizer_name} />
          ) : (
            <Sparkles className="ml-2 h-3.5 w-3.5 text-neon" />
          )}
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-snow/80 sm:text-[11px]">
            <span className="text-neon">{settings.organizer_name}</span> presenta · Edición {settings.event_year}
          </span>
        </motion.div>

        {/* escenario del trofeo */}
        <div className="relative mt-6 grid place-items-center sm:mt-8">
          <div
            className="absolute h-64 w-64 animate-spin-slow rounded-full opacity-60 will-change-transform sm:h-80 sm:w-80"
            style={{
              background: 'repeating-conic-gradient(from 0deg, rgba(81,154,94,.18) 0deg 4deg, transparent 4deg 18deg)',
              maskImage: 'radial-gradient(circle, black 20%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 70%)',
            }}
          />
          <div className="absolute h-48 w-48 rounded-full border border-neon/25 sm:h-60 sm:w-60" />
          <div className="absolute h-36 w-36 rounded-full border border-neon/15 sm:h-44 sm:w-44" />
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, ease }}
            className="relative"
          >
            <div className="animate-floaty will-change-transform">
              <img
                src={copaUrl}
                alt="Copa de los premios"
                width={720}
                height={679}
                decoding="async"
                className="h-44 w-auto drop-shadow-[0_0_22px_rgba(81,154,94,.45)] sm:h-64"
              />
            </div>
          </motion.div>
          <div className="absolute -bottom-3 h-8 w-48 rounded-[50%] bg-[radial-gradient(ellipse,rgba(81,154,94,.45),transparent_70%)]" />
        </div>

        <h1 className="mt-8 font-display font-black uppercase leading-[0.88] tracking-[-0.03em]">
          <motion.span
            className="text-silver block text-[clamp(2.9rem,12.5vw,8.5rem)]"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease, delay: 0.05 }}
          >
            {main}
          </motion.span>
          {accent && (
            <motion.span
              className="glint text-[clamp(2.9rem,12.5vw,8.5rem)]"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease, delay: 0.1 }}
            >
              <span className="text-neon-gradient text-glow inline-block">{accent}</span>
            </motion.span>
          )}
        </h1>

        <motion.p
          className="mt-6 max-w-2xl font-display text-sm font-semibold uppercase tracking-[0.18em] text-snow sm:text-lg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.4 }}
        >
          {settings.subtitle}
        </motion.p>
        <motion.p
          className="mt-4 max-w-xl text-sm leading-relaxed text-mist sm:text-base"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
        >
          {settings.description}
        </motion.p>

        <motion.div
          className="mt-9 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4, ease }}
        >
          <button onClick={() => go('categorias')} className="btn-neon !px-7 !py-4">
            Explorar categorías
          </button>
          <button onClick={() => go('sobre')} className="btn-ghost !px-7 !py-4">
            Sobre el evento
          </button>
        </motion.div>

        <motion.div
          className="mt-12 rounded-3xl border border-white/[0.08] bg-graphite/80 px-5 py-6 sm:px-8"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4, ease }}
        >
          <Countdown date={settings.event_date} live={!!settings.live_now} stream={streamLink(settings)} eventName={settings.event_name} />
        </motion.div>

        <button
          onClick={() => go('categorias')}
          className="mt-10 hidden flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-snow/35 transition hover:text-neon sm:flex"
          aria-label="Bajar a las categorías"
        >
          Descubrí los premios
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
