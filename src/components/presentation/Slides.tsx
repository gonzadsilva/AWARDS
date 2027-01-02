import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Crown, Pause, RotateCcw, ShieldCheck } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { DemoBadge } from '../ui/Bits';
import BrandLogo, { LOGO_URL } from '../BrandLogo';
import Trophy from '../fx/Trophy';
import Particles from '../fx/Particles';
import Burst from '../fx/Burst';
import VideoPlayer from '../VideoPlayer';
import ClipThumb from '../ClipThumb';
import TweetEmbed from '../TweetEmbed';
import { CategoryIcon } from '../../lib/icons';
import { KIND_INFO } from '../../lib/categoryKinds';
import { pad2, type Slide } from '../../lib/presentation';
import { OUTRO_COMMUNITY, OUTRO_ROLES } from '../../lib/credits';
import copaUrl from '../../assets/copa.webp';
import { chime, crown, impact, stopRoll, suspense as suspenseSfx, tick } from '../../lib/presentationSfx';
import type { Category, EventSettings, Nominee } from '../../lib/types';
import { fitName, longestWord } from '../../lib/fitText';

const ease = [0.22, 1, 0.36, 1] as const;

/** Título que entra palabra por palabra, desde abajo. */
function RevealTitle({ text, className, delay = 0, style }: { text: string; className: string; delay?: number; style?: CSSProperties }) {
  const words = text.trim().split(/\s+/);
  return (
    <h2 className={`${className} [overflow-wrap:anywhere]`} style={style} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="-mx-[0.12em] -mb-[0.12em] -mt-[0.18em] inline-block overflow-hidden px-[0.12em] pb-[0.2em] pt-[0.18em] align-bottom" aria-hidden>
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
          className="text-silver block text-[clamp(3rem,11vw,9rem)]"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.7, ease }}
        >
          {words.join(' ')}
        </motion.span>
        {accent && (
          <motion.span
            className="glint text-[clamp(3rem,11vw,9rem)]"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.42, duration: 0.7, ease }}
          >
            <span className="text-neon-gradient inline-block">{accent}</span>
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

function TernaSlide({ category, number, total, count, mystery }: { category: Category; number: number; total: number; count: number; mystery: boolean }) {
  const info = KIND_INFO[category.kind];
  return (
    <div className="relative flex w-full flex-col items-center text-center">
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
          className="text-silver mt-4 max-w-6xl text-balance font-display text-[clamp(2.4rem,7.5vw,7rem)] font-black uppercase leading-[0.95] tracking-[-0.02em]"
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
            {mystery ? 'Se revela en vivo' : count ? `${count} ${count === 1 ? 'nominado' : 'nominados'}` : 'Nominados por anunciar'}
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

/**
 * Un nominado. La descripción y la estadística NO van acá: son el dato con el
 * que compite y se muestran recién al anunciar (podio y ganador).
 * El clip tampoco, salvo en las ternas de clips (ahí el clip es lo nominado): en las
 * demás ternas se muestra solo el del ganador, al final (ver WinnerClip).
 * El tweet (p. ej. el twittero del año) sí: es lo que se presenta.
 */
function NomineeSlide({ category, number, nominee, index, count }: { category: Category; number: number; nominee: Nominee; index: number; count: number }) {
  const tweet = category.kind !== 'clip' && nominee.tweet_url ? nominee.tweet_url : null;
  const withVideo = !tweet && category.kind === 'clip';
  const nameCls = 'font-display font-black uppercase leading-[0.95] tracking-[-0.02em] text-balance';

  if (tweet) {
    return (
      <div className="relative grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="relative text-center lg:text-left">
          <NomineeHeader category={category} number={number} index={index} count={count} center={false} />
          <div className="mt-6 flex flex-col items-center gap-5 lg:flex-row lg:items-center">
            <motion.div
              className="relative shrink-0"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 160, damping: 15 }}
            >
              <div className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(81,154,94,.35),transparent_68%)]" />
              <Avatar name={nominee.name} src={nominee.avatar_url} ring className="!h-24 !w-24 !text-3xl sm:!h-32 sm:!w-32 sm:!text-4xl" />
            </motion.div>
            <div className="w-full min-w-0 [container-type:inline-size] lg:flex-1">
              <RevealTitle text={nominee.name} delay={0.25} className={`${nameCls} text-[clamp(2rem,4.6vw,4.5rem)]`} style={fitName(nominee.name, 'clamp(2rem,4.6vw,4.5rem)', undefined, 3)} />
            </div>
          </div>
          {nominee.is_demo && <DemoBadge className="mt-3" />}
        </div>
        <motion.div
          className="relative max-h-[calc(100dvh-13rem)] w-full overflow-y-auto overscroll-contain rounded-2xl"
          data-lenis-prevent
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.35, duration: 0.7, ease }}
        >
          <TweetEmbed url={tweet} />
        </motion.div>
      </div>
    );
  }

  if (withVideo) {
    return (
      <div className="relative grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
        <div className="relative lg:order-2">
          <NomineeHeader category={category} number={number} index={index} count={count} center={false} />
          <div className="mt-5 text-center [container-type:inline-size] lg:text-left">
            <RevealTitle text={nominee.name} delay={0.15} className={`${nameCls} text-[clamp(2rem,4.6vw,4.5rem)]`} style={fitName(nominee.name, 'clamp(2rem,4.6vw,4.5rem)', undefined, 3)} />
            {nominee.is_demo && <DemoBadge className="mt-3" />}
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
      <div className="relative flex w-full flex-col items-center">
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
        <div className="mt-8 w-full max-w-5xl [container-type:inline-size]">
          <RevealTitle text={nominee.name} delay={0.3} className={`${nameCls} text-[clamp(2.4rem,7vw,6.5rem)]`} style={fitName(nominee.name, 'clamp(2.4rem,7vw,6.5rem)', undefined, 2)} />
        </div>
        {nominee.is_demo && <DemoBadge className="mt-3" />}
      </div>
    </div>
  );
}

/* ──────────────────── Todos los nominados + ganador ──────────────────── */

type StagePhase = 'idle' | 'spin' | 'blackout' | 'reveal';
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
            <ClipThumb nominee={nominee} className="absolute inset-0 h-full w-full" />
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
        <div className={`px-3 pb-3 text-center [container-type:inline-size] ${isClip ? 'pt-2.5' : 'pt-3'}`}>
          <p
            className="line-clamp-2 font-display text-xs font-bold uppercase leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-sm"
            style={longestWord(nominee.name) > 8 ? fitName(nominee.name, '0.875rem', '0.7rem') : undefined}
          >
            {nominee.name}
          </p>
        </div>
      </div>
    </motion.li>
  );
}

/** "Y el ganador es…": letras que se enfocan una por una, con un destello metálico que las recorre. */
function SuspenseText({
  intense,
  text = 'Y el ganador es',
  size = 'text-[clamp(1.8rem,5vw,4.2rem)]',
}: {
  intense: boolean;
  text?: string;
  size?: string;
}) {
  const letters = Array.from(text);
  const cls = `font-display ${size} font-black uppercase leading-none tracking-tight`;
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
 * Gran revelación: arriba el nombre de la terna en grande; destello, ondas de choque y un
 * leve golpe de cámara; la foto del ganador; su nombre en cromo 3D que se arma letra por
 * letra desde el centro (con un destello que lo recorre); la placa de "Ganador" y confeti.
 */
function WinnerHero({
  category,
  number,
  nominee,
  settings,
  second = null,
  third = null,
}: {
  category: Category;
  number: number;
  nominee: Nominee;
  settings: EventSettings;
  second?: Nominee | null;
  third?: Nominee | null;
}) {
  const isClip = category.kind === 'clip';
  // letras agrupadas por palabra: así el renglón se corta entre palabras y no en medio de una
  let count = 0;
  const words = nominee.name
    .trim()
    .split(/\s+/)
    .map((w) => Array.from(w).map((ch) => ({ ch, i: count++ })));
  const mid = (count - 1) / 2;
  const nameCls =
    'flex flex-wrap justify-center gap-x-[0.28em] font-display text-[clamp(2.6rem,8vw,7.5rem)] font-black uppercase leading-[0.95] tracking-tight';
  const nameStyle = fitName(nominee.name, 'clamp(2.6rem,8vw,7.5rem)', '1.5rem', 2);
  // una palabra que ni con la letra al mínimo entra, se parte entre letras
  const wordCls = 'inline-flex max-w-full flex-wrap justify-center';
  const nameDone = 0.75 + (mid + 1) * 0.06 + 0.5;

  return (
    <motion.div
      key="hero"
      className="relative flex w-full flex-col items-center"
      initial={{ opacity: 0 }}
      // pequeño "golpe de cámara" en el impacto
      animate={{ opacity: 1, x: [0, -7, 6, -4, 2, 0], y: [0, 3, -3, 2, 0, 0] }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.3 } }}
      transition={{ opacity: { duration: 0.2 }, x: { delay: 0.12, duration: 0.45 }, y: { delay: 0.12, duration: 0.45 } }}
    >
      {/* nombre de la terna, bien visible */}
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: -24, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.15, duration: 0.7, ease }}
      >
        <span className="flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.3em] text-neon sm:text-sm">
          <CategoryIcon name={category.icon} className="h-4 w-4 sm:h-5 sm:w-5" />
          Terna {pad2(number)}
        </span>
        <h3 className="mt-2 max-w-5xl text-balance font-display text-[clamp(1.9rem,4.6vw,4rem)] font-black uppercase leading-[0.95] tracking-tight">
          <span className="text-neon-gradient">{category.name}</span>
        </h3>
      </motion.div>

      {/* foto / logo del ganador (sin efectos), con las ondas del impacto detrás */}
      <div className="relative mt-8 sm:mt-10">
        {[0, 0.15, 0.32].map((d, i) => (
          <motion.span
            key={i}
            aria-hidden
            className={`pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 rounded-full border-2 ${i === 1 ? 'border-neon/70' : 'border-white/60'}`}
            style={{ x: '-50%', y: '-50%' }}
            initial={{ scale: 0.3, opacity: 0.9 }}
            animate={{ scale: 7, opacity: 0 }}
            transition={{ delay: d, duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
        <motion.div
          className="relative"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.6, ease }}
        >
          {isClip ? (
            <ClipThumb nominee={nominee} className="block aspect-video h-28 rounded-2xl ring-2 ring-white/80 sm:h-36" />
          ) : (
            <Avatar name={nominee.name} src={nominee.avatar_url} className="!h-28 !w-28 !text-3xl !ring-2 !ring-white/80 sm:!h-36 sm:!w-36 sm:!text-4xl" />
          )}
        </motion.div>
      </div>

      {/* nombre: cromo 3D, se arma desde el centro */}
      <div className="relative mt-8 w-full max-w-6xl [container-type:inline-size]" style={{ perspective: 900 }}>
        <h2 className={`platinum-3d ${nameCls}`} style={nameStyle} aria-label={nominee.name}>
          {words.map((w, wi) => (
            <span key={wi} className={wordCls} aria-hidden>
              {w.map(({ ch, i }) => (
                <motion.span
                  key={i}
                  className="text-platinum inline-block"
                  style={{ transformOrigin: '50% 100%' }}
                  initial={{ opacity: 0, rotateX: -100, y: '-0.4em', scale: 1.4, filter: 'blur(10px)' }}
                  animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1, filter: 'blur(0px)' }}
                  transition={{ delay: 0.75 + Math.abs(i - mid) * 0.06, type: 'spring', stiffness: 170, damping: 15 }}
                >
                  {ch}
                </motion.span>
              ))}
            </span>
          ))}
        </h2>
        {/* destello que recorre el nombre */}
        <motion.div
          aria-hidden
          className={`text-shine pointer-events-none absolute inset-0 ${nameCls}`}
          style={nameStyle}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: nameDone }}
        >
          {words.map((w, wi) => (
            <span key={wi} className={wordCls}>
              {w.map(({ ch, i }) => (
                <span key={i} className="inline-block">
                  {ch}
                </span>
              ))}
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

      {(second || third) && (
        <motion.div
          className="mt-4 flex flex-wrap justify-center gap-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: nameDone + 0.4, duration: 0.5, ease }}
        >
          {[
            { p: 2, n: second },
            { p: 3, n: third },
          ]
            .filter((x) => x.n)
            .map((x) => (
              <span key={x.p} className="chip border-white/15 bg-white/5 !px-3 !py-1.5 !text-[11px] text-snow/75">
                <span className="text-neon">{x.p}°</span> {x.n!.name}
              </span>
            ))}
        </motion.div>
      )}

      {/* el dato con el que ganó: recién ahora se muestra */}
      {(nominee.stat_value || nominee.description) && (
        <motion.div
          className="mt-5 flex max-w-3xl flex-col items-center gap-2 text-center"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: nameDone + 0.6, duration: 0.5, ease }}
        >
          {nominee.stat_value && (
            <p className="font-display text-[clamp(1.3rem,3vw,2.4rem)] font-black leading-none text-neon">
              {nominee.stat_value}
              {category.stat_label && (
                <span className="ml-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-snow/50">{category.stat_label}</span>
              )}
            </p>
          )}
          {nominee.description && <p className="line-clamp-3 text-base leading-relaxed text-snow/70 sm:text-xl">{nominee.description}</p>}
        </motion.div>
      )}
    </motion.div>
  );
}

/**
 * El clip del ganador: se muestra recién al final de la terna, después de la revelación
 * (en las ternas que no son de clips, los nominados no muestran su clip antes).
 * Junto al clip, su nombre, la placa de ganador y su descripción.
 */
function WinnerClip({ category, number, nominee, settings }: { category: Category; number: number; nominee: Nominee; settings: EventSettings }) {
  const nameCls = 'font-display font-black uppercase leading-[0.95] tracking-[-0.02em] text-balance';
  return (
    <motion.div
      className="relative grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.3 } }}
      transition={{ duration: 0.3 }}
    >
      <div className="relative text-center lg:order-2 lg:text-left">
        <motion.span
          className="inline-flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.3em] text-neon sm:text-sm"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5, ease }}
        >
          <CategoryIcon name={category.icon} className="h-4 w-4 sm:h-5 sm:w-5" />
          Terna {pad2(number)} · {category.name}
        </motion.span>
        <div className="mt-4 [container-type:inline-size]">
          <RevealTitle
            text={nominee.name}
            delay={0.2}
            className={`platinum-3d ${nameCls} text-[clamp(2rem,4.6vw,4.5rem)]`}
            style={fitName(nominee.name, 'clamp(2rem,4.6vw,4.5rem)', undefined, 3)}
          />
        </div>
        <motion.div
          className="mt-5 flex justify-center lg:justify-start"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5, ease }}
        >
          <span className="chip border-gold/50 bg-gold/10 !px-4 !py-1.5 !text-[11px] text-gold shadow-gold">
            <Crown className="h-3.5 w-3.5" /> Ganador · {settings.event_name} {settings.event_year}
          </span>
        </motion.div>
        {(nominee.stat_value || nominee.description) && (
          <motion.div
            className="mt-5 flex flex-col items-center gap-2 lg:items-start"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.5, ease }}
          >
            {nominee.stat_value && (
              <p className="font-display text-[clamp(1.2rem,2.4vw,2rem)] font-black leading-none text-neon">
                {nominee.stat_value}
                {category.stat_label && (
                  <span className="ml-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-snow/50">{category.stat_label}</span>
                )}
              </p>
            )}
            {nominee.description && <p className="line-clamp-5 text-base leading-relaxed text-snow/70 sm:text-lg">{nominee.description}</p>}
          </motion.div>
        )}
      </div>
      <motion.div
        className="relative mx-auto w-full max-w-[calc((100dvh-15rem)*16/9)] lg:order-1"
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.7, ease }}
      >
        <div className="absolute -inset-4 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,.14),transparent_70%)]" />
        <VideoPlayer
          type={nominee.video_type}
          url={nominee.video_url}
          thumbnail={nominee.thumbnail_url}
          title={nominee.name}
          isDemo={nominee.is_demo}
          className="!border-gold/40 shadow-gold"
        />
      </motion.div>
    </motion.div>
  );
}

/* ───────────────────────────── Podio (3° y 2°) ───────────────────────────── */

const PLACE_TEXT: Record<1 | 2 | 3, string> = { 1: '1er puesto', 2: '2do puesto', 3: '3er puesto' };

/** Una columna del podio: el pedestal y, cuando se revela, el nominado arriba. */
function PodiumColumn({
  place,
  nominee,
  category,
  revealed,
  order,
  pending = false,
  dimmed = false,
}: {
  place: 1 | 2 | 3;
  nominee: Nominee | null;
  category: Category;
  revealed: boolean;
  order: number;
  /** Es el puesto que está por revelarse: el "?" late. */
  pending?: boolean;
  /** Otro puesto mientras dura el suspenso: queda en segundo plano. */
  dimmed?: boolean;
}) {
  const height = place === 1 ? 'h-32 sm:h-48' : place === 2 ? 'h-24 sm:h-36' : 'h-16 sm:h-28';
  return (
    <div
      className={`relative flex w-[31%] max-w-[15rem] flex-col items-center transition-opacity duration-500 sm:w-56 ${dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      {/* lo que va arriba del pedestal */}
      <div className="relative flex h-44 w-full flex-col items-center justify-end pb-3 sm:h-56">
        <AnimatePresence mode="wait">
          {revealed && nominee ? (
            <motion.div
              key="who"
              className="relative flex w-full flex-col items-center"
              initial={{ opacity: 0, y: 50, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.8 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 170, damping: 14 }}
            >
              <div className="relative">
                <Burst count={30} radius={150} />
                {category.kind === 'clip' ? (
                  <ClipThumb nominee={nominee} className="block aspect-video h-16 rounded-xl ring-2 ring-white/80 sm:h-24" />
                ) : (
                  <Avatar name={nominee.name} src={nominee.avatar_url} className="!h-16 !w-16 !text-lg !ring-2 !ring-white/80 sm:!h-24 sm:!w-24 sm:!text-2xl" />
                )}
              </div>
              <div className="mt-3 w-full text-center [container-type:inline-size]">
                <p
                  className="line-clamp-2 font-display text-sm font-black uppercase leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-2xl"
                  style={longestWord(nominee.name) > 8 ? fitName(nominee.name, '1.5rem', '0.7rem') : undefined}
                >
                  {nominee.name}
                </p>
              </div>
              {nominee.stat_value && (
                <p className="mt-1 font-display text-xs font-extrabold text-neon sm:text-base">
                  {nominee.stat_value}
                  {category.stat_label && <span className="ml-1 text-[9px] font-semibold uppercase tracking-wider text-snow/45 sm:text-[10px]">{category.stat_label}</span>}
                </p>
              )}
              {nominee.description && (
                <p className="mt-1 line-clamp-2 max-w-[14rem] text-center text-[10px] leading-snug text-snow/65 sm:text-sm">{nominee.description}</p>
              )}
            </motion.div>
          ) : (
            <motion.span
              key="hidden"
              className={`grid h-16 w-16 place-items-center rounded-full border border-dashed font-display text-2xl font-black transition-colors duration-500 sm:h-24 sm:w-24 sm:text-4xl ${
                pending ? 'border-neon/80 bg-neon/10 text-neon shadow-neon-lg' : 'border-white/20 bg-white/[0.03] text-snow/30'
              }`}
              initial={{ opacity: 0 }}
              animate={pending ? { opacity: 1, scale: [1, 1.14, 1] } : { opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.6, filter: 'blur(6px)', transition: { duration: 0.3 } }}
              transition={
                pending
                  ? { opacity: { delay: 0.4 + order * 0.12 }, scale: { duration: 0.6, repeat: Infinity, ease: 'easeInOut' } }
                  : { delay: 0.4 + order * 0.12 }
              }
            >
              ?
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {/* pedestal */}
      <motion.div
        className={`relative w-full ${height} overflow-hidden rounded-t-2xl border border-b-0 ${revealed ? 'border-neon/50' : 'border-white/10'} bg-gradient-to-b from-[#1d211d] to-abyss transition-colors duration-500`}
        style={{ transformOrigin: '50% 100%' }}
        initial={{ scaleY: 0, opacity: 0 }}
        animate={{ scaleY: 1, opacity: 1 }}
        transition={{ delay: 0.15 + order * 0.12, duration: 0.7, ease }}
      >
        <span className={`absolute inset-x-0 top-0 h-1 ${revealed ? 'bg-gradient-to-r from-transparent via-neon to-transparent' : 'bg-white/10'}`} />
        <span className="absolute inset-0 flex items-start justify-center pt-2 sm:pt-4">
          <span className="text-neon-gradient font-display text-3xl font-black sm:text-6xl">{place}°</span>
        </span>
      </motion.div>
    </div>
  );
}

/**
 * Podio de un dato de la comunidad: primero se revela el 3° puesto y después el 2°
 * (la misma pantalla, avanzando). El 1° queda con "?" hasta la revelación del ganador.
 */
function PodiumStage({
  category,
  number,
  step,
  second,
  third,
}: {
  category: Category;
  number: number;
  step: 3 | 2;
  second: Nominee | null;
  third: Nominee | null;
}) {
  const current = step === 3 ? third : second;
  // Suspenso antes de cada puesto: "Y el 3er puesto es...", el "?" de ese puesto late
  // y recién después aparece el nominado. La primera vez dura un poco más (los
  // pedestales todavía están subiendo).
  const [suspending, setSuspending] = useState(true);
  const [intense, setIntense] = useState(false);
  const [firstRun, setFirstRun] = useState(true);
  useEffect(() => {
    const total = firstRun ? 3400 : 2800;
    setSuspending(true);
    setIntense(false);
    setFirstRun(false);
    const t1 = window.setTimeout(() => setIntense(true), total - 1300);
    const t2 = window.setTimeout(() => {
      setSuspending(false);
      // campanas: el 2° puesto suena un tono más arriba que el 3°
      chime(step === 2 ? 1 : 0.85, step === 2 ? 1.122 : 1);
    }, total);
    // Suspenso que crece hasta la revelación del puesto.
    const t0 = window.setTimeout(() => suspenseSfx(total - 300), 300);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      stopRoll();
    };
    // Solo al entrar a cada puesto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const show3 = !!third && !(step === 3 && suspending);
  const show2 = step === 2 && !!second && !suspending;
  return (
    <div className="relative flex w-full flex-col items-center text-center">
      <span className="flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.3em] text-neon sm:text-sm">
        <CategoryIcon name={category.icon} className="h-4 w-4 sm:h-5 sm:w-5" />
        Terna {pad2(number)} · Podio
      </span>
      <h2 className="mt-2 max-w-5xl text-balance font-display text-[clamp(1.8rem,4.2vw,3.6rem)] font-black uppercase leading-[0.95] tracking-tight">
        <span className="text-neon-gradient">{category.name}</span>
      </h2>
      <div className="mt-3 flex h-10 items-center justify-center sm:h-16">
        <AnimatePresence mode="wait">
          {suspending && current ? (
            <SuspenseText key={`drum-${step}`} intense={intense} text={`Y el ${PLACE_TEXT[step]} es`} size="text-[clamp(1.3rem,3.6vw,3rem)]" />
          ) : (
            <motion.p
              key={`place-${step}`}
              className="font-display text-sm font-bold uppercase tracking-[0.25em] text-snow/70 sm:text-lg"
              initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.5, ease }}
            >
              {current ? PLACE_TEXT[step] : ''}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-4 flex w-full max-w-3xl items-end justify-center gap-2 sm:mt-6 sm:gap-4">
        <PodiumColumn place={2} nominee={second} category={category} revealed={show2} order={0} pending={suspending && step === 2} dimmed={suspending && step !== 2} />
        <PodiumColumn place={1} nominee={null} category={category} revealed={false} order={1} dimmed={suspending} />
        <PodiumColumn place={3} nominee={third} category={category} revealed={show3} order={2} pending={suspending && step === 3} dimmed={suspending && step !== 3} />
      </div>
    </div>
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
  second = null,
  third = null,
  mystery = false,
  clip = false,
}: {
  category: Category;
  number: number;
  nominees: Nominee[];
  winner: Nominee | null;
  /** Ganador todavía no publicado: se avisa en pantalla. */
  pending: boolean;
  settings: EventSettings;
  /** Podio ya revelado (2° y 3°): quedan afuera de la ruleta. */
  second?: Nominee | null;
  third?: Nominee | null;
  /** Un solo nominado: no se muestra a nadie antes, solo el suspenso y la revelación. */
  mystery?: boolean;
  /** Paso del clip del ganador (después de la revelación). */
  clip?: boolean;
}) {
  // Si se entra directo al paso del clip (recarga, índice), el ganador ya se reveló: sin ruleta.
  const [startedOnClip] = useState(clip && !!winner);
  const skipIntro = useRef(startedOnClip);
  const [phase, setPhase] = useState<StagePhase>(startedOnClip ? 'reveal' : 'idle');
  const [lit, setLit] = useState(-1);
  const ids = nominees.map((n) => n.id).join(',');
  const winnerIdx = winner ? Math.max(0, nominees.findIndex((n) => n.id === winner.id)) : -1;
  const excluded = new Set([second?.id, third?.id].filter(Boolean) as string[]);
  const excludedKey = [...excluded].join(',');

  useEffect(() => {
    if (!winner) {
      setPhase('idle');
      setLit(-1);
      return;
    }
    if (skipIntro.current) {
      skipIntro.current = false;
      setLit(winnerIdx);
      setPhase('reveal');
      return;
    }
    // La luz recorre solo a quienes siguen en carrera (sin el 2° y 3° ya revelados).
    const candidates = nominees.map((x, i) => (x.id === winner.id || !excluded.has(x.id) ? i : -1)).filter((i) => i >= 0);
    const m = candidates.length;
    const timers: number[] = [];
    const START = 350;
    // Sorteo: la luz salta entre los que siguen en carrera y, sin frenar en nadie, la
    // pantalla se funde a negro. En la oscuridad aparece "Y el ganador es…" y recién
    // después se revela el ganador (así la ruleta nunca lo delata).
    const spinFor = mystery || m <= 1 ? 1100 : 2600;
    const blackoutAt = START + spinFor;
    const FADE = 900; // fundido a negro
    const revealAt = blackoutAt + 3000;
    setPhase('spin');
    if (!mystery && m > 1) {
      const until = blackoutAt + FADE;
      let t = START;
      let k = Math.floor(Math.random() * m);
      while (t < until) {
        const f = (t - START) / (until - START);
        // arranca lento, acelera y vuelve a frenar un poco mientras oscurece
        t += 80 + 110 * Math.pow(Math.abs(1 - 2 * f), 1.4);
        const i = candidates[k++ % m];
        const v = t < blackoutAt ? 1 : Math.max(0.15, 1 - (t - blackoutAt) / FADE);
        timers.push(
          window.setTimeout(() => {
            setLit(i);
            tick(v);
          }, t),
        );
      }
    }
    // Sonido: un suspenso que crece durante todo el sorteo y el apagón, y el impacto.
    timers.push(window.setTimeout(() => suspenseSfx(revealAt - START - 60), START));
    timers.push(window.setTimeout(() => setPhase('blackout'), blackoutAt));
    timers.push(
      window.setTimeout(() => {
        setLit(winnerIdx);
        setPhase('reveal');
        crown();
      }, revealAt),
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stopRoll();
    };
    // Se reinicia solo si cambia la terna o el ganador (no con cada refresco de datos).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winner?.id, ids, winnerIdx, excludedKey, mystery]);

  const suspense = phase === 'spin' || phase === 'blackout';
  const tileState = (i: number): TileState => {
    if (suspense && i !== winnerIdx && excluded.has(nominees[i].id)) return 'out';
    if (suspense) return i === lit ? 'lit' : 'dim';
    return 'normal';
  };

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
          {phase === 'reveal' && <Particles density={1} gold always />}
        </div>
      )}
      {phase === 'reveal' && !startedOnClip && (
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(circle_at_50%_45%,#ffffff_0%,rgba(255,255,255,.85)_25%,rgba(81,154,94,.35)_55%,transparent_75%)]"
            initial={{ opacity: 1, scale: 0.6 }}
            animate={{ opacity: 0, scale: 1.6 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
          <Confetti />
        </>
      )}
      <AnimatePresence>
        {phase === 'blackout' && (
          <motion.div
            key="blackout"
            className="pointer-events-none fixed inset-0 z-10 grid place-items-center bg-black px-6 text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            transition={{ duration: 0.9, ease: 'easeIn' }}
          >
            {/* en la oscuridad, recién cuando ya no se ve nada */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.4 }}>
              <SuspenseText intense text="Y el ganador es" size="text-[clamp(2rem,6vw,5rem)]" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex w-full flex-col items-center">
        {phase !== 'reveal' && (
          <span className="chip border-neon/30 bg-abyss/80 !px-3.5 !py-2 !text-[11px] text-snow/85 sm:!text-xs">
            <CategoryIcon name={category.icon} className="h-4 w-4 text-neon" />
            Terna {pad2(number)} · {category.name}
          </span>
        )}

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

              {mystery ? null : nominees.length > 0 ? (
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
            winner &&
            (clip ? (
              <WinnerClip key="clip" category={category} number={number} nominee={winner} settings={settings} />
            ) : (
              <WinnerHero key="hero" category={category} number={number} nominee={winner} settings={settings} second={second} third={third} />
            ))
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

/* ───────────────────────────── Cierre: outro con créditos ───────────────────────────── */

/** Rayos de luz que giran detrás de la copa (los mismos del home). */
const RAYS: CSSProperties = {
  background: 'repeating-conic-gradient(from 0deg, rgba(81,154,94,.2) 0deg 4deg, transparent 4deg 18deg)',
  maskImage: 'radial-gradient(circle, black 18%, transparent 68%)',
  WebkitMaskImage: 'radial-gradient(circle, black 18%, transparent 68%)',
};

const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Outro estilo créditos de película: arranca con la copa y "¡Gracias por acompañarnos!"
 * en el centro; los créditos aceleran de a poco, suben, y frenan suave hasta dejar
 * "Gracias por este año" en el centro, con un estallido de destellos.
 * Cada bloque se enciende al pasar por el centro y se apaga hacia los bordes (profundidad).
 * Un clic pausa / reanuda.
 */
function EndSlide({ settings, onRestart, onExit }: { settings: EventSettings; onRestart: () => void; onExit: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const fin = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const [isPaused, setIsPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);

  useLayoutEffect(() => {
    const b = box.current, r = roll.current, i = intro.current, f = fin.current;
    if (!b || !r || !i || !f) return;
    setDone(false);
    paused.current = false;
    setIsPaused(false);

    // Posición que deja un bloque en el centro de la pantalla (se recalcula en cada cuadro: sigue
    // funcionando si cambia el tamaño de la ventana o se cargan las fuentes).
    const center = (el: HTMLElement) => b.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2);

    // Bloques con efecto de foco: se mide dónde queda el centro de cada uno dentro de la lista
    // (solo al empezar y si cambia el tamaño), así en cada cuadro solo se escribe, sin medir.
    const els = Array.from(r.querySelectorAll<HTMLElement>('[data-focus]'));
    let marks: { el: HTMLElement; c: number; k: number }[] = [];
    const measure = () => {
      const top = r.getBoundingClientRect().top;
      marks = els.map((el) => {
        const rc = el.getBoundingClientRect();
        return { el, c: rc.top - top + rc.height / 2, k: -1 };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(r);
    ro.observe(b);

    const focus = (y: number) => {
      const half = b.clientHeight / 2;
      for (const m of marks) {
        const d = Math.abs(y + m.c - half) / half;
        let k = Math.min(1, Math.max(0, (d - 0.28) / 0.72));
        k = Math.round(k * k * 100) / 100;
        if (k === m.k) continue;
        m.k = k;
        m.el.style.opacity = String(1 - 0.72 * k);
        m.el.style.transform = `scale(${(1 - 0.08 * k).toFixed(3)})`;
      }
    };

    let y = center(i);
    let hold = 3.5; // segundos con el agradecimiento quieto antes de que suban los créditos
    let rolling = 0; // segundos desde que empezaron a subir
    let last = performance.now();
    let raf = 0;
    const place = () => {
      r.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
      focus(y);
    };
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!paused.current) {
        if (hold > 0) {
          hold -= dt;
          y = center(i);
        } else {
          rolling += dt;
          const vmax = Math.max(40, b.clientHeight * 0.07);
          const left = y - center(f);
          // Arranque: acelera durante ~3 s. Llegada: frena de forma pareja en los últimos ~3,5 s.
          let v = vmax * smooth(Math.min(1, rolling / 3));
          const brake = vmax * 1.75;
          if (left < brake) v = Math.min(v, Math.max(4, vmax * Math.sqrt(left / brake)));
          y -= v * dt;
          if (y - center(f) <= 0.25) {
            y = center(f);
            place();
            setDone(true);
            return;
          }
        }
      }
      place();
      raf = requestAnimationFrame(tick);
    };
    place();
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [run]);

  // Llegada al final: golpe (si los efectos de sonido están activados).
  useEffect(() => {
    if (done) impact();
  }, [done]);

  const togglePause = () => {
    if (done) return;
    paused.current = !paused.current;
    setIsPaused(paused.current);
  };

  const focusCls = '[will-change:transform,opacity]';
  const role = 'flex items-center justify-center gap-3 font-display text-[11px] font-bold uppercase tracking-[0.32em] text-neon sm:text-xs';
  const line = (dir: 'r' | 'l') => <span className={`h-px w-8 from-transparent to-neon/70 sm:w-12 ${dir === 'r' ? 'bg-gradient-to-r' : 'bg-gradient-to-l'}`} />;
  const big = 'text-silver font-display text-[clamp(1.75rem,4vw,3.25rem)] font-black leading-tight tracking-tight [overflow-wrap:anywhere]';

  return (
    <div
      ref={box}
      onClick={togglePause}
      className={`absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_13%,black_87%,transparent)]`}
      aria-label="Créditos"
    >
      <div ref={roll} className="absolute inset-x-0 top-0 px-5 will-change-transform sm:px-10">
        <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
          {/* Apertura */}
          <div ref={intro} data-focus className={`flex w-full flex-col items-center ${focusCls}`}>
            <div className="relative grid place-items-center">
              <motion.div
                aria-hidden
                className="absolute h-72 w-72 sm:h-96 sm:w-96"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 0.8, scale: 1 }}
                transition={{ duration: 1.4, ease }}
              >
                <div className="h-full w-full animate-spin-slow rounded-full" style={RAYS} />
              </motion.div>
              <motion.div
                className="relative"
                initial={{ opacity: 0, y: 40, scale: 0.7, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 1.1, ease }}
              >
                <img
                  src={copaUrl}
                  alt="Copa de los premios"
                  width={720}
                  height={900}
                  decoding="async"
                  className="h-44 w-auto drop-shadow-[0_0_26px_rgba(81,154,94,.45)] sm:h-60"
                />
              </motion.div>
            </div>
            <div className="mt-8">
              <Eyebrow delay={0.4}>
                {settings.event_name} {settings.event_year}
              </Eyebrow>
            </div>
            <div className="mt-4 w-full max-w-5xl [container-type:inline-size]">
              <RevealTitle
                text="¡Gracias por acompañarnos!"
                delay={0.5}
                style={fitName('¡Gracias por acompañarnos!', 'clamp(2.4rem,7vw,6.5rem)', '1.5rem', 3)}
                className="text-balance font-display text-[clamp(2.4rem,7vw,6.5rem)] font-black uppercase leading-[0.95] tracking-[-0.02em]"
              />
            </div>
          </div>

          {/* Créditos */}
          <div className="mt-[38vh] flex flex-col items-center gap-16 sm:gap-20">
            {OUTRO_ROLES.map((r) => (
              <div key={r.role} data-focus className={`flex flex-col items-center ${focusCls}`}>
                <p className={role}>
                  {line('r')}
                  {r.role}
                  {line('l')}
                </p>
                <div className="mt-3 flex flex-col items-center gap-1">
                  {r.names.map((n) => (
                    <p key={n} className={big}>
                      {n}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Comunidad */}
          {OUTRO_COMMUNITY.length > 0 && (
            <div className="mt-28 flex w-full flex-col items-center sm:mt-36">
              <div data-focus className={`flex flex-col items-center ${focusCls}`}>
                <p className={role}>
                  {line('r')}
                  Comunidad
                  {line('l')}
                </p>
                <h3 className="mt-3 font-display text-[clamp(2.4rem,6.5vw,5.5rem)] font-black uppercase leading-[0.95] tracking-tight">
                  <span className="text-neon-gradient">Gracias, viewers</span>
                </h3>
                <p className="mt-4 max-w-xl text-sm text-snow/55 sm:text-base">A cada uno de los que estuvieron en el chat y bancaron el canal todo el año.</p>
              </div>
              <ul className="mt-12 grid w-full grid-cols-2 gap-x-3 gap-y-4 max-[359px]:grid-cols-1 sm:grid-cols-3 sm:gap-x-10 sm:gap-y-5">
                {OUTRO_COMMUNITY.map((n, i) => (
                  <li key={`${n}-${i}`} data-focus className={`min-w-0 [container-type:inline-size] ${focusCls}`}>
                    {/* El tamaño se achica para que hasta el nombre más largo entre en su columna. */}
                    <span
                      className="block font-display font-bold leading-snug text-snow/90 [overflow-wrap:anywhere]"
                      style={fitName(n, 'clamp(1rem,2.2vw,1.5rem)', '0.6rem')}
                    >
                      {n}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Final: frena y queda quieto en el centro */}
          <div ref={fin} data-focus className={`mt-[42vh] flex flex-col items-center ${focusCls}`}>
            <div className="relative grid place-items-center">
              <div aria-hidden className="absolute h-60 w-60 animate-spin-slow rounded-full opacity-80 sm:h-80 sm:w-80" style={RAYS} />
              {done && <Burst key={run} count={48} radius={300} />}
              <motion.img
                src={copaUrl}
                alt=""
                aria-hidden
                width={720}
                height={900}
                decoding="async"
                className="relative h-28 w-auto drop-shadow-[0_0_22px_rgba(81,154,94,.45)] sm:h-36"
                animate={done ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                transition={{ duration: 0.9, ease }}
              />
            </div>
            <h2 className="mt-6 font-display text-[clamp(2.6rem,8vw,7rem)] font-black uppercase leading-[0.9] tracking-[-0.02em]">
              <span className="text-silver block">Gracias por</span>
              <motion.span
                className="text-neon-gradient text-glow block"
                animate={done ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={{ duration: 0.9, ease, delay: 0.05 }}
              >
                este {settings.event_year}
              </motion.span>
            </h2>
            <div
              onClick={(e) => e.stopPropagation()}
              className={`mt-8 flex flex-wrap justify-center gap-3 transition-opacity duration-700 ${done ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
              aria-hidden={!done}
            >
              <button onClick={() => setRun((n) => n + 1)} className="btn-subtle" tabIndex={done ? 0 : -1}>
                <RotateCcw className="h-4 w-4" /> Ver de nuevo
              </button>
              <button onClick={onRestart} className="btn-subtle" tabIndex={done ? 0 : -1}>
                Volver a empezar
              </button>
              <button onClick={onExit} className="btn-neon" tabIndex={done ? 0 : -1}>
                Salir
              </button>
            </div>
          </div>
        </div>
      </div>

      {isPaused && (
        <div className="pointer-events-none absolute inset-x-0 top-20 flex justify-center sm:top-24">
          <span className="chip border-white/15 bg-black/70 text-snow/70">
            <Pause className="h-3 w-3" /> En pausa · clic para seguir
          </span>
        </div>
      )}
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
      return <TernaSlide category={slide.category} number={slide.number} total={totalTernas} count={slide.count} mystery={slide.mystery} />;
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
          second={slide.type === 'winner' ? slide.second : null}
          third={slide.type === 'winner' ? slide.third : null}
          mystery={slide.type === 'winner' && slide.mystery}
          clip={slide.type === 'winner' && slide.clip}
        />
      );
    case 'podium':
      return <PodiumStage category={slide.category} number={slide.number} step={slide.step} second={slide.second} third={slide.third} />;
    case 'mods':
      return <ModsSlide category={slide.category} mods={slide.mods} />;
    case 'end':
      return <EndSlide settings={settings} onRestart={onRestart} onExit={onExit} />;
  }
}
