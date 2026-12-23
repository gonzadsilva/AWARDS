import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Clapperboard, Crown, ShieldCheck } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { DemoBadge } from '../ui/Bits';
import BrandLogo, { LOGO_URL } from '../BrandLogo';
import Trophy from '../fx/Trophy';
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

/* ──────────────────── Todos los nominados + ganador ──────────────────── */

type StagePhase = 'idle' | 'spin' | 'lock' | 'blackout' | 'reveal';
type TileState = 'normal' | 'lit' | 'dim' | 'winner' | 'out';

const TILE_ANIM: Record<TileState, { opacity: number; scale: number; y: number }> = {
  normal: { opacity: 1, scale: 1, y: 0 },
  lit: { opacity: 1, scale: 1.06, y: -6 },
  dim: { opacity: 0.4, scale: 0.97, y: 0 },
  winner: { opacity: 1, scale: 1.12, y: -10 },
  out: { opacity: 0.12, scale: 0.92, y: 0 },
};

/** Tarjeta de un nominado dentro de "todos los nominados". */
function NomineeTile({ nominee, category, state, index }: { nominee: Nominee; category: Category; state: TileState; index: number }) {
  const isClip = category.kind === 'clip';
  const thumb = isClip ? autoThumbnail(nominee.video_type, nominee.video_url, nominee.thumbnail_url) : null;
  const border =
    state === 'winner'
      ? 'border-gold shadow-gold'
      : state === 'lit'
        ? 'border-neon shadow-neon-lg bg-neon/10'
        : 'border-white/10';
  return (
    <motion.li
      className={`${isClip ? 'w-[calc(50%-0.4rem)] sm:w-56 xl:w-64' : 'w-[calc(50%-0.4rem)] sm:w-44 lg:w-52'}`}
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={TILE_ANIM[state]}
      transition={state === 'normal' ? { delay: 0.25 + index * 0.1, duration: 0.5, ease } : { duration: 0.18 }}
    >
      <div className={`card relative overflow-hidden transition-[border-color,box-shadow,background-color] duration-150 ${border}`}>
        {isClip ? (
          <div className="relative aspect-video w-full overflow-hidden bg-black">
            {thumb ? (
              <img src={thumb} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-forest/40 via-abyss to-black">
                <Clapperboard className="h-7 w-7 text-neon/50" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <span className="absolute left-2 top-2 font-display text-[10px] font-black text-snow/70">{pad2(index + 1)}</span>
          </div>
        ) : (
          <div className="flex justify-center pt-5">
            <Avatar
              name={nominee.name}
              src={nominee.avatar_url}
              gold={state === 'winner'}
              ring={state === 'lit'}
              className="!h-16 !w-16 !text-lg sm:!h-24 sm:!w-24 sm:!text-2xl"
            />
          </div>
        )}
        <div className={`px-3 pb-3 text-center ${isClip ? 'pt-2.5' : 'pt-3'}`}>
          <p className="line-clamp-2 font-display text-xs font-bold uppercase leading-tight tracking-tight sm:text-sm">{nominee.name}</p>
          {nominee.stat_value && (
            <p className="mt-1 font-display text-sm font-extrabold text-neon sm:text-base">
              {nominee.stat_value}
              {category.stat_label && <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-snow/45">{category.stat_label}</span>}
            </p>
          )}
        </div>
      </div>
    </motion.li>
  );
}

/** "Y el ganador es…": letras que se enfocan una por una, con un destello metálico que las recorre. */
function SuspenseText({ intense }: { intense: boolean }) {
  const text = 'Y el ganador es';
  const letters = Array.from(text);
  const cls = 'font-display text-[clamp(1.8rem,5vw,4.2rem)] font-black uppercase leading-none tracking-tight';
  return (
    <motion.div
      key="drum"
      className="relative inline-flex items-end"
      exit={{ opacity: 0, scale: 1.15, filter: 'blur(8px)' }}
      transition={{ duration: 0.35 }}
    >
      <motion.p
        className={cls}
        aria-label={`${text}…`}
        animate={intense ? { scale: [1, 1.045, 1] } : { scale: 1 }}
        transition={intense ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
      >
        <span className="relative inline-block">
          {letters.map((ch, i) => (
            <motion.span
              key={i}
              aria-hidden
              className="inline-block"
              initial={{ opacity: 0, y: '0.5em', filter: 'blur(14px)', scale: 1.6 }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }}
              transition={{ delay: i * 0.04, duration: 0.55, ease }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </motion.span>
          ))}
          {/* destello que recorre las letras */}
          <motion.span
            aria-hidden
            className="text-shine pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: letters.length * 0.04 + 0.4 }}
          >
            {letters.map((ch, i) => (
              <span key={i} className="inline-block">
                {ch === ' ' ? '\u00A0' : ch}
              </span>
            ))}
          </motion.span>
        </span>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            aria-hidden
            className="inline-block text-neon"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.2, 1, 0.2], y: [0, '-0.18em', 0] }}
            transition={{ delay: 0.7 + i * 0.15, duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            .
          </motion.span>
        ))}
      </motion.p>
    </motion.div>
  );
}

/** Confeti lanzado desde las dos esquinas de abajo y una lluvia desde arriba. */
function Confetti() {
  const pieces = useMemo(() => {
    const colors = ['#519A5E', '#2A783A', '#FFFFFF', '#C9CCCB', '#8EE09B'];
    const cannon = (side: 'l' | 'r') =>
      Array.from({ length: 46 }, () => {
        const dir = side === 'l' ? 1 : -1;
        return {
          side,
          x: dir * (180 + Math.random() * 620),
          peak: 380 + Math.random() * 420,
          fall: 160 + Math.random() * 380,
          rot: (Math.random() - 0.5) * 1080,
          delay: Math.random() * 0.25,
          dur: 2.2 + Math.random() * 1.4,
          w: 6 + Math.random() * 7,
          h: 10 + Math.random() * 10,
          color: colors[Math.floor(Math.random() * colors.length)],
          round: Math.random() < 0.25,
        };
      });
    const rain = Array.from({ length: 40 }, () => ({
      left: Math.random() * 100,
      drift: (Math.random() - 0.5) * 160,
      rot: (Math.random() - 0.5) * 900,
      delay: 0.3 + Math.random() * 1.2,
      dur: 3 + Math.random() * 2,
      w: 5 + Math.random() * 6,
      h: 9 + Math.random() * 9,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    return { shots: [...cannon('l'), ...cannon('r')], rain };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {pieces.shots.map((p, i) => (
        <motion.span
          key={`s${i}`}
          className={`absolute bottom-0 block ${p.side === 'l' ? 'left-0' : 'right-0'} ${p.round ? 'rounded-full' : 'rounded-[2px]'}`}
          style={{ width: p.w, height: p.round ? p.w : p.h, background: p.color }}
          initial={{ x: 0, y: 20, rotate: 0, opacity: 1 }}
          animate={{ x: [0, p.x * 0.7, p.x], y: [20, -p.peak, -p.peak + p.fall + 300], rotate: p.rot, opacity: [1, 1, 0] }}
          transition={{ duration: p.dur, delay: p.delay, times: [0, 0.35, 1], ease: ['easeOut', 'easeIn'] }}
        />
      ))}
      {pieces.rain.map((p, i) => (
        <motion.span
          key={`r${i}`}
          className="absolute -top-6 block rounded-[2px]"
          style={{ left: `${p.left}%`, width: p.w, height: p.h, background: p.color }}
          initial={{ y: 0, x: 0, rotate: 0, opacity: 0 }}
          animate={{ y: '110vh', x: p.drift, rotate: p.rot, opacity: [0, 1, 1, 0.6] }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'linear' }}
        />
      ))}
    </div>
  );
}

/**
 * Gran revelación, en capas: destello y ondas de choque, rayos de luz girando detrás del
 * trofeo, el trofeo que sube con rebote, la foto con un anillo que late, el nombre en cromo
 * 3D que se arma letra por letra desde el centro (con un destello que lo recorre),
 * la placa de "Ganador" y confeti desde las esquinas.
 */
function WinnerHero({ category, nominee, settings }: { category: Category; nominee: Nominee; settings: EventSettings }) {
  const thumb = category.kind === 'clip' ? autoThumbnail(nominee.video_type, nominee.video_url, nominee.thumbnail_url) : null;
  const letters = Array.from(nominee.name);
  const mid = (letters.length - 1) / 2;
  const nameCls =
    'flex max-w-6xl flex-wrap justify-center font-display text-[clamp(2.6rem,8vw,7.5rem)] font-black uppercase leading-[0.95] tracking-tight';
  const nameDone = 0.75 + (mid + 1) * 0.06 + 0.5;

  return (
    <motion.div
      key="hero"
      className="relative mt-4 flex flex-col items-center"
      initial={{ opacity: 0 }}
      // pequeño "golpe de cámara" en el impacto
      animate={{ opacity: 1, x: [0, -7, 6, -4, 2, 0], y: [0, 3, -3, 2, 0, 0] }}
      transition={{ opacity: { duration: 0.2 }, x: { delay: 0.12, duration: 0.45 }, y: { delay: 0.12, duration: 0.45 } }}
    >
      {/* destello + ondas de choque */}
      <motion.div
        className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,rgba(255,255,255,.85)_25%,rgba(81,154,94,.35)_55%,transparent_75%)]"
        initial={{ opacity: 1, scale: 0.6 }}
        animate={{ opacity: 0, scale: 1.6 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      {[0, 0.15, 0.32].map((d, i) => (
        <motion.span
          key={i}
          aria-hidden
          className={`pointer-events-none absolute left-1/2 top-[22%] h-64 w-64 rounded-full border-2 ${i === 1 ? 'border-neon/70' : 'border-white/60'}`}
          style={{ x: '-50%', y: '-50%' }}
          initial={{ scale: 0.2, opacity: 0.9 }}
          animate={{ scale: 5, opacity: 0 }}
          transition={{ delay: d, duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}

      {/* rayos de luz girando detrás del trofeo */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[22%] h-[44rem] w-[44rem]"
        style={{
          x: '-50%',
          y: '-50%',
          background:
            'repeating-conic-gradient(from 0deg, rgba(255,255,255,.14) 0deg 5deg, transparent 5deg 15deg, rgba(81,154,94,.16) 15deg 20deg, transparent 20deg 30deg)',
          maskImage: 'radial-gradient(circle, black 8%, transparent 62%)',
          WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 62%)',
        }}
        initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
        animate={{ opacity: 1, scale: 1, rotate: 360 }}
        transition={{ opacity: { duration: 0.6, delay: 0.2 }, scale: { duration: 0.9, delay: 0.2, ease }, rotate: { duration: 40, repeat: Infinity, ease: 'linear' } }}
      />

      {/* trofeo */}
      <div className="relative">
        <motion.div
          className="absolute left-1/2 top-1/2 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,.35),rgba(81,154,94,.25)_45%,transparent_70%)]"
          style={{ x: '-50%', y: '-50%' }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1.3, 1], opacity: [0, 1, 0.8] }}
          transition={{ delay: 0.15, duration: 1 }}
        />
        <motion.div
          initial={{ y: 140, scale: 0.3, opacity: 0, rotateY: -90, filter: 'blur(10px)' }}
          animate={{ y: 0, scale: 1, opacity: 1, rotateY: 0, filter: 'blur(0px)' }}
          transition={{ delay: 0.1, type: 'spring', stiffness: 120, damping: 11 }}
          style={{ transformPerspective: 800 }}
        >
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ delay: 1.4, duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
            <Trophy variant="gold" className="h-32 w-24 sm:h-44 sm:w-36" />
          </motion.div>
        </motion.div>
      </div>

      {/* foto / miniatura */}
      <motion.div
        className="relative -mt-3"
        initial={{ scale: 0, opacity: 0, rotate: -20 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ delay: 0.45, type: 'spring', stiffness: 220, damping: 13 }}
      >
        <motion.span
          aria-hidden
          className={`absolute inset-0 border-2 border-gold/70 ${thumb ? 'rounded-2xl' : 'rounded-full'}`}
          animate={{ scale: [1, 1.35], opacity: [0.8, 0] }}
          transition={{ delay: 0.9, duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
        />
        {thumb ? (
          <img src={thumb} alt="" className="h-24 w-auto rounded-2xl object-cover ring-2 ring-gold ring-offset-4 ring-offset-abyss sm:h-32" />
        ) : (
          <Avatar name={nominee.name} src={nominee.avatar_url} gold className="!h-24 !w-24 !text-2xl sm:!h-32 sm:!w-32 sm:!text-3xl" />
        )}
      </motion.div>

      {/* nombre: cromo 3D, se arma desde el centro */}
      <div className="relative mt-7" style={{ perspective: 900 }}>
        <h2 className={`platinum-3d ${nameCls}`} aria-label={nominee.name}>
          {letters.map((ch, i) => (
            <motion.span
              key={i}
              aria-hidden
              className="text-platinum inline-block"
              style={{ transformOrigin: '50% 100%' }}
              initial={{ opacity: 0, rotateX: -100, y: '-0.4em', scale: 1.4, filter: 'blur(10px)' }}
              animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1, filter: 'blur(0px)' }}
              transition={{ delay: 0.75 + Math.abs(i - mid) * 0.06, type: 'spring', stiffness: 170, damping: 15 }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </motion.span>
          ))}
        </h2>
        {/* destello que recorre el nombre */}
        <motion.div
          aria-hidden
          className={`text-shine pointer-events-none absolute inset-0 ${nameCls}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: nameDone }}
        >
          {letters.map((ch, i) => (
            <span key={i} className="inline-block">
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </motion.div>
      </div>

      {/* placa */}
      <motion.div
        className="mt-7 flex items-center gap-3"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: nameDone - 0.2, duration: 0.5, ease }}
      >
        <motion.span
          className="h-px bg-gradient-to-r from-transparent to-gold/70"
          initial={{ width: 0 }}
          animate={{ width: 72 }}
          transition={{ delay: nameDone, duration: 0.6, ease }}
        />
        <span className="chip border-gold/50 bg-gold/10 !px-4 !py-1.5 !text-[11px] text-gold shadow-gold">
          <Crown className="h-3.5 w-3.5" /> Ganador · {settings.event_name} {settings.event_year}
        </span>
        <motion.span
          className="h-px bg-gradient-to-l from-transparent to-gold/70"
          initial={{ width: 0 }}
          animate={{ width: 72 }}
          transition={{ delay: nameDone, duration: 0.6, ease }}
        />
      </motion.div>

      <Confetti />
    </motion.div>
  );
}

/**
 * "Todos los nominados" y la revelación del ganador comparten esta pantalla.
 * Con `winner` (al avanzar a "Revelar ganador"): una luz recorre a los nominados, frena
 * en el ganador y arranca la animación del trofeo. Sin `winner`, solo muestra a todos juntos.
 * El ganador sale del servidor (ya publicado): acá no se elige ni se calcula nada.
 */
function FinalStage({
  category,
  number,
  nominees,
  winner,
  pending,
  settings,
}: {
  category: Category;
  number: number;
  nominees: Nominee[];
  winner: Nominee | null;
  /** Ganador todavía no publicado: se avisa en pantalla. */
  pending: boolean;
  settings: EventSettings;
}) {
  const [phase, setPhase] = useState<StagePhase>('idle');
  const [lit, setLit] = useState(-1);
  const ids = nominees.map((n) => n.id).join(',');
  const winnerIdx = winner ? Math.max(0, nominees.findIndex((n) => n.id === winner.id)) : -1;

  useEffect(() => {
    if (!winner) {
      setPhase('idle');
      setLit(-1);
      return;
    }
    const n = Math.max(1, nominees.length);
    const timers: number[] = [];
    let at = 350;
    if (n > 1) {
      // Saltos cada vez más lentos, terminando justo en el ganador.
      let hops = 12;
      while ((hops - 1) % n !== winnerIdx) hops++;
      setPhase('spin');
      for (let h = 0; h < hops; h++) {
        const f = h / (hops - 1);
        at += 70 + 380 * Math.pow(f, 2.4);
        const i = h % n;
        timers.push(window.setTimeout(() => setLit(i), at));
      }
      at += 350;
    }
    timers.push(window.setTimeout(() => {
      setLit(winnerIdx);
      setPhase('lock');
    }, at));
    // Apagón breve antes del golpe de la revelación.
    timers.push(window.setTimeout(() => setPhase('blackout'), at + 1300));
    timers.push(window.setTimeout(() => setPhase('reveal'), at + 1800));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // Se reinicia solo si cambia la terna o el ganador (no con cada refresco de datos).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winner?.id, ids, winnerIdx]);

  const tileState = (i: number): TileState => {
    if (phase === 'spin') return i === lit ? 'lit' : 'dim';
    if (phase === 'lock' || phase === 'blackout') return i === winnerIdx ? 'winner' : 'out';
    return 'normal';
  };
  const suspense = phase === 'spin' || phase === 'lock' || phase === 'blackout';

  return (
    <div className="relative flex w-full flex-col items-center text-center">
      {winner && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {[
            { c: 'rgba(81,154,94,.2)', r: [-28, 28, -28], d: 2.6 },
            { c: 'rgba(255,255,255,.16)', r: [24, -24, 24], d: 2.2 },
          ].map((b, i) => (
            <motion.div
              key={i}
              className="absolute -top-1/3 left-1/2 h-[160vh] w-[60vw] origin-top -translate-x-1/2"
              style={{ background: `linear-gradient(to bottom, ${b.c}, transparent 70%)`, clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)' }}
              animate={phase === 'reveal' ? { rotate: 0, opacity: 0.7 } : { rotate: b.r }}
              transition={phase === 'reveal' ? { duration: 0.6 } : { duration: b.d, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
          {phase === 'reveal' && <Particles density={1} gold />}
        </div>
      )}
      <AnimatePresence>
        {phase === 'blackout' && (
          <motion.div
            key="blackout"
            className="pointer-events-none fixed inset-0 z-10 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.94 }}
            exit={{ opacity: 0, transition: { duration: 0.6 } }}
            transition={{ duration: 0.35, ease: 'easeIn' }}
          />
        )}
      </AnimatePresence>

      <div className="relative flex w-full flex-col items-center">
        <span className={`chip bg-abyss/80 !px-3 !py-1.5 text-snow/80 ${winner ? 'border-gold/30' : 'border-neon/30'}`}>
          <CategoryIcon name={category.icon} className={`h-3.5 w-3.5 ${winner ? 'text-gold' : 'text-neon'}`} />
          Terna {pad2(number)} · {category.name}
        </span>

        <AnimatePresence mode="wait">
          {phase !== 'reveal' ? (
            <motion.div key="board" className="flex w-full flex-col items-center" exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.35 }}>
              <div className="mt-4 h-[clamp(2.6rem,6vw,5rem)]">
                <AnimatePresence mode="wait">
                  {suspense ? (
                    <SuspenseText key="drum" intense={phase !== 'spin'} />
                  ) : (
                    <motion.h2
                      key="title"
                      className="font-display text-[clamp(1.8rem,5vw,4.2rem)] font-black uppercase leading-none tracking-tight"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.5, ease }}
                    >
                      Los <span className="text-neon-gradient">nominados</span>
                    </motion.h2>
                  )}
                </AnimatePresence>
              </div>

              {nominees.length > 0 ? (
                <ul className="mt-6 flex w-full max-w-7xl flex-wrap justify-center gap-3 sm:mt-10 sm:gap-5">
                  {nominees.map((n, i) => (
                    <NomineeTile key={n.id} nominee={n} category={category} index={i} state={tileState(i)} />
                  ))}
                </ul>
              ) : (
                <p className="mt-8 text-sm text-snow/50">Los nominados se anunciarán muy pronto.</p>
              )}

              {pending && (
                <motion.p
                  className="chip mt-8 border-white/15 bg-white/5 !px-4 !py-1.5 !text-[11px] text-snow/60"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.9 }}
                >
                  Ganador por anunciar
                </motion.p>
              )}
            </motion.div>
          ) : (
            winner && <WinnerHero category={category} nominee={winner} settings={settings} />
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
          Salir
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
    // Misma posición y mismo componente para las dos: así React conserva la pantalla y
    // la revelación ocurre sobre "todos los nominados".
    case 'lineup':
    case 'winner':
      return (
        <FinalStage
          category={slide.category}
          number={slide.number}
          nominees={slide.nominees}
          winner={slide.type === 'winner' ? slide.nominee : null}
          pending={slide.type === 'lineup' && !slide.hasWinner && KIND_INFO[slide.category.kind].winner}
          settings={settings}
        />
      );
    case 'mods':
      return <ModsSlide category={slide.category} mods={slide.mods} />;
    case 'end':
      return <EndSlide settings={settings} onRestart={onRestart} onExit={onExit} />;
  }
}
