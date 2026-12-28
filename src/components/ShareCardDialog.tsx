import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share2, X } from 'lucide-react';
import { canShareFiles, xIntentUrl } from '../lib/shareCard';
import { inAppBrowser } from '../lib/inApp';

/**
 * Vista previa de una tarjeta para compartir + opciones: menú nativo del celular
 * (Instagram, WhatsApp, X…), descargar la imagen o publicar en X.
 * Dentro de las apps (Instagram, TikTok…) no se puede descargar: se explica cómo guardarla.
 */
export default function ShareCardDialog({
  open,
  onClose,
  make,
  filename,
  text,
}: {
  open: boolean;
  onClose: () => void;
  /** Genera la imagen (se llama al abrir). */
  make: () => Promise<Blob>;
  filename: string;
  /** Texto para acompañar la imagen al compartir. */
  text: string;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const inApp = inAppBrowser();

  useEffect(() => {
    if (!open) return;
    let cancel = false;
    let objectUrl: string | null = null;
    setFile(null);
    setUrl(null);
    setFailed(false);
    make()
      .then((blob) => {
        if (cancel) return;
        const f = new File([blob], filename, { type: blob.type || 'image/png' });
        objectUrl = URL.createObjectURL(blob);
        setFile(f);
        setUrl(objectUrl);
      })
      .catch((e) => {
        console.error(e);
        if (!cancel) setFailed(true);
      });
    return () => {
      cancel = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text });
    } catch {
      /* el usuario canceló */
    }
  };
  const download = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const nativeShare = !!file && canShareFiles(file);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/85 p-4"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
          role="dialog"
          aria-modal="true"
          aria-label="Compartir"
        >
          <motion.div
            className="relative flex w-full max-w-sm flex-col items-center gap-4 py-6"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
          >
            <button
              onClick={onClose}
              className="absolute -top-1 right-0 grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/70 text-snow/70 hover:text-snow"
              aria-label="Cerrar"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mt-8 aspect-[9/16] w-[min(70vw,300px)] overflow-hidden rounded-2xl border border-white/10 bg-graphite shadow-2xl">
              {url ? (
                <img src={url} alt="Tarjeta para compartir" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-xs text-snow/50">
                  {failed ? 'No se pudo crear la imagen.' : <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-neon" />}
                </div>
              )}
            </div>
            {inApp && url && <p className="text-center text-xs text-snow/60">Mantené apretada la imagen para guardarla.</p>}
            <div className="grid w-full gap-2">
              {nativeShare && (
                <button onClick={() => void share()} className="btn-neon w-full">
                  <Share2 className="h-4 w-4" /> Compartir
                </button>
              )}
              {!inApp && (
                <button onClick={download} disabled={!url} className={`${nativeShare ? 'btn-subtle' : 'btn-neon'} w-full`}>
                  <Download className="h-4 w-4" /> Descargar imagen
                </button>
              )}
              <a href={xIntentUrl(text)} target="_blank" rel="noopener noreferrer" className="btn-subtle w-full">
                <span className="font-black">𝕏</span> Publicar en X
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
