import { useState } from 'react';

function initials(name: string) {
  return name
    .replace(/[^\p{L}\p{N}\s_]/gu, '')
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '?';
}

function hue(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export default function Avatar({
  name,
  src,
  size = 'md',
  ring = false,
  gold = false,
  className = '',
}: {
  name: string;
  src: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  gold?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const dims = { sm: 'h-10 w-10 text-xs', md: 'h-16 w-16 text-base', lg: 'h-24 w-24 text-2xl', xl: 'h-36 w-36 text-4xl' }[size];
  const ringCls = gold
    ? 'ring-2 ring-gold ring-offset-4 ring-offset-abyss shadow-gold'
    : ring
      ? 'ring-2 ring-neon/70 ring-offset-4 ring-offset-abyss shadow-neon'
      : 'ring-1 ring-white/10';
  // Tono verde con leve variación por nombre para diferenciar a los nominados.
  const h = 100 + (hue(name) % 50);
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full ${dims} ${ringCls} ${className}`}>
      {src && !failed ? (
        <img src={src} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <div
          className="grid h-full w-full place-items-center font-display font-bold text-snow"
          style={{ background: `radial-gradient(circle at 30% 25%, hsl(${h} 90% 45% / .55), hsl(${h} 60% 12%) 70%)` }}
          aria-label={name}
        >
          {initials(name)}
        </div>
      )}
    </div>
  );
}
