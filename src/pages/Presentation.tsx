import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Globe, LayoutGrid, Maximize, Minimize, Radio, RotateCcw, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import SlideView from '../components/presentation/Slides';
import BrandLogo from '../components/BrandLogo';
import Particles from '../components/fx/Particles';
import Spinner from '../components/ui/Spinner';
import { CategoryIcon } from '../lib/icons';
import { hasWinner, isVotingFinished, KIND_INFO } from '../lib/categoryKinds';
import { supabase } from '../lib/supabase';
import { buildSlides, isSectionStart, pad2, stageKey, type Slide } from '../lib/presentation';
import MusicControl from '../components/presentation/MusicControl';
import { duckMusic, initMusic, MEDIA_PLAY_EVENT, stopMusic, toggleMusic } from '../lib/presentationMusic';
import { stopRoll, unlockSfx } from '../lib/presentationSfx';

/** Tras este tiempo sin mover el mouse se ocultan los controles (pantalla limpia para el stream). */
const IDLE_MS = 2800;
/**
 * El ganador se publica en la web unos segundos después de empezar su revelación:
 * así la animación termina en pantalla y el stream (que llega con demora a los
 * espectadores) lo muestra antes de que aparezca en la web. Si se avanza antes,
 * se publica en ese momento.
 */
const PUBLISH_DELAY_MS = 10_000;

type PublishState = 'waiting' | 'sending' | 'done' | 'error';

const PUBLISH_ERRORS: Record<string, string> = {
  not_ready: 'Las votaciones siguen abiertas o el ganador no está definido.',
  invalid: 'Esta categoría no tiene ganador.',
};

const variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 90 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -90, transition: { duration: 0.25, ease: 'easeIn' } }),
};

function slideLabel(s: Slide, total: number) {
  switch (s.type) {
    case 'cover':
      return 'Portada';
    case 'terna':
      return `Terna ${pad2(s.number)} de ${pad2(total)} · ${s.category.name}`;
    case 'nominee':
      return `${s.category.name} · Nominado ${s.index + 1} de ${s.count}`;
    case 'lineup':
      return `${s.category.name} · Todos los nominados`;
    case 'podium':
      return `${s.category.name} · ${s.step === 3 ? '3er' : '2do'} puesto`;
    case 'winner':
      return `${s.category.name} · ${s.clip ? 'Clip del ganador' : 'Ganador'}`;
    case 'mods':
      return 'Mención especial · Moderadores';
    case 'end':
      return 'Cierre · Créditos';
  }
}

function nextLabel(cur: Slide, next: Slide | undefined) {
  if (!next) return null;
  if (cur.type === 'cover') return 'Empezar';
  if (next.type === 'nominee' && cur.type === 'terna') return 'Ver nominados';
  if (next.type === 'lineup') return 'Ver todos';
  if (next.type === 'podium') return next.step === 3 ? 'Revelar 3er puesto' : 'Revelar 2do puesto';
  if (next.type === 'winner') return next.clip ? 'Ver clip del ganador' : 'Revelar ganador';
  if (next.type === 'terna') return 'Siguiente terna';
  if (next.type === 'end') return 'Finalizar';
  return 'Siguiente';
}

/**
 * Modo presentación: pantalla completa, una diapositiva a la vez.
 * Cada terna se presenta en grande y después sus nominados, de a uno.
 * Al final de cada terna se revela el ganador (definido por los votos o por el admin)
 * y en ese momento se publica en la web: los ganadores salen a la luz junto con la gala.
 * No muestra votos.
 */
export default function Presentation() {
  // La presentación es un show para el stream: las animaciones van siempre, aunque la compu
  // que la maneja tenga activado "reducir movimiento" (efectos de animación apagados en Windows).
  // El resto del sitio sí respeta esa preferencia (ver index.css).
  useLayoutEffect(() => {
    document.documentElement.classList.add('modo-presentacion');
    return () => document.documentElement.classList.remove('modo-presentacion');
  }, []);
  return (
    <MotionConfig reducedMotion="never">
      <PresentationView />
    </MotionConfig>
  );
}

function PresentationView() {
  const { loading, error, reload, previewMode, settings, categories, nomineesByCategory, nomineeById, winners } = useData();
  const canPublish = !previewMode && !!supabase;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // La presentación muestra todas las ternas, también los datos de la comunidad (en el home
  // se ocultan hasta los ganadores para no spoilear; acá los presenta LuKaQuu en la gala).
  const { slides, totalTernas } = useMemo(
    () => buildSlides(categories, nomineesByCategory, winners, nomineeById),
    [categories, nomineesByCategory, winners, nomineeById],
  );

  // Posición actual: se guarda en la URL (?s=...) para no perderla al recargar.
  // Si la diapositiva desaparece (p. ej. se borró un nominado), se queda en la misma posición.
  const wanted = params.get('s') ?? 'inicio';
  const lastIdx = useRef(0);
  const found = slides.findIndex((s) => s.key === wanted);
  const idx = found >= 0 ? found : Math.min(lastIdx.current, slides.length - 1);
  useEffect(() => {
    lastIdx.current = idx;
  }, [idx]);
  const slide = slides[idx];
  // Al cambiar de diapositiva, la música vuelve a su volumen.
  useEffect(() => {
    duckMusic(false);
  }, [slide?.key]);

  const [dir, setDir] = useState(1);
  const dirRef = useRef(1);
  const [indexOpen, setIndexOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);

  // Música de fondo: se recupera la canción guardada en este navegador y se
  // detiene al salir. Baja sola cuando se le da play al clip de un nominado.
  useEffect(() => {
    void initMusic();
    const onMedia = () => duckMusic(true);
    window.addEventListener(MEDIA_PLAY_EVENT, onMedia);
    // Los efectos de sonido necesitan una interacción previa (tecla o clic) para sonar.
    window.addEventListener('keydown', unlockSfx);
    window.addEventListener('pointerdown', unlockSfx);
    return () => {
      window.removeEventListener(MEDIA_PLAY_EVENT, onMedia);
      window.removeEventListener('keydown', unlockSfx);
      window.removeEventListener('pointerdown', unlockSfx);
      stopRoll();
      duckMusic(false);
      stopMusic();
    };
  }, []);

  const go = useCallback(
    (to: number) => {
      const t = Math.max(0, Math.min(slides.length - 1, to));
      if (t === idx) return;
      setDir(t > idx ? 1 : -1);
      dirRef.current = t > idx ? 1 : -1;
      setParams({ s: slides[t].key }, { replace: true });
    },
    [idx, slides, setParams],
  );

  // ---- Publicación de los ganadores en la web, en vivo ----
  const [publish, setPublish] = useState<Record<string, PublishState>>({});
  const [publishError, setPublishError] = useState<string | null>(null);
  const pending = useRef(new Map<string, number>());
  const publishNow = useCallback(
    async (categoryId: string) => {
      if (!supabase) return;
      const t = pending.current.get(categoryId);
      if (t !== undefined) window.clearTimeout(t);
      pending.current.delete(categoryId);
      setPublish((s) => ({ ...s, [categoryId]: 'sending' }));
      const { data, error } = await supabase.rpc('admin_publish_winner', { p_category_id: categoryId, p_publish: true });
      const ok = !error && data === 'ok';
      setPublish((s) => ({ ...s, [categoryId]: ok ? 'done' : 'error' }));
      if (ok) {
        setPublishError(null);
        void reload();
      } else {
        setPublishError(
          error
            ? /admin_publish_winner|PGRST202/.test(`${error.code} ${error.message}`)
              ? 'Falta ejecutar supabase/09_gala_en_vivo.sql en Supabase.'
              : error.message
            : (PUBLISH_ERRORS[data as string] ?? 'No se pudo publicar.'),
        );
      }
    },
    [reload],
  );
  const publishAllPending = useCallback(() => {
    for (const id of [...pending.current.keys()]) void publishNow(id);
  }, [publishNow]);
  const winnerSlide = slide?.type === 'winner' ? slide : null;
  const toPublish = winnerSlide && !winnerSlide.published && canPublish ? winnerSlide.category.id : null;
  useEffect(() => {
    if (!toPublish || pending.current.has(toPublish)) return;
    const id = toPublish;
    setPublish((s) => ({ ...s, [id]: 'waiting' }));
    pending.current.set(id, window.setTimeout(() => void publishNow(id), PUBLISH_DELAY_MS));
    return () => {
      const t = pending.current.get(id);
      if (t === undefined) return;
      // Al dejar la revelación: hacia adelante se publica ya; hacia atrás (p. ej. se
      // avanzó sin querer) se cancela y se vuelve a programar al volver a entrar.
      if (dirRef.current > 0) void publishNow(id);
      else {
        window.clearTimeout(t);
        pending.current.delete(id);
        setPublish((s) => {
          const n = { ...s };
          delete n[id];
          return n;
        });
      }
    };
  }, [toPublish, publishNow]);

  // Ganadores definidos que todavía no están en la web (para avisar en la portada y el cierre).
  const finished = isVotingFinished(settings, categories);
  const unpublished = useMemo(() => {
    const active = new Set(categories.filter(hasWinner).map((c) => c.id));
    return winners.filter((w) => w.nominee_id && !w.revealed && active.has(w.category_id));
  }, [winners, categories]);
  const [publishingAll, setPublishingAll] = useState(false);
  const publishAll = async () => {
    if (!supabase) return;
    setPublishingAll(true);
    const { error } = await supabase.rpc('admin_publish_all_winners', { p_publish: true });
    setPublishingAll(false);
    setPublishError(error ? error.message : null);
    void reload();
  };

  // ---- "La gala está en vivo" (aviso en la web + ganadores en tiempo real) ----
  const live = !!settings.live_now;
  const [liveBusy, setLiveBusy] = useState(false);
  const setLive = async (on: boolean) => {
    if (!supabase) return;
    setLiveBusy(true);
    const { error } = await supabase.from('event_settings').update({ live_now: on }).eq('id', true);
    setLiveBusy(false);
    if (error) setPublishError(/live_now/.test(error.message) ? 'Falta ejecutar supabase/09_gala_en_vivo.sql en Supabase.' : error.message);
    else void reload();
  };

  // Inicio de cada bloque (portada, ternas, moderadores, cierre): para saltar de terna en terna.
  const starts = useMemo(() => slides.map((s, i) => (isSectionStart(s) ? i : -1)).filter((i) => i >= 0), [slides]);
  const currentStart = [...starts].reverse().find((i) => i <= idx) ?? 0;
  const nextSection = () => go(starts.find((i) => i > idx) ?? slides.length - 1);
  const prevSection = () => go(currentStart < idx ? currentStart : ([...starts].reverse().find((i) => i < idx) ?? 0));

  const exit = useCallback(() => {
    publishAllPending();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    const histIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (histIdx > 0) navigate(-1);
    else navigate('/admin');
  }, [navigate, publishAllPending]);

  // Pantalla completa
  const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const [isFull, setIsFull] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFullscreen = useCallback(() => {
    if (!canFullscreen) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen().catch(() => {});
  }, [canFullscreen]);

  // Controles que se esconden solos
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    wake();
    window.addEventListener('mousemove', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, []);
  const hudHidden = idle && !indexOpen && !musicOpen;

  // Teclado (también funciona con los presentadores/clickers, que mandan flechas o Av Pág).
  const actions = useRef({ next: () => {}, prev: () => {}, nextSection, prevSection, first: () => {}, last: () => {}, toggleFullscreen });
  actions.current = {
    next: () => go(idx + 1),
    prev: () => go(idx - 1),
    nextSection,
    prevSection,
    first: () => go(0),
    last: () => go(slides.length - 1),
    toggleFullscreen,
  };
  const indexOpenRef = useRef(indexOpen);
  indexOpenRef.current = indexOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      // Dentro de un video o un campo de texto, las teclas son de ese elemento.
      if (target?.closest('video, input, textarea, select, [contenteditable="true"]')) return;
      const onButton = !!target?.closest('button, a');
      const a = actions.current;
      const k = e.key;
      if (indexOpenRef.current) {
        if (k === 'Escape' || k === 'i' || k === 'I') {
          e.preventDefault();
          setIndexOpen(false);
        }
        return;
      }
      if (k === 'ArrowRight' || k === 'PageDown' || k === 'n' || k === 'N' || ((k === ' ' || k === 'Enter') && !onButton)) {
        e.preventDefault();
        a.next();
      } else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace' || k === 'p' || k === 'P') {
        e.preventDefault();
        a.prev();
      } else if (k === 'ArrowDown') {
        e.preventDefault();
        a.nextSection();
      } else if (k === 'ArrowUp') {
        e.preventDefault();
        a.prevSection();
      } else if (k === 'Home') {
        e.preventDefault();
        a.first();
      } else if (k === 'End') {
        e.preventDefault();
        a.last();
      } else if (k === 'f' || k === 'F') {
        e.preventDefault();
        a.toggleFullscreen();
      } else if (k === 'i' || k === 'I') {
        e.preventDefault();
        setIndexOpen(true);
      } else if (k === 'm' || k === 'M') {
        e.preventDefault();
        toggleMusic();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Deslizar en celulares / tablets
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || indexOpen) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) go(idx + 1);
      else go(idx - 1);
    }
  };

  // Página fija: sin scroll y con su propio título.
  useEffect(() => {
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev[0];
      document.body.style.overflow = prev[1];
    };
  }, []);
  useEffect(() => {
    const prev = document.title;
    document.title = `Presentación · ${settings.event_name}`;
    return () => {
      document.title = prev;
    };
  }, [settings.event_name]);

  const label = slideLabel(slide, totalTernas);
  const nLabel = nextLabel(slide, slides[idx + 1]);
  const progress = slides.length > 1 ? (idx / (slides.length - 1)) * 100 : 0;
  const gold = slide.type === 'winner';
  const sections = starts.map((i) => slides[i]).filter((s) => s.type === 'terna' || s.type === 'mods');

  return (
    <div
      className={`fixed inset-0 select-none overflow-hidden bg-abyss text-snow ${hudHidden ? 'cursor-none' : ''}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role="region"
      aria-roledescription="presentación"
      aria-label={`${settings.event_name}: modo presentación`}
    >
      {/* Fondo de escenario */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${gold ? 'opacity-0' : 'opacity-100'} bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(42,120,58,.42),transparent_65%)]`}
        />
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${gold ? 'opacity-100' : 'opacity-0'} bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,255,255,.12),transparent_65%)]`}
        />
        <div className="absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black,transparent)]" />
        <Particles density={0.5} always />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-abyss to-transparent" />
      </div>

      {/* Progreso general */}
      <div className="absolute inset-x-0 top-0 z-20 h-1 bg-white/5">
        <motion.div className="h-full bg-gradient-to-r from-brand to-neon" animate={{ width: `${progress}%` }} transition={{ duration: 0.5 }} />
      </div>

      {/* Marca */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-6">
        <div className={`flex items-center gap-2.5 transition-opacity duration-500 ${slide.type === 'cover' ? 'opacity-0' : 'opacity-100'}`}>
          <BrandLogo className="h-8 sm:h-10" />
          <span className="font-display text-[11px] font-extrabold uppercase tracking-tight sm:text-sm">{settings.event_name}</span>
        </div>
        <div className="flex items-center gap-2">
          {previewMode && <span className="chip border-amber-400/40 bg-amber-400/10 text-amber-300">Vista previa · datos de demostración</span>}
          {slide.type !== 'cover' && slide.type !== 'end' && 'number' in slide && (
            <span className="hidden font-display text-xs font-bold text-snow/40 sm:block">
              {pad2(slide.number)} / {pad2(totalTernas)}
            </span>
          )}
        </div>
      </header>

      {/* Diapositiva */}
      {loading && !categories.length ? (
        <div className="absolute inset-0 grid place-items-center">
          <Spinner label="Cargando presentación…" />
        </div>
      ) : (
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={stageKey(slide)}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 flex items-center justify-center overflow-hidden px-5 pb-28 pt-20 sm:px-10 sm:pb-32 sm:pt-24"
          >
            <SlideView
              slide={slide}
              settings={settings}
              totalTernas={totalTernas}
              onStart={() => go(1)}
              onRestart={() => go(0)}
              onExit={exit}
            />
          </motion.div>
        </AnimatePresence>
      )}

      {error && (
        <div className="absolute inset-x-0 top-16 z-30 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-xl border border-red-500/40 bg-red-950 px-4 py-3 text-sm text-red-200 shadow-lg">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button onClick={() => void reload()} className="ml-1 inline-flex items-center gap-1 font-semibold text-red-100 underline">
              <RotateCcw className="h-3.5 w-3.5" /> Reintentar
            </button>
          </div>
        </div>
      )}

      {/* Estado de la publicación (solo para quien maneja la presentación) */}
      {canPublish && !loading && (
        <div
          className={`absolute inset-x-0 bottom-[5.25rem] z-20 flex justify-center px-3 transition-opacity duration-500 sm:bottom-[6.5rem] ${hudHidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        >
          <PublishStatus
            slide={slide}
            state={winnerSlide ? (winnerSlide.published ? 'done' : publish[winnerSlide.category.id]) : undefined}
            error={publishError}
            finished={finished}
            unpublished={unpublished.length}
            live={live}
            onPublishNow={winnerSlide ? () => void publishNow(winnerSlide.category.id) : undefined}
            onPublishAll={() => void publishAll()}
            publishingAll={publishingAll}
            onLive={() => void setLive(true)}
          />
        </div>
      )}

      {/* Controles */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 px-3 pb-3 transition-opacity duration-500 sm:px-8 sm:pb-6 ${hudHidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2 rounded-2xl border border-white/10 bg-black/75 p-2 sm:gap-3">
          <button
            onClick={() => go(idx - 1)}
            disabled={idx === 0}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-snow/80 transition hover:bg-white/10 disabled:opacity-30"
            aria-label="Anterior"
            title="Anterior (←)"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 px-1">
            <p className="truncate text-xs font-semibold text-snow/75 sm:text-sm">{label}</p>
            {sections.length > 0 && (
              <div className="mt-1.5 flex gap-1" aria-hidden>
                {sections.map((s) => {
                  const at = slides.indexOf(s);
                  const active = at === currentStart;
                  const done = at < currentStart;
                  return (
                    <button
                      key={s.key}
                      tabIndex={-1}
                      onClick={() => go(at)}
                      title={s.type === 'terna' ? s.category.name : 'Moderadores'}
                      className="group h-3 flex-1 py-1"
                    >
                      <span
                        className={`block h-1 rounded-full transition-colors ${active ? 'bg-neon' : done ? 'bg-neon/40' : 'bg-white/15 group-hover:bg-white/30'}`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {canPublish && (
            <button
              onClick={() => void setLive(!live)}
              disabled={liveBusy}
              aria-pressed={live}
              className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 font-display text-[10px] font-bold uppercase tracking-wider transition disabled:opacity-50 ${
                live ? 'border-red-500/60 bg-red-500/20 text-red-200' : 'border-white/10 bg-white/5 text-snow/60 hover:bg-white/10'
              }`}
              title={live ? 'La web muestra que la gala está en vivo (clic para apagar)' : 'Avisar en la web que la gala está en vivo'}
            >
              <Radio className={`h-4 w-4 ${live ? 'animate-pulse text-red-400' : ''}`} />
              <span className="hidden md:inline">{live ? 'En vivo' : 'Vivo: no'}</span>
            </button>
          )}
          <MusicControl open={musicOpen} onOpenChange={setMusicOpen} />
          <button
            onClick={() => setIndexOpen(true)}
            className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-snow/80 transition hover:bg-white/10 sm:grid"
            aria-label="Índice de ternas"
            title="Índice (I)"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
          {canFullscreen && (
            <button
              onClick={toggleFullscreen}
              className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-snow/80 transition hover:bg-white/10 sm:grid"
              aria-label={isFull ? 'Salir de pantalla completa' : 'Pantalla completa'}
              title="Pantalla completa (F)"
            >
              {isFull ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>
          )}
          <button
            onClick={exit}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-snow/80 transition hover:bg-white/10"
            aria-label="Salir del modo presentación"
            title="Salir"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            onClick={() => go(idx + 1)}
            disabled={!nLabel}
            className="btn-neon h-11 shrink-0 !px-3 !py-0 sm:!px-5"
            aria-label={nLabel ?? 'Siguiente'}
            title="Siguiente (→ o Espacio)"
          >
            <span className="hidden sm:inline">{nLabel ?? 'Fin'}</span>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Índice */}
      <AnimatePresence>
        {indexOpen && (
          <motion.div
            className="absolute inset-0 z-40 overflow-y-auto bg-abyss/[0.97]"
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Índice de la presentación"
          >
            <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="eyebrow">Índice</p>
                  <h2 className="mt-1 font-display text-2xl font-black uppercase tracking-tight sm:text-3xl">Ir a una terna</h2>
                </div>
                <button
                  onClick={() => setIndexOpen(false)}
                  className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/5"
                  aria-label="Cerrar índice"
                  autoFocus
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {slides.map((s, i) => {
                  if (!isSectionStart(s)) return null;
                  const active = i === currentStart;
                  const title =
                    s.type === 'terna' ? s.category.name : s.type === 'mods' ? 'Gracias, mods' : s.type === 'cover' ? 'Portada' : 'Cierre';
                  const sub =
                    s.type === 'terna'
                      ? `Terna ${pad2(s.number)} · ${KIND_INFO[s.category.kind].group}`
                      : s.type === 'mods'
                        ? 'Mención especial'
                        : s.type === 'cover'
                          ? settings.event_name
                          : 'Outro con los créditos';
                  return (
                    <button
                      key={s.key}
                      onClick={() => {
                        go(i);
                        setIndexOpen(false);
                      }}
                      className={`card flex items-center gap-3 p-4 text-left transition hover:border-neon/40 ${active ? '!border-neon/70 shadow-neon' : ''}`}
                    >
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-neon/10 text-neon">
                        {s.type === 'terna' ? (
                          <CategoryIcon name={s.category.icon} className="h-5 w-5" />
                        ) : (
                          <span className="font-display text-xs font-bold">{s.type === 'cover' ? '00' : s.type === 'end' ? 'FIN' : '♥'}</span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-display text-sm font-bold uppercase tracking-tight">{title}</span>
                        <span className="block truncate text-xs text-snow/45">{sub}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-10 hidden rounded-2xl border border-white/5 bg-white/[0.02] p-5 text-sm text-snow/60 sm:block">
                <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-snow/80">Atajos de teclado</p>
                <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                  {[
                    ['→  /  Espacio  /  Av Pág', 'Siguiente'],
                    ['←  /  Re Pág', 'Anterior'],
                    ['↓  /  ↑', 'Terna siguiente / anterior'],
                    ['Inicio  /  Fin', 'Portada / cierre'],
                    ['F', 'Pantalla completa'],
                    ['I', 'Índice'],
                    ['M', 'Música: reproducir / pausar'],
                  ].map(([k, v]) => (
                    <li key={k} className="flex items-center justify-between gap-4 border-b border-white/5 pb-2">
                      <kbd className="font-display text-xs font-bold text-neon">{k}</kbd>
                      <span>{v}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="sr-only" aria-live="polite">
        {label}
      </p>
    </div>
  );
}

/** Línea de estado sobre los controles: si el ganador ya está en la web, avisos de la portada y el cierre. */
function PublishStatus({
  slide,
  state,
  error,
  finished,
  unpublished,
  live,
  onPublishNow,
  onPublishAll,
  publishingAll,
  onLive,
}: {
  slide: Slide;
  state: PublishState | undefined;
  error: string | null;
  finished: boolean;
  unpublished: number;
  live: boolean;
  onPublishNow?: () => void;
  onPublishAll: () => void;
  publishingAll: boolean;
  onLive: () => void;
}) {
  const box = 'flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border px-3.5 py-2 text-xs';
  const btn = 'font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-50';
  if (slide.type === 'winner') {
    if (state === 'error')
      return (
        <div className={`${box} border-red-500/40 bg-red-950/90 text-red-200`}>
          <AlertTriangle className="h-3.5 w-3.5" /> No se pudo publicar en la web{error ? `: ${error}` : '.'}
          {onPublishNow && (
            <button className={btn} onClick={onPublishNow}>
              Reintentar
            </button>
          )}
        </div>
      );
    if (state === 'done')
      return (
        <div className={`${box} border-gold/30 bg-black/75 text-gold`}>
          <Check className="h-3.5 w-3.5" /> Publicado en la web
        </div>
      );
    if (state === 'waiting' || state === 'sending')
      return (
        <div className={`${box} border-white/10 bg-black/75 text-snow/70`}>
          <Globe className="h-3.5 w-3.5 text-neon" />
          {state === 'sending' ? 'Publicando en la web…' : 'Se publica en la web en unos segundos (o al avanzar).'}
          {state === 'waiting' && onPublishNow && (
            <button className={btn} onClick={onPublishNow}>
              Publicar ya
            </button>
          )}
        </div>
      );
    return null;
  }
  if (slide.type === 'cover') {
    const notes: string[] = [];
    if (!finished) notes.push('Las votaciones siguen abiertas: los ganadores de las ternas votadas todavía no están definidos.');
    if (error) notes.push(error);
    return (
      <div className={`${box} ${notes.length ? 'border-amber-400/40 bg-amber-950/90 text-amber-200' : 'border-white/10 bg-black/75 text-snow/65'}`}>
        {notes.length ? <AlertTriangle className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5 text-neon" />}
        {notes.length ? notes.join(' ') : 'Cada ganador se publica en la web cuando lo revelás.'}
        {!live && (
          <button className={btn} onClick={onLive}>
            Avisar en la web que estamos en vivo
          </button>
        )}
      </div>
    );
  }
  if (slide.type === 'end' && unpublished > 0) {
    return (
      <div className={`${box} border-amber-400/40 bg-amber-950/90 text-amber-200`}>
        <AlertTriangle className="h-3.5 w-3.5" />
        {unpublished === 1 ? 'Quedó 1 ganador sin publicar en la web.' : `Quedaron ${unpublished} ganadores sin publicar en la web.`}
        <button className={btn} onClick={onPublishAll} disabled={publishingAll}>
          {publishingAll ? 'Publicando…' : 'Publicar todos'}
        </button>
      </div>
    );
  }
  return null;
}
