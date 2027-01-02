import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, RotateCcw, Share2, X } from 'lucide-react';
import Trophy from './fx/Trophy';
import Burst from './fx/Burst';
import Particles from './fx/Particles';
import Avatar from './ui/Avatar';
import ClipThumb from './ClipThumb';
import VideoPlayer from './VideoPlayer';
import TweetEmbed from './TweetEmbed';
import ShareCardDialog from './ShareCardDialog';
import { winnerCard } from '../lib/shareCard';
import { CategoryIcon } from '../lib/icons';
import { playSound } from '../lib/sound';
import { lockScroll, unlockScroll } from '../lib/smoothScroll';
import type { Category, Nominee } from '../lib/types';
import { fitName, longestWord } from '../lib/fitText';

/** Tiempo que queda a la vista cada ganador en la ceremonia antes de pasar al siguiente. */
const AUTO_NEXT_MS = 7000;

/**
 * Revelación a pantalla completa:
 * "Y EL GANADOR ES..." → destello → trofeo dorado → nombre del ganador.
 * Con `ceremony` se usa para la ceremonia automática: muestra "Premio N de M",
 * los botones Siguiente / Saltear, y avanza solo (salvo que el ganador tenga video o tweet).
 */
export default function WinnerReveal({
  open,
  onClose,
  category,
  nominee,
  eventName,
  year,
  ceremony,
  podium,
  shareable = true,
}: {
  open: boolean;
  onClose: () => void;
  category: Category | null;
  nominee: Nominee | null;
  eventName: string;
  year: number;
  ceremony?: { index: number; total: number; onNext: () => void };
  /** Podio opcional (datos de la comunidad). */
  podium?: { second: Nominee | null; third: Nominee | null };
  /** Mostrar "Compartir" (no en el ensayo del panel, donde el premio todavía no es público). */
  shareable?: boolean;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const [run, setRun] = useState(0);
  // La fase se deriva de la clave del premio actual: al pasar al siguiente (o repetir)
  // vuelve sola a "Y el ganador es...", sin mostrar ni un cuadro del nombre antes de tiempo.
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const itemKey = `${category?.id ?? ''}-${run}`;
  const phase: 'drum' | 'reveal' = open && revealedKey === itemKey ? 'reveal' : 'drum';
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const nextRef = useRef(ceremony?.onNext);
  nextRef.current = ceremony?.onNext;
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoNext = !!ceremony && phase === 'reveal' && !nominee?.video_url && !nominee?.tweet_url && !shareOpen;

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({ top: 0 });
    playSound('drumroll');
    const t = setTimeout(() => {
      setRevealedKey(itemKey);
      playSound('fanfare');
    }, 2900);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lockScroll();
    return () => {
      clearTimeout(t);
      setRevealedKey(null);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      unlockScroll();
    };
  }, [open, itemKey]);

  // Ceremonia: pasa solo al siguiente ganador (si tiene video o tweet, espera a que toquen "Siguiente").
  useEffect(() => {
    if (!open || !autoNext) return;
    const t = setTimeout(() => nextRef.current?.(), AUTO_NEXT_MS);
    return () => clearTimeout(t);
  }, [open, autoNext, itemKey]);

  if (!category || !nominee) return null;
  // letras agrupadas por palabra: el renglón se corta entre palabras y no en medio de una
  let count = 0;
  const words = nominee.name
    .trim()
    .split(/\s+/)
    .map((w) => Array.from(w).map((ch) => ({ ch, i: count++ })));

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={scrollRef}
          data-lenis-prevent
          className="fixed inset-0 z-[90] overflow-y-auto overflow-x-hidden bg-[#0a0b0a]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Ganador: ${category.name}`}
        >
          {/* reflectores */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden">
            <motion.div
              className="absolute -top-1/3 left-1/2 h-[160vh] w-[60vw] origin-top -translate-x-1/2"
              style={{ background: 'linear-gradient(to bottom, rgba(81,154,94,.18), transparent 70%)', clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)' }}
              animate={phase === 'drum' ? { rotate: [-28, 28, -28] } : { rotate: 0, opacity: 0.6 }}
              transition={phase === 'drum' ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6 }}
            />
            <motion.div
              className="absolute -top-1/3 left-1/2 h-[160vh] w-[60vw] origin-top -translate-x-1/2"
              style={{ background: 'linear-gradient(to bottom, rgba(255,255,255,.16), transparent 70%)', clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)' }}
              animate={phase === 'drum' ? { rotate: [24, -24, 24] } : { rotate: 0, opacity: 0.8 }}
              transition={phase === 'drum' ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6 }}
            />
            {phase === 'reveal' && <Particles density={1} gold />}
          </div>

          <div className="absolute right-4 top-4 z-10 flex gap-2">
            {shareable && phase === 'reveal' && (
              <button
                onClick={() => setShareOpen(true)}
                className="flex h-11 items-center gap-2 rounded-xl border border-neon/40 bg-black/70 px-3.5 font-display text-[10px] font-bold uppercase tracking-wider text-snow/85 hover:text-snow"
                title="Compartir el ganador"
              >
                <Share2 className="h-4 w-4 text-neon" /> <span className="hidden sm:inline">Compartir</span>
              </button>
            )}
            <button
              onClick={() => setRun((r) => r + 1)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-black/70 text-snow/70 hover:text-snow"
              aria-label="Repetir revelación"
              title="Repetir"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
            <button
              onClick={onClose}
              className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-black/70 text-snow/70 hover:text-snow"
              aria-label={ceremony ? 'Saltear ceremonia' : 'Cerrar'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className={`relative flex min-h-full flex-col items-center justify-center px-5 py-20 text-center ${ceremony ? 'pb-32' : ''}`}>
            <motion.div key={`head-${itemKey}`} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-gold/40 bg-gold/10 text-gold">
                <CategoryIcon name={category.icon} className="h-6 w-6" />
              </span>
              <p className="eyebrow mt-4 !text-gold">{ceremony ? `Premio ${ceremony.index + 1} de ${ceremony.total}` : 'Categoría'}</p>
              <h2 className="mt-2 max-w-3xl font-display text-lg font-extrabold uppercase tracking-tight text-snow sm:text-2xl">
                {category.name}
              </h2>
            </motion.div>

            <AnimatePresence mode="wait">
              {phase === 'drum' ? (
                <motion.div
                  key={`drum-${itemKey}`}
                  className="mt-16 sm:mt-20"
                  exit={{ opacity: 0, scale: 1.3 }}
                  transition={{ duration: 0.35 }}
                >
                  <motion.p
                    className="font-display text-3xl font-black uppercase tracking-tight sm:text-6xl"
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
                  <motion.div
                    className="mx-auto mt-10 h-1 w-56 overflow-hidden rounded-full bg-white/10"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <motion.div
                      className="h-full bg-gradient-to-r from-neon to-gold"
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: 2.8, ease: 'easeIn' }}
                    />
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div key={`reveal-${itemKey}`} className="relative mt-8 flex w-full max-w-3xl flex-col items-center">
                  <motion.div
                    className="pointer-events-none fixed inset-0 bg-white"
                    initial={{ opacity: 0.85 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.7 }}
                  />
                  <div className="relative">
                    <Burst count={64} gold radius={320} />
                    <motion.div
                      className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(81,154,94,.45),transparent_68%)]"
                      animate={{ scale: [0.8, 1.15, 1], opacity: [0, 1, 0.7] }}
                      transition={{ duration: 1.2 }}
                    />
                    <motion.div
                      initial={{ y: 60, scale: 0.4, opacity: 0, rotate: -8 }}
                      animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 12 }}
                      className="relative"
                    >
                      <Trophy variant="gold" className="h-36 w-28 sm:h-44 sm:w-36" />
                    </motion.div>
                  </div>

                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.35, type: 'spring', stiffness: 200, damping: 14 }}
                    className="-mt-4"
                  >
                    {category.kind === 'clip' ? (
                      <ClipThumb nominee={nominee} className="aspect-video w-44 rounded-2xl ring-2 ring-gold ring-offset-4 ring-offset-abyss shadow-gold sm:w-52" />
                    ) : (
                      <Avatar name={nominee.name} src={nominee.avatar_url} size="lg" gold />
                    )}
                  </motion.div>

                  <div className="mt-6 w-full [container-type:inline-size]">
                    <h3
                      className="flex flex-wrap justify-center gap-x-[0.28em] font-display text-4xl font-black uppercase leading-none tracking-tight sm:text-7xl"
                      style={longestWord(nominee.name) > 8 || nominee.name.length > 16 ? fitName(nominee.name, '4.5rem', '1.25rem', 3) : undefined}
                      aria-label={nominee.name}
                    >
                      {words.map((w, wi) => (
                        <span key={wi} className="inline-flex max-w-full flex-wrap justify-center" aria-hidden>
                          {w.map(({ ch, i }) => (
                            <motion.span
                              key={i}
                              className="text-gold-gradient inline-block"
                              initial={{ opacity: 0, y: 40, rotateX: -90 }}
                              animate={{ opacity: 1, y: 0, rotateX: 0 }}
                              transition={{ delay: 0.5 + i * 0.045, type: 'spring', stiffness: 220, damping: 16 }}
                            >
                              {ch}
                            </motion.span>
                          ))}
                        </span>
                      ))}
                    </h3>
                  </div>

                  <motion.p
                    className="mt-5 chip border-gold/40 bg-gold/10 !text-[11px] text-gold"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1 }}
                  >
                    Ganador · {eventName} {year}
                  </motion.p>

                  {(podium?.second || podium?.third) && (
                    <motion.div
                      className="mt-3 flex flex-wrap justify-center gap-2"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 1.1 }}
                    >
                      {[
                        { p: 2, n: podium?.second },
                        { p: 3, n: podium?.third },
                      ]
                        .filter((x) => x.n)
                        .map((x) => (
                          <span key={x.p} className="chip border-white/15 bg-white/5 !px-3 !py-1.5 !text-[11px] text-snow/75">
                            <span className="text-neon">{x.p}°</span> {x.n!.name}
                          </span>
                        ))}
                    </motion.div>
                  )}

                  {nominee.description && (
                    <motion.p
                      className="mt-4 max-w-md text-sm text-snow/60"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 1.2 }}
                    >
                      {nominee.description}
                    </motion.p>
                  )}

                  {nominee.video_url && (
                    <motion.div
                      className="mt-8 w-full"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.4 }}
                    >
                      <VideoPlayer type={nominee.video_type} url={nominee.video_url} thumbnail={nominee.thumbnail_url} title={nominee.name} />
                    </motion.div>
                  )}

                  {nominee.tweet_url && (
                    <motion.div
                      className="mt-8 w-full text-left"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.5 }}
                    >
                      <TweetEmbed url={nominee.tweet_url} />
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {ceremony && (
            <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#0a0b0a] via-[#0a0b0a]/90 to-transparent px-4 pb-5 pt-10 sm:px-8">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                <div className="flex gap-1.5" aria-hidden>
                  {Array.from({ length: ceremony.total }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${i === ceremony.index ? 'w-6 bg-gold' : i < ceremony.index ? 'w-1.5 bg-gold/50' : 'w-1.5 bg-white/15'}`}
                    />
                  ))}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={onClose} className="btn-subtle !px-4 !py-2.5 !text-[11px]">
                    Saltear
                  </button>
                  <button onClick={() => ceremony.onNext()} className="btn-gold !px-4 !py-2.5 !text-[11px]">
                    {ceremony.index + 1 < ceremony.total ? 'Siguiente' : 'Ver todos'} <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {autoNext && (
                <div className="mx-auto mt-3 h-0.5 max-w-3xl overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    key={`auto-${itemKey}`}
                    className="h-full bg-gold/70"
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{ duration: AUTO_NEXT_MS / 1000, ease: 'linear' }}
                  />
                </div>
              )}
            </div>
          )}
          {shareable && category && nominee && (
            <ShareCardDialog
              open={shareOpen}
              onClose={() => setShareOpen(false)}
              make={() =>
                winnerCard({ eventName, year, categoryName: category.name, winnerName: nominee.name, avatarUrl: category.kind === 'clip' ? nominee.thumbnail_url : nominee.avatar_url })
              }
              filename={`ganador-${category.slug}.png`}
              text={`🏆 ${nominee.name} ganó «${category.name}» en los ${eventName}.`}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
