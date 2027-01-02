import { Clapperboard } from 'lucide-react';
import { autoThumbnail } from '../lib/video';
import type { Nominee } from '../lib/types';

/**
 * Imagen de un nominado de una terna de clips: la miniatura del clip (la cargada o la de
 * YouTube/Twitch); si es un MP4 sin miniatura, el primer cuadro del video; si no hay
 * nada, un fondo con una claqueta. En las ternas de clips no se usa la foto/logo
 * del nominado: lo que se muestra es el clip.
 */
export default function ClipThumb({ nominee, className = '' }: { nominee: Pick<Nominee, 'video_type' | 'video_url' | 'thumbnail_url'>; className?: string }) {
  const thumb = autoThumbnail(nominee.video_type, nominee.video_url, nominee.thumbnail_url);
  const box = `relative overflow-hidden bg-black ${className}`;
  if (thumb) return <img src={thumb} alt="" loading="lazy" decoding="async" className={`${box} object-cover`} />;
  if (nominee.video_type === 'mp4' && nominee.video_url)
    return <video src={`${nominee.video_url}#t=0.5`} preload="metadata" muted playsInline aria-hidden className={`${box} object-cover`} />;
  return (
    <span className={`${box} grid place-items-center bg-gradient-to-br from-forest/40 via-abyss to-black`} aria-hidden>
      <Clapperboard className="h-1/3 w-1/3 text-neon/50" />
    </span>
  );
}
