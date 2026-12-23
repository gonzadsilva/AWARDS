import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { DemoBadge } from '../ui/Bits';
import BrandLogo, { LOGO_URL } from '../BrandLogo';
import Trophy from '../fx/Trophy';
import Burst from '../fx/Burst';
import Particles from '../fx/Particles';
import VideoPlayer from '../VideoPlayer';
import { CategoryIcon } from '../../lib/icons';
import { KIND_INFO } from '../../lib/categoryKinds';
import { autoThumbnail } from '../../lib/video';
import { pad2, type Slide } from '../../lib/presentation';
import { DEVELOPER_NAME } from '../../lib/credits';
import type { Category, EventSettings, Nominee } from '../../lib/types';

const ease = [0.22, 1, 0.36, 1] as const;

/** Número gigante calado de fondo (da escala y orden a cada terna). */
function GhostNumber({ value, gold = false }: { value: string; gold?: boolean }) {
  return (
    // El centrado va en un contenedor aparte: framer-motion maneja el transform del número (escala).
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
      <motion.span
        className="select-none font-display font-black leading-none text-transparent"
        style={{
          fontSize: 'clamp(12rem, 42vw, 38rem)',
          WebkitTextStroke: `2px ${gold ? 'rgba(255,255,255,.08)' : 'rgba(81,154,94,.14)'}`,
        }}
        initial={{ opacity: 0, scale: 1.15 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.1, ease }}
      >
        {value}
      </motion.span>
    </div>
  );
}

/** Título que entra palabra por palabra, desde abajo. */
function RevealTitle({ text, className, delay = 0 }: { text: string; className: string; delay?: number }) {
  const words = text.trim().split(/\s+/);
  return (
    <h2 className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden>
          <motion.span
            className="inline-block"
            initial={{ y: '105%' }}
            animate={{ y: 0 }}
            transition={{ delay: delay + i * 0.08, duration: 0.7, ease }}
          >
            {w}
            {i < words.length - 1 && '\u00A0'}
          </motion.span>
        </span>
      ))}
    </h2>
  );
}

function Eyebrow({ children, gold = false, delay = 0 }: { children: ReactNode; gold?: boolean; delay?: number }) {
  return (
    <motion.p
      className={`eyebrow flex items-center justify-center gap-3 ${gold ? '!text-gold' : ''}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease }}
    >
      <span className={`h-px w-8 bg-gradient-to-r from-transparent ${gold ? 'to-gold' : 'to-neon'}`} />
      {children}
      <span className={`h-px w-8 bg-gradient-to-l from-transparent ${gold ? 'to-gold' : 'to-neon'}`} />
    </motion.p>
  );
}

/* ───────────────────────────── Portada ───────────────────────────── */

function CoverSlide({ settings, totalTernas, onStart }: { settings: EventSettings; totalTernas: number; onStart: () => void }) {
  const words = settings.event_name.trim().split(/\s+/);
  const accent = words.length > 1 ? words.pop()! : '';
  return (
    <div className="relative flex flex-col items-center text-center">
      <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease }}>
        {LOGO_URL ? (
          <BrandLogo className="h-24 sm:h-36" alt={settings.organizer_name} />
        ) : (
          <Trophy className="h-32 w-24 sm:h-44 sm:w-36" />
        )}
      </motion.div>
      <div className="mt-6">
        <Eyebrow delay={0.2}>
          {settings.organizer_name} presenta · Edición {settings.event_year}
        </Eyebrow>
      </div>
      <h1 className="mt-4 font-display font-black uppercase leading-[0.88] tracking-[-0.03em]">
        <motion.span
          className="block text-[clamp(3rem,11vw,9rem)]"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.7, ease }}
        >
          {words.join(' ')}
        </motion.span>
        {accent && (
          <motion.span
            className="text-neon-gradient block text-[clamp(3rem,11vw,9rem)]"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.42, duration: 0.7, ease }}
          >
            {accent}
          </motion.span>
        )}
      </h1>
      <motion.p
        className="mt-6 max-w-xl text-sm text-snow/60 sm:text-lg"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
      >
        {totalTernas ? `${totalTernas} premios. Una sola noche.` : 'Las categorías se anunciarán muy pronto.'}
      </motion.p>
      {totalTernas > 0 && (
        <motion.button
          onClick={onStart}
          className="btn-neon mt-8 !px-7 !py-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.85 }}
        >
          Empezar <ChevronRight className="h-4 w-4" />
        </motion.button>
      )}
    </div>
  );
}

/* ───────────────────────────── Terna ───────────────────────────── */

function TernaSlide({ category, number, total, count }: { category: Category; number: number; total: number; count: number }) {
  const info = KIND_INFO[category.kind];
  return (
    <div className="relative flex w-full flex-col items-center text-center">
      <GhostNumber value={pad2(number)} />
      <div className="relative flex flex-col items-center">
        <motion.div
          className="relative grid h-20 w-20 place-items-center rounded-3xl border border-neon/50 bg-neon/10 text-neon shadow-neon-lg sm:h-24 sm:w-24"
          initial={{ opacity: 0, scale: 0.4, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 14 }}
        >
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-3xl border border-neon/40"
            animate={{ scale: [1, 1.35], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <CategoryIcon name={category.icon} className="h-9 w-9 sm:h-11 sm:w-11" />
        </motion.div>

        <div className="mt-7">
          <Eyebrow delay={0.15}>
            Terna {pad2(number)} de {pad2(total)} · {info.group}
          </Eyebrow>
        </div>

        <RevealTitle
          text={category.name}
          delay={0.25}
          className="mt-4 max-w-6xl text-balance font-display text-[clamp(2.4rem,7.5vw,7rem)] font-black uppercase leading-[0.95] tracking-[-0.02em]"
        />

        <motion.span
          aria-hidden
          className="mt-6 h-1 rounded-full bg-gradient-to-r from-transparent via-neon to-transparent"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 240, opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.8, ease }}
        />

        {category.description && (
          <motion.p
            className="mt-6 max-w-2xl text-base leading-relaxed text-snow/65 sm:text-xl"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.6, ease }}
          >
            {category.description}
          </motion.p>
        )}

        <motion.div
          className="mt-8 flex flex-wrap justify-center gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.95 }}
        >
          <span className="chip border-neon/40 bg-neon/10 !px-3.5 !py-1.5 !text-[11px] text-neon">
            {count ? `${count} ${count === 1 ? 'nominado' : 'nominados'}` : 'Nominados por anunciar'}
          </span>
          <span className="chip border-white/15 bg-white/5 !px-3.5 !py-1.5 !text-[11px] text-snow/70">
            {info.votable ? 'Vota la comunidad' : 'Dato de la comunidad'}
          </span>
        </motion.div>
      </div>
    </div>
  );
}

/* ───────────────────────────── Nominado ───────────────────────────── */

function NomineeDots({ index, count }: { index: number; count: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? 'w-7 bg-neon' : i < index ? 'w-1.5 bg-neon/50' : 'w-1.5 bg-white/15'}`}
        />
      ))}
    </div>
  );
}

function NomineeHeader({ category, number, index, count, center }: { category: Category; number: number; index: number; count: number; center: boolean }) {
  return (
    <motion.div
      className={`flex flex-col gap-3 ${center ? 'items-center' : 'items-center lg:items-start'}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease }}
    >
      <span className="chip border-neon/30 bg-abyss/80 !px-3 !py-1.5 text-snow/75">
        <CategoryIcon name={category.icon} className="h-3.5 w-3.5 text-neon" />
        Terna {pad2(number)} · {category.name}
      </span>
      <div className="flex items-center gap-3">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-neon">
          Nominado {index + 1} de {count}
        </span>
        <NomineeDots index={index} count={count} />
      </div>
    </motion.div>
  );
}

function NomineeSlide({ category, number, nominee, index, count }: { category: Category; number: number; nominee: Nominee; index: number; count: number }) {
  const withVideo = category.kind === 'clip' || !!nominee.video_url;
  const nameCls = 'font-display font-black uppercase leading-[0.95] tracking-[-0.02em] text-balance';

  if (withVideo) {
    return (
      <div className="relative grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
        <GhostNumber value={pad2(index + 1)} />
        <div className="relative lg:order-2">
          <NomineeHeader category={category} number={number} index={index} count={count} center={false} />
          <div className="mt-5 text-center lg:text-left">
            <RevealTitle text={nominee.name} delay={0.15} className={`${nameCls} text-[clamp(2rem,4.6vw,4.5rem)]`} />
            {nominee.is_demo && <DemoBadge className="mt-3" />}
            {nominee.description && (
              <motion.p
                className="mt-4 line-clamp-4 text-sm leading-relaxed text-snow/65 sm:text-lg"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                {nominee.description}
              </motion.p>
            )}
          </div>
        </div>
        <motion.div
          className="relative mx-auto w-full max-w-[calc((100dvh-15rem)*16/9)] lg:order-1"
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.7, ease }}
        >
          <div className="absolute -inset-4 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(81,154,94,.28),transparent_70%)]" />
          <VideoPlayer
            type={nominee.video_type}
            url={nominee.video_url}
            thumbnail={nominee.thumbnail_url}
            title={nominee.name}
            isDemo={nominee.is_demo}
            className="!border-neon/30 shadow-neon-lg"
          />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative flex w-full flex-col items-center text-center">
      <GhostNumber value={pad2(index + 1)} />
      <div className="relative flex flex-col items-center">
        <NomineeHeader category={category} number={number} index={index} count={count} center />
        <motion.div
          className="relative mt-8"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, type: 'spring', stiffness: 160, damping: 15 }}
        >
          <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(81,154,94,.35),transparent_68%)]" />
          <Avatar
            name={nominee.name}
            src={nominee.avatar_url}
            ring
            className="!h-36 !w-36 !text-4xl sm:!h-52 sm:!w-52 sm:!text-6xl"
          />
        </motion.div>
        <RevealTitle text={nominee.name} delay={0.3} className={`${nameCls} mt-8 max-w-5xl text-[clamp(2.4rem,7vw,6.5rem)]`} />
        {nominee.is_demo && <DemoBadge className="mt-3" />}
        {nominee.stat_value && (
          <motion.div
            className="mt-6 inline-flex flex-col items-center rounded-2xl border border-neon/30 bg-neon/5 px-7 py-3"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.6, ease }}
          >
            <span className="font-display text-[clamp(1.8rem,4.5vw,3.5rem)] font-black leading-none text-neon">{nominee.stat_value}</span>
            {category.stat_label && (
              <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-snow/50">{category.stat_label}</span>
            )}
          </motion.div>
        )}
        {nominee.description && (
          <motion.p
            className="mt-5 line-clamp-3 max-w-2xl text-base leading-relaxed text-snow/65 sm:text-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
          >
            {nominee.description}
          </motion.p>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────── Ganador ───────────────────────────── */

function WinnerSlide({ category, number, nominee, settings }: { category: Category; number: number; nominee: Nominee; settings: EventSettings }) {
  // Cada vez que se entra a esta diapositiva se vuelve a hacer el suspenso.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setRevealed(true), 2900);
    return () => window.clearTimeout(t);
  }, []);
  const thumb = category.kind === 'clip' ? autoThumbnail(nominee.video_type, nominee.video_url, nominee.thumbnail_url) : null;
  const letters = Array.from(nominee.name);

  return (
    <div className="relative flex w-full flex-col items-center text-center">
      {/* reflectores */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {[
          { c: 'rgba(81,154,94,.2)', r: [-28, 28, -28], d: 2.6 },
          { c: 'rgba(255,255,255,.16)', r: [24, -24, 24], d: 2.2 },
        ].map((b, i) => (
          <motion.div
            key={i}
            className="absolute -top-1/3 left-1/2 h-[160vh] w-[60vw] origin-top -translate-x-1/2"
            style={{ background: `linear-gradient(to bottom, ${b.c}, transparent 70%)`, clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)' }}
            animate={revealed ? { rotate: 0, opacity: 0.7 } : { rotate: b.r }}
            transition={revealed ? { duration: 0.6 } : { duration: b.d, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
        {revealed && <Particles density={1} gold />}
      </div>

      <div className="relative flex flex-col items-center">
        <span className="chip border-gold/30 bg-abyss/80 !px-3 !py-1.5 text-snow/80">
          <CategoryIcon name={category.icon} className="h-3.5 w-3.5 text-gold" />
          Terna {pad2(number)} · {category.name}
        </span>

        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div key="drum" className="mt-16 sm:mt-20" exit={{ opacity: 0, scale: 1.3 }} transition={{ duration: 0.35 }}>
              <motion.p
                className="font-display text-[clamp(2.2rem,7vw,6.5rem)] font-black uppercase leading-none tracking-tight"
                initial={{ opacity: 0, letterSpacing: '0.4em' }}
                animate={{ opacity: 1, letterSpacing: '-0.01em' }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
              >
                Y el ganador es
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="text-neon"
                    animate={{ opacity: [0.15, 1, 0.15] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }}
                  >
                    .
                  </motion.span>
                ))}
              </motion.p>
              <div className="mx-auto mt-12 h-1 w-64 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full bg-gradient-to-r from-neon to-gold"
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 2.8, ease: 'easeIn' }}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div key="reveal" className="relative mt-6 flex flex-col items-center">
              <motion.div
                className="pointer-events-none fixed inset-0 bg-white"
                initial={{ opacity: 0.85 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.7 }}
              />
              <div className="relative">
                <Burst count={72} gold radius={380} />
                <motion.div
                  initial={{ y: 60, scale: 0.4, opacity: 0, rotate: -8 }}
                  animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 140, damping: 12 }}
                >
                  <Trophy variant="gold" className="h-32 w-24 sm:h-44 sm:w-36" />
                </motion.div>
              </div>
              <motion.div
                className="-mt-3"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.35, type: 'spring', stiffness: 200, damping: 14 }}
              >
                {thumb ? (
                  <img src={thumb} alt="" className="h-24 w-auto rounded-2xl object-cover ring-2 ring-gold ring-offset-4 ring-offset-abyss sm:h-32" />
                ) : (
                  <Avatar name={nominee.name} src={nominee.avatar_url} gold className="!h-24 !w-24 !text-2xl sm:!h-32 sm:!w-32 sm:!text-3xl" />
                )}
              </motion.div>
              <h2
                className="mt-7 flex max-w-6xl flex-wrap justify-center font-display text-[clamp(2.4rem,7.5vw,7rem)] font-black uppercase leading-none tracking-tight"
                aria-label={nominee.name}
              >
                {letters.map((ch, i) => (
                  <motion.span
                    key={i}
                    aria-hidden
                    className="text-gold-gradient inline-block"
                    initial={{ opacity: 0, y: 40, rotateX: -90 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{ delay: 0.5 + i * 0.045, type: 'spring', stiffness: 220, damping: 16 }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </motion.span>
                ))}
              </h2>
              <motion.p
                className="chip mt-6 border-gold/40 bg-gold/10 !px-4 !py-1.5 !text-[11px] text-gold"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1 }}
              >
                Ganador · {settings.event_name} {settings.event_year}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ───────────────────────────── Moderadores ───────────────────────────── */

function ModsSlide({ category, mods }: { category: Category; mods: Nominee[] }) {
  const title = category.name.toLowerCase() === 'moderadores' ? 'mods' : category.name;
  const step = mods.length > 24 ? 0.05 : 0.12;
  return (
    <div className="relative flex w-full max-w-6xl flex-col items-center text-center">
      <motion.span
        className="grid h-20 w-20 place-items-center rounded-3xl border border-neon/50 bg-neon/10 text-neon shadow-neon-lg"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 180, damping: 14 }}
      >
        <ShieldCheck className="h-9 w-9" />
      </motion.span>
      <div className="mt-6">
        <Eyebrow delay={0.15}>Mención especial</Eyebrow>
      </div>
      <h2 className="mt-3 font-display text-[clamp(2.6rem,8vw,7rem)] font-black uppercase leading-[0.95] tracking-tight">
        <motion.span className="inline-block" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6, ease }}>
          Gracias,&nbsp;
        </motion.span>
        <motion.span
          className="text-neon-gradient inline-block"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38, duration: 0.6, ease }}
        >
          {title}
        </motion.span>
      </h2>
      {category.description && (
        <motion.p className="mt-4 max-w-2xl text-base text-snow/60 sm:text-lg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
          {category.description}
        </motion.p>
      )}
      {mods.length > 0 && (
        <ul className="mt-8 flex max-h-[38dvh] flex-wrap justify-center gap-3 overflow-hidden">
          {mods.map((m, i) => (
            <motion.li
              key={m.id}
              className="flex items-center gap-2.5 rounded-full border border-neon/20 bg-white/[0.04] py-1.5 pl-1.5 pr-4"
              initial={{ opacity: 0, y: 16, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.7 + i * step, duration: 0.45, ease }}
            >
              <Avatar name={m.name} src={m.avatar_url} size="sm" className="!h-9 !w-9 !text-[10px]" />
              <span className="font-display text-sm font-bold uppercase tracking-tight sm:text-base">{m.name}</span>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────────────────────────── Cierre ───────────────────────────── */

function EndSlide({ settings, onRestart, onExit }: { settings: EventSettings; onRestart: () => void; onExit: () => void }) {
  return (
    <div className="relative flex flex-col items-center text-center">
      <motion.div initial={{ opacity: 0, y: 30, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, ease }}>
        <div className="animate-floaty">
          <Trophy className="h-36 w-28 sm:h-48 sm:w-40" />
        </div>
      </motion.div>
      <div className="mt-8">
        <Eyebrow delay={0.2}>
          {settings.event_name} {settings.event_year}
        </Eyebrow>
      </div>
      <RevealTitle
        text="¡Gracias por acompañarnos!"
        delay={0.3}
        className="mt-4 max-w-5xl text-balance font-display text-[clamp(2.4rem,7vw,6.5rem)] font-black uppercase leading-[0.95] tracking-[-0.02em]"
      />
      <motion.p className="mt-6 text-sm text-snow/50 sm:text-base" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
        Organiza <span className="font-semibold text-neon">{settings.organizer_name}</span> · Desarrollado por{' '}
        <span className="font-semibold text-snow/80">{DEVELOPER_NAME}</span>
      </motion.p>
      <motion.div className="mt-8 flex flex-wrap justify-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
        <button onClick={onRestart} className="btn-subtle">
          Volver a empezar
        </button>
        <button onClick={onExit} className="btn-neon">
          Ir al sitio
        </button>
      </motion.div>
    </div>
  );
}

/* ───────────────────────────── Selector ───────────────────────────── */

export default function SlideView({
  slide,
  settings,
  totalTernas,
  onStart,
  onRestart,
  onExit,
}: {
  slide: Slide;
  settings: EventSettings;
  totalTernas: number;
  onStart: () => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  switch (slide.type) {
    case 'cover':
      return <CoverSlide settings={settings} totalTernas={totalTernas} onStart={onStart} />;
    case 'terna':
      return <TernaSlide category={slide.category} number={slide.number} total={totalTernas} count={slide.count} />;
    case 'nominee':
      return <NomineeSlide category={slide.category} number={slide.number} nominee={slide.nominee} index={slide.index} count={slide.count} />;
    case 'winner':
      return <WinnerSlide category={slide.category} number={slide.number} nominee={slide.nominee} settings={settings} />;
    case 'mods':
      return <ModsSlide category={slide.category} mods={slide.mods} />;
    case 'end':
      return <EndSlide settings={settings} onRestart={onRestart} onExit={onExit} />;
  }
}
