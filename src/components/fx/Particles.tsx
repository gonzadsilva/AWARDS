import { useEffect, useRef } from 'react';

/**
 * Partículas verdes sutiles en canvas. Liviano: se pausa cuando no está en
 * pantalla o la pestaña está oculta, usa menos partículas en celulares y
 * respeta "reducir movimiento" (salvo con `always`, que usa la presentación).
 */
export default function Particles({
  density = 1,
  gold = false,
  className = '',
  always = false,
}: {
  density?: number;
  gold?: boolean;
  className?: string;
  /** Ignora "reducir movimiento" (la presentación es un show para el stream). */
  always?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = !always && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Resolución 1x a propósito: son puntos difusos y así el canvas pesa hasta 4 veces menos en celulares.
    const dpr = 1;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;

    type P = { x: number; y: number; r: number; vx: number; vy: number; a: number; tw: number; gold: boolean };
    let ps: P[] = [];

    const make = (randomY: boolean): P => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 10,
      r: Math.random() * 1.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.15,
      vy: -(Math.random() * 0.35 + 0.08),
      a: Math.random() * 0.6 + 0.2,
      tw: Math.random() * Math.PI * 2,
      gold: gold && Math.random() < 0.45,
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = w < 640 ? 18 : w < 1024 ? 32 : 48;
      const count = Math.round(base * density);
      ps = Array.from({ length: count }, () => make(true));
    };

    // Sprites pre-renderizados (mucho más barato que un gradiente por frame).
    const sprite = (rgb: string) => {
      const s = document.createElement('canvas');
      s.width = s.height = 32;
      const c = s.getContext('2d')!;
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, `rgba(${rgb},1)`);
      g.addColorStop(0.25, `rgba(${rgb},.6)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
      return s;
    };
    const neonSprite = sprite('81,154,94');
    const goldSprite = sprite('255,255,255');

    const draw = (step = 1) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        if (!reduce) {
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.tw += 0.03 * step;
          if (p.y < -10 || p.x < -10 || p.x > w + 10) Object.assign(p, make(false));
        }
        ctx.globalAlpha = p.a * (0.6 + Math.sin(p.tw) * 0.4);
        const size = p.r * 10;
        ctx.drawImage(p.gold ? goldSprite : neonSprite, p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    };

    // Un dibujo por cada refresco de pantalla (60, 144, 165 Hz…), con paso por
    // tiempo: la velocidad es la misma en cualquier monitor y el movimiento no
    // se ve "a saltos" (limitarlo a 30 fps se notaba como lag en pantallas rápidas).
    let lastT = 0;
    const loop = (t: number) => {
      draw(lastT ? Math.min((t - lastT) / 16.7, 4) : 1);
      lastT = t;
      if (!reduce && visible && document.visibilityState === 'visible') raf = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      lastT = 0;
      raf = requestAnimationFrame(loop);
    };

    resize();
    start();

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    });
    io.observe(canvas);
    const onVis = () => document.visibilityState === 'visible' && visible && start();
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [density, gold, always]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
