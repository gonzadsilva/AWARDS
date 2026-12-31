import { MEDIA_BUCKET, supabase } from '../lib/supabase';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm'];
export const MAX_IMAGE_MB = 5;
export const MAX_VIDEO_MB = 50;

export function validateFile(file: File, kind: 'image' | 'video'): string | null {
  const types = kind === 'image' ? IMAGE_TYPES : VIDEO_TYPES;
  const max = kind === 'image' ? MAX_IMAGE_MB : MAX_VIDEO_MB;
  if (!types.includes(file.type)) {
    return kind === 'image' ? 'Formato no permitido. Usá PNG, JPG, WEBP, GIF o AVIF.' : 'Formato no permitido. Usá MP4 (o WEBM).';
  }
  if (file.size > max * 1024 * 1024) return `El archivo supera el máximo de ${max} MB.`;
  return null;
}

/** Sube un archivo al bucket público "media" y devuelve su URL pública. `tag` se agrega al nombre del archivo. */
export async function uploadMedia(file: File, folder: 'avatars' | 'thumbnails' | 'videos' | 'organizer', tag?: string): Promise<string> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}${tag ? `-${tag.replace(/[^a-z0-9]/g, '')}` : ''}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(`No se pudo subir el archivo: ${error.message}`);
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Borra el archivo solo si ningún otro nominado lo sigue usando (p. ej. tras "Duplicar"). */
export async function removeMediaIfUnused(
  url: string | null | undefined,
  nominees: Array<{ id: string; avatar_url: string | null; video_url: string | null; thumbnail_url: string | null }>,
  excludeId: string,
) {
  if (!url) return;
  const used = nominees.some((n) => n.id !== excludeId && [n.avatar_url, n.video_url, n.thumbnail_url].includes(url));
  if (!used) await removeMediaIfOwned(url);
}

/** Si la URL pertenece a nuestro bucket, borra el archivo (silencioso si falla). */
export async function removeMediaIfOwned(url: string | null | undefined) {
  if (!supabase || !url) return;
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return;
  const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
  await supabase.storage.from(MEDIA_BUCKET).remove([path]).catch(() => undefined);
}
