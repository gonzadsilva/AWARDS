import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Trophy as TrophyIcon, Volume2, VolumeX, X } from 'lucide-react';
import { setSoundEnabled, useSoundEnabled } from '../../lib/sound';
import { useData } from '../../context/DataContext';

export const NAV_ITEMS = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'categorias', label: 'Categorías' },
  { id: 'nominados', label: 'Nominados' },
  { id: 'votaciones', label: 'Votaciones' },
  { id: 'ganadores', label: 'Ganadores' },
  { id: 'sobre', label: 'Sobre el evento' },
];

export function useGoToSection() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (id: string) => {
    if (pathname === '/') {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', id === 'inicio' ? '/' : `/#${id}`);
        return;
      }
    }
    navigate(id === 'inicio' ? '/' : `/#${id}`);
  };
}

export function SoundToggle({ className = '' }: { className?: string }) {
  const on = useSoundEnabled();
  return (
    <button
      onClick={() => setSoundEnabled(!on)}
      className={`grid h-10 w-10 place-items-center rounded-xl border transition ${
        on ? 'border-neon/50 bg-neon/10 text-neon shadow-neon' : 'border-white/10 text-snow/50 hover:text-snow'
      } ${className}`}
      aria-pressed={on}
      aria-label={on ? 'Desactivar sonidos de la ceremonia' : 'Activar sonidos de la ceremonia'}
      title={on ? 'Sonidos activados' : 'Sonidos desactivados'}
    >
      {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </button>
  );
}

export default function Navbar() {
  const { settings } = useData();
  const go = useGoToSection();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('inicio');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Resalta la sección visible (solo en la home).
  useEffect(() => {
    if (pathname !== '/') {
      setActive('');
      return;
    }
    const els = NAV_ITEMS.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: [0, 0.25, 0.5] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  const words = settings.event_name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : '';

  const click = (id: string) => {
    setOpen(false);
    go(id);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled || open ? 'border-b border-white/5 bg-abyss/80 backdrop-blur-xl' : 'bg-transparent'
        }`}
      >
        <nav className="container-x flex h-16 items-center justify-between gap-4 lg:h-[72px]" aria-label="Principal">
          <Link to="/" onClick={() => click('inicio')} className="group flex items-center gap-2.5" aria-label="Ir al inicio">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-neon/40 bg-neon/10 text-neon shadow-neon transition group-hover:bg-neon group-hover:text-abyss">
              <TrophyIcon className="h-4 w-4" />
            </span>
            <span className="font-display text-[13px] font-extrabold uppercase tracking-tight sm:text-sm">
              {words.join(' ')} {last && <span className="text-neon">{last}</span>}
            </span>
          </Link>

          <ul className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => click(item.id)}
                  className={`relative rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                    active === item.id ? 'text-neon' : 'text-snow/70 hover:text-snow'
                  }`}
                >
                  {item.label}
                  {active === item.id && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-neon shadow-neon"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <SoundToggle />
            <button onClick={() => click('categorias')} className="btn-neon hidden !px-4 !py-2.5 sm:inline-flex">
              Ver categorías
            </button>
            <button
              onClick={() => setOpen((v) => !v)}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-snow lg:hidden"
              aria-expanded={open}
              aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 bg-abyss/95 pt-20 backdrop-blur-xl lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-grid opacity-40 mask-radial" />
            <ul className="container-x relative flex flex-col gap-1">
              {NAV_ITEMS.map((item, i) => (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i }}
                >
                  <button
                    onClick={() => click(item.id)}
                    className={`flex w-full items-center justify-between border-b border-white/5 py-4 text-left font-display text-xl font-bold uppercase ${
                      active === item.id ? 'text-neon' : 'text-snow'
                    }`}
                  >
                    {item.label}
                    <span className="text-xs text-snow/30">0{i + 1}</span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <div className="container-x relative mt-8">
              <button onClick={() => click('categorias')} className="btn-neon w-full">
                Ver categorías y votar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
