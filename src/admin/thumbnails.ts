import { supabase } from '../lib/supabase';
import { uploadMedia } from './storage';

/**
 * Miniaturas automáticas de los videos MP4: se saca un cuadro real del video en el navegador
 * del admin, se sube como imagen al bucket y se guarda como miniatura del nominado.
 */

/** Las miniaturas generadas llevan esta marca en el nombre (así se pueden reemplazar solas). */
const AUTO_TAG = 'auto';
export const isAutoThumbnail = (url: string | null | undefined) => !!url && /-auto\.(webp|jpe?g)(\?|$)/i.test(url);

const MEDIA_ERRORS: Record<number, string> = {
  1: 'Se canceló la carga del video.',
  2: 'Falló la descarga del video (problema de red).',
  3: 'El navegador no pudo decodificar el video.',
  4: 'El formato del video no es compatible con este navegador.',
};

/** Espera a que el video tenga al menos `state` (readyState) o a que dispare `event`. */
function waitFor(v: HTMLVideoElement, event: string, ms: number, ready?: number) {
  return new Promise<void>((resolve, reject) => {
    if (ready !== undefined && v.readyState >= ready) return resolve();
    const timer = window.setTimeout(() => done(new Error('El video tardó demasiado en cargar.')), ms);
    const ok = () => done();
    const fail = () => done(new Error(MEDIA_ERRORS[v.error?.code ?? 0] ?? 'No se pudo leer el video.'));
    function done(err?: Error) {
      window.clearTimeout(timer);
      v.removeEventListener(event, ok);
      v.removeEventListener('error', fail);
      if (err) reject(err);
      else resolve();
    }
    v.addEventListener(event, ok);
    v.addEventListener('error', fail);
  });
}

/** Los navegadores frenan la carga de videos en pestañas ocultas: se espera a que vuelva a verse. */
function whenVisible() {
  if (!document.hidden) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const on = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', on);
      resolve();
    };
    document.addEventListener('visibilitychange', on);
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

/** Saca el cuadro desde una dirección (URL pública con CORS o blob: local). */
async function captureFrom(src: string, maxSide: number): Promise<Blob> {
  const v = document.createElement('video');
  if (!src.startsWith('blob:')) v.crossOrigin = 'anonymous';
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  // En la página (invisible): algunos navegadores no cargan videos que no están en el documento.
  v.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none;';
  document.body.appendChild(v);
  v.src = src;
  v.load();
  // Celulares y modo ahorro de datos: no cargan nada hasta reproducir. Un play en silencio lo destraba.
  const kick = window.setTimeout(() => {
    if (v.readyState < 1) v.play().then(() => v.pause()).catch(() => undefined);
  }, 1500);
  try {
    await waitFor(v, 'loadedmetadata', 25000, 1);
    window.clearTimeout(kick);
    if (!v.paused) v.pause();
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
        const seeked = waitFor(v, 'seeked', 25000);
        v.currentTime = Math.min(Math.max(dur * f, 0.1), Math.max(0.1, dur - 0.1));
        await seeked;
      }
      await waitFor(v, 'loadeddata', 10000, 2);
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
    window.clearTimeout(kick);
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }
}

/**
 * Saca un cuadro representativo de un video (archivo local o URL pública).
 * Prueba cerca de un tercio del clip y, si el cuadro sale negro, otros momentos.
 * Si el navegador no carga el video desde su dirección, lo descarga entero y lo lee desde la memoria.
 */
export async function captureFrame(src: string | File, maxSide = 720): Promise<Blob> {
  await whenVisible();
  if (typeof src !== 'string') {
    const local = URL.createObjectURL(src);
    try {
      return await captureFrom(local, maxSide);
    } finally {
      URL.revokeObjectURL(local);
    }
  }
  try {
    return await captureFrom(src, maxSide);
  } catch (first) {
    if ((first as Error).message.includes('no permite sacarle cuadros')) throw first;
    await whenVisible();
    let blob: Blob;
    try {
      const r = await fetch(src);
      if (!r.ok) throw new Error(`El servidor respondió ${r.status}.`);
      blob = await r.blob();
    } catch (e) {
      throw new Error(`${(first as Error).message} Tampoco se pudo descargar: ${(e as Error).message}`);
    }
    const local = URL.createObjectURL(blob);
    try {
      return await captureFrom(local, maxSide);
    } finally {
      URL.revokeObjectURL(local);
    }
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
