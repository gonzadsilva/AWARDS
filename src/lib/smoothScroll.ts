/**
 * Scroll suave con inercia (Lenis) para el sitio público.
 *
 * - Solo suaviza la rueda del mouse / trackpad. En celulares se mantiene el
 *   scroll táctil nativo, que ya es fluido y es lo que la gente espera.
 * - Se desactiva si el sistema pide "reducir movimiento".
 * - Los botones del menú siempre se desplazan con animación (scrollToTarget), aunque
 *   el sistema pida reducir movimiento: es un movimiento corto que pide la persona.
 * - Los modales llaman a lockScroll()/unlockScroll() para que el fondo no se mueva.
 * - Las zonas con scroll propio (listas dentro de un modal, etc.) siguen
 *   funcionando gracias a allowNestedScroll / data-lenis-prevent.
 */
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

let lenis: Lenis | null = null;
let locks = 0;

export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.1, // cuánto "sigue" al objetivo en cada cuadro: más bajo = más suave
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false,
    allowNestedScroll: true,
    anchors: false,
  });
  if (locks > 0) lenis.stop();
}

export function stopSmoothScroll() {
  lenis?.destroy();
  lenis = null;
}

/** Bloquea el scroll del fondo (modales). Admite varios modales a la vez. */
export function lockScroll() {
  locks += 1;
  lenis?.stop();
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks === 0) lenis?.start();
}

/** Posición de destino de un elemento, descontando la barra de navegación (scroll-padding-top). */
function targetTop(el: HTMLElement) {
  const html = document.documentElement;
  const pad = parseFloat(getComputedStyle(html).scrollPaddingTop) || 0;
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const max = html.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - pad - margin));
}

let raf = 0;
let cancelUser: (() => void) | null = null;

function stopAnimation() {
  cancelAnimationFrame(raf);
  raf = 0;
  cancelUser?.();
  cancelUser = null;
  document.documentElement.style.scrollBehavior = '';
}

/**
 * Desplazamiento animado propio (sin Lenis): se usa cuando el sistema pide "reducir
 * movimiento" (ahí Lenis no arranca y el navegador salta de golpe). El destino se
 * recalcula en cada cuadro por si la página cambia de alto mientras baja. Si la persona
 * mueve la rueda o toca la pantalla, se corta.
 */
function animateWindowScroll(target: HTMLElement | number, duration: number) {
  stopAnimation();
  const dest = () => (typeof target === 'number' ? target : targetTop(target));
  const from = window.scrollY;
  if (Math.abs(dest() - from) < 2) return;
  // Cada cuadro mueve la página con un salto exacto: el scroll suave de CSS lo trabaría.
  document.documentElement.style.scrollBehavior = 'auto';
  const start = performance.now();
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    window.scrollTo(0, from + (dest() - from) * ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else stopAnimation();
  };
  const onUser = () => stopAnimation();
  window.addEventListener('wheel', onUser, { passive: true });
  window.addEventListener('touchstart', onUser, { passive: true });
  cancelUser = () => {
    window.removeEventListener('wheel', onUser);
    window.removeEventListener('touchstart', onUser);
  };
  raf = requestAnimationFrame(step);
}

/** Lleva a un elemento o a una posición, con el mismo movimiento suave. */
export function scrollToTarget(target: HTMLElement | number, opts: { immediate?: boolean } = {}) {
  if (lenis) {
    // Recalcula el alto de la página antes de desplazarse: al llegar desde otra página
    // (p. ej. un link a /#seccion), Lenis todavía tiene guardado el alto anterior.
    lenis.resize();
    lenis.scrollTo(target, { immediate: opts.immediate, force: true, duration: opts.immediate ? undefined : 1.1 });
    return;
  }
  if (opts.immediate) {
    stopAnimation();
    if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'auto' });
    else target.scrollIntoView({ behavior: 'auto', block: 'start' });
    return;
  }
  animateWindowScroll(target, 900);
}
