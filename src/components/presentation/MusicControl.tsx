import { useEffect, useRef } from 'react';
import { Drum, Music, Pause, Play, RefreshCw, Trash2, Upload, Volume1, Volume2, VolumeX } from 'lucide-react';
import { chooseSong, removeSong, setVolume, toggleMusic, useMusic } from '../../lib/presentationMusic';
import { chime, setSfxEnabled, useSfxEnabled } from '../../lib/presentationSfx';

/** Botón de música de la barra de la presentación, con su panel (canción, play/pausa, volumen). */
export default function MusicControl({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const m = useMusic();
  const sfx = useSfxEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Se cierra al tocar afuera o con Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  const VolIcon = m.volume === 0 ? VolumeX : m.volume < 0.5 ? Volume1 : Volume2;
  const pick = () => fileRef.current?.click();

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        onClick={() => onOpenChange(!open)}
        className={`relative grid h-11 w-11 place-items-center rounded-xl border transition ${
          m.playing ? 'border-neon/50 bg-neon/10 text-neon' : 'border-white/10 bg-white/5 text-snow/80 hover:bg-white/10'
        }`}
        aria-label="Música de fondo"
        aria-expanded={open}
        title="Música de fondo (M)"
      >
        <Music className="h-5 w-5" />
        {m.playing && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />}
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void chooseSong(f);
          e.target.value = '';
        }}
      />

      {open && (
        <div
          className="absolute bottom-full right-0 mb-3 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-white/10 bg-[#121412] p-4 text-left shadow-2xl"
          role="dialog"
          aria-label="Música de fondo"
        >
          <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-neon">
            <Music className="h-4 w-4" /> Música de fondo
          </p>

          {m.name ? (
            <>
              <p className="mt-3 truncate text-sm font-semibold text-snow" title={m.name}>
                {m.name}
              </p>
              <p className="text-[11px] text-snow/40">{m.ducked ? 'Bajita mientras suena el clip' : 'En bucle'}</p>
              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={toggleMusic}
                  className="btn-neon h-10 w-10 shrink-0 !p-0"
                  aria-label={m.playing ? 'Pausar música' : 'Reproducir música'}
                  title={m.playing ? 'Pausar (M)' : 'Reproducir (M)'}
                >
                  {m.playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
                </button>
                <VolIcon className="h-4 w-4 shrink-0 text-snow/50" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={m.volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-full accent-[#519A5E]"
                  aria-label="Volumen de la música"
                />
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={pick} className="btn-subtle flex-1 !py-2 !text-[10px]">
                  <RefreshCw className="h-3.5 w-3.5" /> Cambiar
                </button>
                <button onClick={() => void removeSong()} className="btn-subtle !px-3 !py-2 !text-[10px]" aria-label="Quitar canción">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <button onClick={pick} className="btn-neon mt-3 w-full !py-2.5 !text-[11px]">
              <Upload className="h-4 w-4" /> Elegir canción de tu compu
            </button>
          )}

          {m.error && <p className="mt-2 text-xs text-red-300">{m.error}</p>}

          <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-white/5 pt-3">
            <Drum className="h-4 w-4 shrink-0 text-neon" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-snow">Efectos de sonido</span>
              <span className="block text-[11px] text-snow/40">Redoble en el suspenso e impacto al revelar</span>
            </span>
            <input
              type="checkbox"
              checked={sfx}
              onChange={(e) => {
                setSfxEnabled(e.target.checked);
                if (e.target.checked) chime(0.5);
              }}
              className="h-5 w-5 accent-[#519A5E]"
            />
          </label>

          <p className="mt-3 text-[11px] leading-relaxed text-snow/45">
            La canción queda guardada solo en este navegador: no se sube al sitio. Si transmitís en vivo, la música con
            derechos de autor puede generar silenciamientos o reclamos en la plataforma.
          </p>
        </div>
      )}
    </div>
  );
}
