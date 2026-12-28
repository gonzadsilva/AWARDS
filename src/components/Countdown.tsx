import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, ExternalLink, Radio, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import AddToCalendar from './AddToCalendar';

function diff(target: number) {
  const ms = Math.max(0, target - Date.now());
  return {
    done: ms === 0,
    d: Math.floor(ms / 86_400_000),
    h: Math.floor((ms / 3_600_000) % 24),
    m: Math.floor((ms / 60_000) % 60),
    s: Math.floor((ms / 1000) % 60),
  };
}

function Unit({ value, label }: { value: number; label: string }) {
  const v = String(value).padStart(2, '0');
  return (
    <div className="flex flex-col items-center">
      <div className="relative grid h-16 w-14 place-items-center overflow-hidden rounded-xl border border-neon/25 bg-gradient-to-b from-graphite to-abyss shadow-[inset_0_1px_0_rgba(255,255,255,.06),0_0_24px_rgba(81,154,94,.08)] sm:h-20 sm:w-[4.5rem]">
        {/* Primero se va el número anterior (baja un poco y se desvanece) y recién
            después entra el nuevo desde arriba: nunca hay dos números a la vez. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={v}
            initial={{ y: '-28%', opacity: 0, filter: 'blur(4px)' }}
            animate={{ y: '0%', opacity: 1, filter: 'blur(0px)', transition: { duration: 0.28, ease: 'easeOut' } }}
            exit={{ y: '28%', opacity: 0, filter: 'blur(4px)', transition: { duration: 0.16, ease: 'easeIn' } }}
            className="absolute inset-0 grid place-items-center font-display text-2xl font-extrabold tabular-nums text-snow sm:text-3xl"
          >
            {v}
          </motion.span>
        </AnimatePresence>
        <span className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px bg-black/50" />
      </div>
      <span className="mt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-snow/40">{label}</span>
    </div>
  );
}

function LiveNow({ stream }: { stream: { url: string; label: string } | null }) {
  return (
    <div className="inline-flex flex-col items-center gap-3">
      <span className="chip border-red-500/50 bg-red-500/15 text-red-300">
        <Radio className="h-3 w-3 animate-pulse" /> En vivo
      </span>
      <span className="font-display text-2xl font-black uppercase text-neon-gradient text-glow sm:text-3xl">¡La gala está en vivo!</span>
      <span className="max-w-sm text-sm text-snow/60">Los ganadores aparecen en la web a medida que se anuncian.</span>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {stream && (
          <a href={stream.url} target="_blank" rel="noopener noreferrer" className="btn-neon !px-5 !py-3 !text-[11px]">
            <ExternalLink className="h-4 w-4" /> Mirala en {stream.label}
          </a>
        )}
        <Link to="/#ganadores" className="btn-subtle !px-5 !py-3 !text-[11px]">
          <Trophy className="h-4 w-4 text-gold" /> Ver ganadores
        </Link>
      </div>
    </div>
  );
}

export default function Countdown({
  date,
  live = false,
  stream = null,
  eventName = 'LUKAQUU AWARDS',
}: {
  date: string | null;
  live?: boolean;
  stream?: { url: string; label: string } | null;
  eventName?: string;
}) {
  const target = date ? new Date(date).getTime() : NaN;
  const valid = Number.isFinite(target);
  const [t, setT] = useState(() => (valid ? diff(target) : null));

  useEffect(() => {
    if (!valid) return;
    setT(diff(target));
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target, valid]);

  if (live) return <LiveNow stream={stream} />;

  if (!valid || !t) {
    return (
      <div className="inline-flex flex-col items-center">
        <span className="eyebrow mb-3 text-snow/50">Fecha de la ceremonia</span>
        <span className="font-display text-3xl font-black uppercase tracking-tight text-neon-gradient text-glow sm:text-4xl">
          Muy pronto
        </span>
      </div>
    );
  }

  const when = new Date(target).toLocaleString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (t.done) {
    return (
      <div className="inline-flex flex-col items-center gap-2">
        <span className="chip border-red-500/50 bg-red-500/15 text-red-300">
          <Radio className="h-3 w-3 animate-pulse" /> En vivo
        </span>
        <span className="font-display text-2xl font-black uppercase text-neon-gradient text-glow sm:text-3xl">
          ¡La ceremonia ya comenzó!
        </span>
        {stream && (
          <a href={stream.url} target="_blank" rel="noopener noreferrer" className="btn-subtle mt-1 !px-5 !py-2.5 !text-[11px]">
            <ExternalLink className="h-4 w-4 text-neon" /> Mirala en {stream.label}
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center">
      <span className="eyebrow mb-4 flex items-center gap-2 text-snow/60">
        <CalendarClock className="h-3.5 w-3.5 text-neon" />
        <span className="first-letter:uppercase">{when} hs</span>
      </span>
      <div className="flex items-start gap-2 sm:gap-3" aria-label="Cuenta regresiva para la ceremonia">
        <Unit value={t.d} label="Días" />
        <Unit value={t.h} label="Horas" />
        <Unit value={t.m} label="Min" />
        <Unit value={t.s} label="Seg" />
      </div>
      <div className="mt-5">
        <AddToCalendar
          event={{
            title: `${eventName} · Gala en vivo`,
            start: new Date(target),
            details: 'La gala de premiación en vivo. Los ganadores se revelan durante la transmisión.',
            url: stream?.url ?? (typeof window !== 'undefined' ? window.location.origin : undefined),
          }}
        />
      </div>
    </div>
  );
}
