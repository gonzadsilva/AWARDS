import type { VideoType } from './types';

export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return valid(u.pathname.slice(1).split('/')[0]);
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      if (u.searchParams.get('v')) return valid(u.searchParams.get('v')!);
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch {
    /* no es URL */
  }
  return null;
  function valid(id: string) {
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
}

/** Devuelve el "slug" de un Twitch Clip a partir de cualquier formato de link. */
export function parseTwitchClip(input: string): string | null {
  const s = input.trim();
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'clips.twitch.tv') {
      if (u.pathname.startsWith('/embed')) return u.searchParams.get('clip');
      const slug = u.pathname.slice(1).split('/')[0];
      return slug || null;
    }
    if (host === 'twitch.tv') {
      const m = u.pathname.match(/\/clip\/([A-Za-z0-9_-]+)/);
      if (m) return m[1];
    }
  } catch {
    if (/^[A-Za-z0-9_-]{6,}$/.test(s)) return s;
  }
  return null;
}

export function youTubeThumb(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function youTubeEmbed(id: string) {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
}

export function twitchEmbed(slug: string) {
  const parent = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  return `https://clips.twitch.tv/embed?clip=${encodeURIComponent(slug)}&parent=${encodeURIComponent(parent)}&autoplay=true`;
}

/** Intenta adivinar el tipo de video a partir de un link pegado. */
export function detectVideoType(url: string): VideoType | null {
  if (parseYouTubeId(url) && /youtu/.test(url)) return 'youtube';
  if (/twitch\.tv/.test(url) && parseTwitchClip(url)) return 'twitch';
  if (/^https?:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(url.trim()) || /\/storage\/v1\/object\/public\//.test(url))
    return 'mp4';
  return null;
}

/** Valida una URL de video según su tipo. Devuelve un mensaje de error o null. */
export function validateVideo(type: VideoType, url: string): string | null {
  if (!url.trim()) return 'Ingresá el link o subí un archivo.';
  if (type === 'youtube' && !parseYouTubeId(url)) return 'No se reconoce el link de YouTube.';
  if (type === 'twitch' && !parseTwitchClip(url)) return 'No se reconoce el link del Twitch Clip.';
  if (type === 'mp4' && !/^https?:\/\//i.test(url.trim())) return 'La URL del MP4 debe empezar con https://';
  return null;
}

/** Miniatura a mostrar para un video (la configurada o una automática). */
export function autoThumbnail(type: VideoType | null, url: string | null, custom: string | null) {
  if (custom) return custom;
  if (type === 'youtube' && url) {
    const id = parseYouTubeId(url);
    if (id) return youTubeThumb(id);
  }
  return null;
}
