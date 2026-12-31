import { supabase } from '../lib/supabase';
import { uploadMedia } from './storage';

/**
 * Miniaturas automáticas de los videos MP4: se saca un cuadro real del video en el navegador
 * del admin, se sube como imagen al bucket y se guarda como miniatura del nominado.
 */

/** Las miniaturas generadas llevan esta marca en el nombre (así se pueden reemplazar solas). */
const AUTO_TAG = 'auto';
export const isAutoThumbnail = (url: string | null | undefined) => !!url && /-auto\.(webp|jpe?g)(\?|$)/i.test(url);

function waitFor(el: HTMLVideoElement, event: string, ms = 30000) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => done(new Error('El video tardó demasiado en cargar.')), ms);
    const ok = () => done();
    const fail = () => done(new Error('No se pudo leer el video.'));
    function done(err?: Error) {
      window.clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', fail);
      if (err) reject(err);
      else resolve();
    }
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', fail, { once: true });
  });
}

/** Brillo medio de la imagen (0–255), para descartar cuadros negros (fundidos, cortes). */
function brightness(src: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(src, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  return sum / (d.length / 4);
}

function toBlob(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) => {
        if (!b) return reject(new Error('No se pudo crear la imagen.'));
        // Safari viejo no sabe generar WebP y devuelve PNG: en ese caso, JPEG (pesa menos).
        if (b.type === 'image/webp') return resolve(b);
        c.toBlob((j) => (j ? resolve(j) : reject(new Error('No se pudo crear la imagen.'))), 'image/jpeg', 0.85);
      },
      'image/webp',
      0.82,
    ),
  );
}

/**
 * Saca un cuadro representativo de un video (archivo local o URL pública con CORS).
 * Prueba cerca de un tercio del clip y, si el cuadro sale negro, otros momentos.
 */
export async function captureFrame(src: string | File, maxSide = 720): Promise<Blob> {
  const objectUrl = typeof src === 'string' ? null : URL.createObjectURL(src);
  const v = document.createElement('video');
  v.crossOrigin = 'anonymous';
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = objectUrl ?? (src as string);
  try {
    await waitFor(v, 'loadeddata');
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const w = v.videoWidth;
    const h = v.videoHeight;
    if (!w || !h) throw new Error('El video no tiene imagen.');
    const scale = Math.min(1, maxSide / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';

    let best: { blob: Blob; light: number } | null = null;
    for (const f of [0.33, 0.5, 0.2, 0.7]) {
      if (dur) {
        v.currentTime = Math.min(Math.max(dur * f, 0.1), Math.max(0.1, dur - 0.1));
        await waitFor(v, 'seeked');
      }
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      let light: number;
      try {
        light = brightness(canvas);
      } catch {
        throw new Error('El servidor del video no permite sacarle cuadros.');
      }
      if (!best || light > best.light) best = { blob: await toBlob(canvas), light };
      if (light > 24 || !dur) break;
    }
    return best!.blob;
  } finally {
    v.removeAttribute('src');
    v.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/** Genera la miniatura y la sube al almacenamiento. Devuelve su URL pública. */
export async function makeThumbnail(src: string | File): Promise<string> {
  const blob = await captureFrame(src);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return uploadMedia(new File([blob], `miniatura.${ext}`, { type: blob.type }), 'thumbnails', AUTO_TAG);
}

/** Genera la miniatura de un nominado con video MP4 y la guarda. Devuelve la URL nueva. */
export async function generateNomineeThumbnail(n: { id: string; video_url: string | null }): Promise<string> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  if (!n.video_url) throw new Error('No tiene video.');
  const url = await makeThumbnail(n.video_url);
  const { error } = await supabase.from('nominees').update({ thumbnail_url: url }).eq('id', n.id);
  if (error) throw new Error(error.message);
  return url;
}
