import clip from '../../assets/emotes/clip.webp';
import clipStill from '../../assets/emotes/clip-quieto.webp';
import ban from '../../assets/emotes/ban.webp';
import banStill from '../../assets/emotes/ban-quieto.webp';
import pochoclos from '../../assets/emotes/pochoclos.webp';
import sorpresa from '../../assets/emotes/sorpresa.webp';
import copa from '../../assets/emotes/copa.webp';
import corazon from '../../assets/emotes/corazon.webp';
import dafuq from '../../assets/emotes/dafuq.webp';
import saludo from '../../assets/emotes/saludo.webp';

/**
 * Emotes del canal, usados como decoración puntual (minimalista) en el sitio.
 * Los animados tienen una versión quieta para quien pidió "reducir movimiento".
 * Son decorativos: no los leen los lectores de pantalla.
 */
const EMOTES = {
  clip: { src: clip, still: clipStill, w: 240, h: 240 },
  ban: { src: ban, still: banStill, w: 240, h: 240 },
  pochoclos: { src: pochoclos, w: 200, h: 220 },
  sorpresa: { src: sorpresa, w: 256, h: 256 },
  copa: { src: copa, w: 200, h: 158 },
  corazon: { src: corazon, w: 256, h: 256 },
  dafuq: { src: dafuq, w: 200, h: 256 },
  saludo: { src: saludo, w: 256, h: 256 },
} as const satisfies Record<string, { src: string; still?: string; w: number; h: number }>;

export type EmoteName = keyof typeof EMOTES;

/** El emote que acompaña a cada tipo de terna. */
export const KIND_EMOTE: Record<string, EmoteName> = { clip: 'clip', mention: 'pochoclos', community: 'sorpresa', mods: 'ban' };

export default function Emote({ name, className = '', eager = false }: { name: EmoteName; className?: string; eager?: boolean }) {
  const e: { src: string; still?: string; w: number; h: number } = EMOTES[name];
  const img = (
    <img
      src={e.src}
      alt=""
      aria-hidden
      width={e.w}
      height={e.h}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={`pointer-events-none select-none object-contain ${className}`}
    />
  );
  if (!e.still) return img;
  return (
    <picture className="contents">
      <source srcSet={e.still} media="(prefers-reduced-motion: reduce)" />
      {img}
    </picture>
  );
}
