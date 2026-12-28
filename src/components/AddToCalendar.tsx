import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Download } from 'lucide-react';
import { downloadIcs, googleCalendarUrl, type CalendarEvent } from '../lib/calendar';

/** Botón "Agendar la gala": Google Calendar o archivo .ics (iPhone, Outlook, etc.). */
export default function AddToCalendar({ event }: { event: CalendarEvent }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn-subtle !px-4 !py-2.5 !text-[11px]">
        <CalendarPlus className="h-4 w-4 text-neon" /> Agendar la gala
      </button>
      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 overflow-hidden rounded-xl border border-white/10 bg-graphite p-1.5 text-left shadow-2xl"
        >
          <a
            role="menuitem"
            href={googleCalendarUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-white/5"
          >
            <CalendarPlus className="h-4 w-4 text-neon" /> Google Calendar
          </a>
          <button
            role="menuitem"
            onClick={() => {
              downloadIcs(event, 'lukaquu-awards-gala.ics');
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/5"
          >
            <Download className="h-4 w-4 text-neon" /> iPhone, Outlook y otros (.ics)
          </button>
        </div>
      )}
    </div>
  );
}
