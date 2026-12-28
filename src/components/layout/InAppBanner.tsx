import { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { androidOpenInBrowserUrl, inAppBrowser, isAndroid } from '../../lib/inApp';

const KEY = 'lkq_inapp_dismissed';

/** Aviso discreto (una vez por visita) para quien abrió la web desde Instagram, TikTok, etc. */
export default function InAppBanner() {
  const [app] = useState(() => inAppBrowser());
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);
  if (!app || hidden) return null;

  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      window.prompt('Copiá el link:', location.href);
    }
  };

  return (
    <div className="fixed inset-x-0 top-16 z-40 flex justify-center px-3 lg:top-[72px]" role="status">
      <div className="mt-2 flex w-full max-w-xl items-start gap-3 rounded-xl border border-neon/30 bg-graphite/95 p-3 text-xs text-snow/75 shadow-2xl">
        <div className="min-w-0 flex-1">
          <p>
            Estás dentro de <strong className="text-snow">{app}</strong>. Para votar y ver los clips sin problemas, abrí la web en tu navegador
            {isAndroid() ? '.' : ' (menú ••• → "Abrir en el navegador").'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {isAndroid() && (
              <a href={androidOpenInBrowserUrl()} className="btn-neon !px-3 !py-1.5 !text-[10px]">
                <ExternalLink className="h-3.5 w-3.5" /> Abrir en el navegador
              </a>
            )}
            <button onClick={() => void copy()} className="btn-subtle !px-3 !py-1.5 !text-[10px]">
              {copied ? <Check className="h-3.5 w-3.5 text-neon" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Link copiado' : 'Copiar link'}
            </button>
          </div>
        </div>
        <button onClick={close} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-snow/50 hover:bg-white/5 hover:text-snow" aria-label="Cerrar aviso">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
