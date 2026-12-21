import { useId } from 'react';

/** Trofeo vectorial propio de los LUKAQUU AWARDS (verde neón o dorado). */
export default function Trophy({
  variant = 'neon',
  className = '',
  glow = true,
}: {
  variant?: 'neon' | 'gold';
  className?: string;
  glow?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  // Metal verde (paleta del canal) o platino (blanco + gris) para los ganadores.
  const stops =
    variant === 'gold'
      ? ['#3b3c3b', '#878787', '#FFFFFF', '#FFFFFF', '#878787', '#3b3c3b']
      : ['#173d20', '#2A783A', '#519A5E', '#FFFFFF', '#519A5E', '#2A783A'];
  const accent = '#FFFFFF';
  // Un solo drop-shadow corto: el brillo grande lo dan fondos con gradiente (más baratos).
  const shadow = variant === 'gold' ? 'drop-shadow(0 0 16px rgba(255,255,255,.35))' : 'drop-shadow(0 0 16px rgba(81,154,94,.5))';

  return (
    <svg
      viewBox="0 0 200 250"
      className={className}
      style={glow ? { filter: shadow } : undefined}
      role="img"
      aria-label="Trofeo LUKAQUU AWARDS"
    >
      <defs>
        <linearGradient id={`m-${id}`} x1="0" x2="1" y1="0" y2="0">
          {stops.map((c, i) => (
            <stop key={i} offset={`${(i / (stops.length - 1)) * 100}%`} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`v-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity=".55" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`b-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#1d241f" />
          <stop offset="100%" stopColor="#0a0d0b" />
        </linearGradient>
      </defs>

      {/* asas */}
      <g fill="none" stroke={`url(#m-${id})`} strokeWidth="9" strokeLinecap="round">
        <path d="M44 44 H26 C15 44 10 54 13 66 C18 88 32 101 52 106" />
        <path d="M156 44 H174 C185 44 190 54 187 66 C182 88 168 101 148 106" />
      </g>

      {/* copa */}
      <path d="M40 26 H160 V70 C160 116 134 146 100 152 C66 146 40 116 40 70 Z" fill={`url(#m-${id})`} />
      <path d="M40 26 H160 V70 C160 116 134 146 100 152 C66 146 40 116 40 70 Z" fill={`url(#v-${id})`} />
      <ellipse cx="100" cy="26" rx="60" ry="7" fill={accent} opacity=".85" />
      <ellipse cx="100" cy="27" rx="54" ry="4.5" fill="#000" opacity=".35" />
      <path d="M56 40 C54 80 64 112 86 136" stroke="#fff" strokeOpacity=".45" strokeWidth="4" fill="none" strokeLinecap="round" />

      {/* estrella */}
      <path
        d="M100 58 L107.6 73.4 L124.6 75.9 L112.3 87.9 L115.2 104.8 L100 96.8 L84.8 104.8 L87.7 87.9 L75.4 75.9 L92.4 73.4 Z"
        fill="#0a0d0b"
        opacity=".55"
      />
      <path
        d="M100 62 L106 74.5 L119.8 76.5 L109.9 86.2 L112.2 99.9 L100 93.4 L87.8 99.9 L90.1 86.2 L80.2 76.5 L94 74.5 Z"
        fill={accent}
      />

      {/* tallo y base */}
      <path d="M91 151 H109 L113 184 H87 Z" fill={`url(#m-${id})`} />
      <rect x="76" y="182" width="48" height="11" rx="3" fill={`url(#m-${id})`} />
      <path d="M62 196 H138 L147 226 H53 Z" fill={`url(#b-${id})`} stroke={`url(#m-${id})`} strokeWidth="2" />
      <rect x="44" y="226" width="112" height="16" rx="4" fill={`url(#m-${id})`} />
      <rect x="78" y="205" width="44" height="12" rx="2" fill="none" stroke={accent} strokeOpacity=".6" strokeWidth="1.5" />
    </svg>
  );
}
