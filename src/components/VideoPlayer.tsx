import { useState } from 'react';
import { Clapperboard, Play } from 'lucide-react';
import { autoThumbnail, parseTwitchClip, parseYouTubeId, twitchEmbed, youTubeEmbed } from '../lib/video';
import type { VideoType } from '../lib/types';
import { playSound } from '../lib/sound';
import { MEDIA_PLAY_EVENT } from '../lib/presentationMusic';

interface Props {
  type: VideoType | null;
  url: string | null;
  thumbnail: string | null;
  title: string;
  isDemo?: boolean;
  className?: string;
  /** Ajusta el reproductor a formato vertical (clips de celular). */
  vertical?: boolean;
}

const LABEL: Record<VideoType, string> = { mp4: 'MP4', youtube: 'YouTube', twitch: 'Twitch Clip' };

export default function VideoPlayer({ type, url, thumbnail, title, isDemo, className = '', vertical }: Props) {
  const [playing, setPlaying] = useState(false);
  const thumb = autoThumbnail(type, url, thumbnail);
  const frame = `relative w-full overflow-hidden rounded-2xl border border-neon/15 bg-black ${vertical ? 'aspect-[9/16] max-h-[70vh] mx-auto' : 'aspect-video'} ${className}`;

  // Sin video cargado todavía (o contenido de demostración)
  if (!type || !url) {
    return (
      <div className={frame}>
        <div className="absolute inset-0 bg-gradient-to-br from-forest/40 via-abyss to-black" />
        <div className="absolute inset-0 bg-grid opacity-40" />
        <div className="relative flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
          <Clapperboard className="h-8 w-8 text-neon/60" />
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-snow/70">
            {isDemo ? 'Video de demostración' : 'Video próximamente'}
          </p>
          <p className="max-w-[16rem] text-[11px] text-snow/40">
            {isDemo ? 'Espacio reservado: se reemplaza desde el panel.' : 'El clip todavía no fue cargado.'}
          </p>
        </div>
      </div>
    );
  }

  const ytId = type === 'youtube' ? parseYouTubeId(url) : null;
  const twSlug = type === 'twitch' ? parseTwitchClip(url) : null;

  if (playing) {
    return (
      <div className={frame}>
        {type === 'mp4' && (
          <video src={url} poster={thumb ?? undefined} controls autoPlay playsInline className="h-full w-full bg-black object-contain" />
        )}
        {ytId && (
          <iframe
            src={youTubeEmbed(ytId)}
            title={title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
        {twSlug && <iframe src={twitchEmbed(twSlug)} title={title} className="h-full w-full" allow="autoplay; fullscreen" allowFullScreen />}
        {!ytId && !twSlug && type !== 'mp4' && (
          <div className="grid h-full place-items-center text-sm text-snow/50">No se pudo cargar el video.</div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        playSound('click');
        setPlaying(true);
        // La presentación baja la música de fondo mientras suena el clip.
        window.dispatchEvent(new Event(MEDIA_PLAY_EVENT));
      }}
      className={`${frame} group block text-left`}
      aria-label={`Reproducir: ${title}`}
    >
      {thumb ? (
        <img src={thumb} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
      ) : type === 'mp4' ? (
        <video src={`${url}#t=0.5`} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-forest/40 via-abyss to-black">
          <div className="absolute inset-0 bg-grid opacity-40" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
      <span className="absolute left-3 top-3 chip border-white/15 bg-black/75 text-snow/80">{LABEL[type]}</span>
      <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand text-snow shadow-neon-lg ring-1 ring-neon/70 transition duration-300 group-hover:scale-110">
        <Play className="ml-1 h-7 w-7 fill-current" />
      </span>
    </button>
  );
}
