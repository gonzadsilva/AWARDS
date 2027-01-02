/**
 * Imágenes livianas: cada visita descarga las fotos y miniaturas desde Supabase Storage
 * (y eso cuenta para el límite de tráfico del plan). Se achican al tamaño con el que se
 * muestran y se pasan a WebP, que conserva la transparencia.
 */
export type ImageFolder = 'avatars' | 'thumbnails' | 'organizer';

/** Lado mayor máximo, en píxeles (el doble de lo que se ve en pantalla, para pantallas nítidas). */
export const IMAGE_MAX_SIDE: Record<ImageFolder, number> = { avatars: 512, organizer: 512, thumbnails: 1280 };

/**
 * Devuelve la imagen achicada en WebP, o null si no conviene (GIF animado, el navegador
 * no sabe generar WebP, o no queda más liviana).
 */
export async function compressImage(blob: Blob, maxSide: number, quality = 0.82): Promise<Blob | null> {
  if (blob.type === 'image/gif') return null; // podría ser animado: se deja como está
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(blob);
  } catch {
    return null;
  }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', quality));
  if (!out || out.type !== 'image/webp') return null;
  return out.size < blob.size ? out : null;
}
