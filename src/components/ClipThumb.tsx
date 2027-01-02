import { Clapperboard } from 'lucide-react';
import { autoThumbnail } from '../lib/video';
import type { Nominee } from '../lib/types';

/**
 * Imagen de un nominado de una terna de clips: la miniatura del clip (la cargada o la de
 * YouTube/Twitch); si no hay, un fondo con una claqueta. (Un MP4 sin miniatura no se
 * precarga para sacar un cuadro: cada visita descargaría parte del video del Storage.) En las ternas de clips no se usa la foto/logo
 * del nominado: lo que se muestra es el clip.
 */
export default function ClipThumb({ nominee, className = '' }: { nominee: Pick<Nominee, 'video_type' | 'video_url' | 'thumbnail_url'>; className?: string }) {
  const thumb = autoThumbnail(nominee.video_type, nominee.video_url, nominee.thumbnail_url);
  const box = `relative overflow-hidden bg-black ${className}`;
  if (thumb) return <img src={thumb} alt="" loading="lazy" decoding="async" className={`${box} object-cover`} />;
  return (
    <span className={`${box} grid place-items-center bg-gradient-to-br from-forest/40 via-abyss to-black`} aria-hidden>
      <Clapperboard className="h-1/3 w-1/3 text-neon/50" />
    </span>
  );
}
