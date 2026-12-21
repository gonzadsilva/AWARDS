import { useState } from 'react';
import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import Avatar from '../components/ui/Avatar';

export interface BarRow {
  id: string;
  name: string;
  value: number;
  avatar?: string | null;
  note?: string;
}

/**
 * Barras horizontales de una sola serie (votos). Un único tono para todas;
 * el líder se marca con ícono + texto, no con color. Cada fila muestra el
 * nombre, la cantidad y el porcentaje, así que se lee también como tabla.
 */
export default function VoteBars({ rows, total, showAvatars = true }: { rows: BarRow[]; total: number; showAvatars?: boolean }) {
  const [hover, setHover] = useState<string | null>(null);
  const sorted = [...rows].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const max = Math.max(1, ...sorted.map((r) => r.value));
  const topValue = sorted[0]?.value ?? 0;
  const tie = sorted.filter((r) => r.value === topValue).length > 1;

  if (!rows.length) return <p className="py-6 text-center text-sm text-snow/40">Sin nominados.</p>;

  return (
    <ol className="space-y-1" role="table" aria-label="Resultados de votación">
      {sorted.map((r, i) => {
        const pct = total ? (r.value / total) * 100 : 0;
        const leader = topValue > 0 && r.value === topValue;
        const isHover = hover === r.id;
        return (
          <li
            key={r.id}
            role="row"
            onMouseEnter={() => setHover(r.id)}
            onMouseLeave={() => setHover(null)}
            className={`relative grid grid-cols-[1.5rem_minmax(0,9rem)_1fr_auto] items-center gap-3 rounded-lg px-2 py-2 transition sm:grid-cols-[1.5rem_minmax(0,12rem)_1fr_auto] ${
              isHover ? 'bg-white/[0.04]' : ''
            }`}
          >
            <span role="cell" className="text-center font-display text-xs font-bold text-snow/40">
              {i + 1}
            </span>
            <span role="cell" className="flex min-w-0 items-center gap-2">
              {showAvatars && <Avatar name={r.name} src={r.avatar ?? null} size="sm" className="!h-7 !w-7 !text-[9px]" />}
              <span className="truncate text-sm font-semibold text-snow/90" title={r.name}>
                {r.name}
              </span>
              {leader && (
                <span className="chip shrink-0 border-neon/40 bg-neon/10 !px-1.5 !py-0.5 !text-[8px] text-neon" title={tie ? 'Empate en el primer lugar' : 'Más votado'}>
                  <Crown className="h-2.5 w-2.5" /> {tie ? 'Empate' : 'Más votado'}
                </span>
              )}
            </span>
            <span role="cell" className="relative h-3 overflow-hidden rounded-full bg-white/[0.04]">
              <motion.span
                className="absolute inset-y-0 left-0 rounded-full bg-neon"
                style={{ boxShadow: isHover ? '0 0 12px rgba(81,154,94,.6)' : undefined }}
                initial={{ width: 0 }}
                animate={{ width: `${(r.value / max) * 100}%` }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              />
            </span>
            <span role="cell" className="w-28 text-right text-sm tabular-nums">
              <strong className="text-snow">{r.value.toLocaleString('es-AR')}</strong>
              <span className="ml-1.5 text-xs text-snow/45">{pct.toFixed(1)}%</span>
            </span>
            {isHover && (
              <span className="pointer-events-none absolute -top-9 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-abyss px-3 py-1.5 text-xs text-snow shadow-xl">
                <strong>{r.name}</strong> · {r.value.toLocaleString('es-AR')} votos · {pct.toFixed(1)}% · puesto #{i + 1}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
