import { useMemo } from 'react';
import { motion } from 'framer-motion';

/** Explosión de destellos para celebraciones (voto registrado / ganador). */
export default function Burst({ count = 36, gold = false, radius = 220 }: { count?: number; gold?: boolean; radius?: number }) {
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const dist = radius * (0.45 + Math.random() * 0.75);
        const isGold = gold ? Math.random() < 0.6 : Math.random() < 0.15;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: 4 + Math.random() * 7,
          rot: Math.random() * 360,
          delay: Math.random() * 0.15,
          color: isGold ? '#FFFFFF' : Math.random() < 0.3 ? '#FFFFFF' : '#519A5E',
          shape: Math.random() < 0.5 ? 'rounded-full' : 'rounded-[2px]',
        };
      }),
    [count, gold, radius],
  );

  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className={`absolute block ${p.shape}`}
          style={{ width: p.size, height: p.size, background: p.color, boxShadow: `0 0 10px ${p.color}` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
          animate={{ x: p.x, y: p.y + 40, opacity: 0, scale: 1, rotate: p.rot }}
          transition={{ duration: 1.4, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </div>
  );
}
