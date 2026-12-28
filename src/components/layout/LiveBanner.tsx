import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Radio, Trophy, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { streamLink } from '../../lib/live';

/** Mientras la gala está en vivo: aviso flotante con el link al stream y a los ganadores. */
export default function LiveBanner() {
  const { settings } = useData();
  const [closed, setClosed] = useState(false);
  if (!settings.live_now || closed) return null;
  const stream = streamLink(settings);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-safe" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-red-500/40 bg-black/90 py-1.5 pl-3 pr-1.5 text-xs shadow-[0_10px_40px_rgba(0,0,0,.6)]">
        <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-[10px] font-bold uppercase tracking-wider text-red-300">
          <Radio className="h-3.5 w-3.5 animate-pulse text-red-400" />
          <span className="hidden sm:inline">La gala está</span> en vivo
        </span>
        {stream && (
          <a href={stream.url} target="_blank" rel="noopener noreferrer" className="btn-neon !rounded-full !px-3 !py-1.5 !text-[10px]">
            <ExternalLink className="h-3.5 w-3.5" /> {stream.label}
          </a>
        )}
        <Link to="/#ganadores" className="btn-subtle !rounded-full !px-3 !py-1.5 !text-[10px]">
          <Trophy className="h-3.5 w-3.5 text-gold" /> Ganadores
        </Link>
        <button onClick={() => setClosed(true)} className="grid h-7 w-7 place-items-center rounded-full text-snow/40 hover:text-snow" aria-label="Cerrar aviso">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
