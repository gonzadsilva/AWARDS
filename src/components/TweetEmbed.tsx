import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { parseTweet, tweetEmbedUrl } from '../lib/tweet';

/**
 * Tweet embebido con el visor oficial de X (un iframe de platform.twitter.com:
 * no se carga ningún script de X en el sitio). El visor avisa su altura por
 * postMessage y el marco se ajusta solo. Debajo queda el link a X por si el
 * tweet se borró o un bloqueador impide mostrarlo.
 */
export default function TweetEmbed({ url, className = '' }: { url: string; className?: string }) {
  const tweet = parseTweet(url);
  const embedId = `lkq-tw-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!tweet) return;
    setHeight(null);
    setSlow(false);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://platform.twitter.com' || e.source !== frame.current?.contentWindow) return;
      let data: unknown = e.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      const msg = (data as { 'twttr.embed'?: { method?: string; params?: Array<{ height?: number }> } })?.['twttr.embed'];
      if (msg?.method === 'twttr.private.resize') {
        const h = Number(msg.params?.[0]?.height);
        if (h > 0) setHeight(Math.ceil(h));
      }
    };
    window.addEventListener('message', onMessage);
    const t = window.setTimeout(() => setSlow(true), 10_000);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(t);
    };
  }, [tweet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tweet) return null;
  const href = `https://x.com/${tweet.user}/status/${tweet.id}`;

  return (
    <div className={`mx-auto w-full max-w-[550px] ${className}`}>
      <div className="relative overflow-hidden rounded-2xl" style={{ height: height ?? 240 }}>
        {height === null && (
          <div className="absolute inset-0 grid place-items-center rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
            {slow ? (
              <p className="text-xs text-snow/50">No se pudo mostrar el tweet acá. Abrilo en X con el link de abajo.</p>
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-neon/70" />
            )}
          </div>
        )}
        <iframe
          ref={frame}
          key={tweet.id}
          src={tweetEmbedUrl(tweet.id, embedId)}
          title={`Tweet de @${tweet.user}`}
          loading="lazy"
          scrolling="no"
          className={`relative block h-full w-full border-0 transition-opacity duration-300 ${height === null ? 'opacity-0' : 'opacity-100'}`}
        />
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-snow/45 transition hover:text-neon"
      >
        Ver en X <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
