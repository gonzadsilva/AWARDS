/**
 * Scroll suave con inercia (Lenis) para el sitio público.
 *
 * - Solo suaviza la rueda del mouse / trackpad. En celulares se mantiene el
 *   scroll táctil nativo, que ya es fluido y es lo que la gente espera.
 * - Se desactiva si el sistema pide "reducir movimiento".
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

/** Lleva a un elemento o a una posición, con el mismo movimiento suave. */
export function scrollToTarget(target: HTMLElement | number, opts: { immediate?: boolean } = {}) {
  if (lenis) {
    // Recalcula el alto de la página antes de desplazarse: al llegar desde otra página
    // (p. ej. un link a /#seccion), Lenis todavía tiene guardado el alto anterior.
    lenis.resize();
    lenis.scrollTo(target, { immediate: opts.immediate, force: true, duration: opts.immediate ? undefined : 1.1 });
    return;
  }
  if (typeof target === 'number') window.scrollTo({ top: target, behavior: opts.immediate ? 'auto' : 'smooth' });
  else target.scrollIntoView({ behavior: opts.immediate ? 'auto' : 'smooth', block: 'start' });
}
