/**
 * "Agendar la gala": link a Google Calendar y archivo .ics (Apple Calendar, Outlook…).
 * Todo se arma en el navegador; no se envía nada a ningún servidor propio.
 */
export interface CalendarEvent {
  title: string;
  start: Date;
  /** Duración estimada (min). */
  durationMin?: number;
  details?: string;
  url?: string;
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function googleCalendarUrl(e: CalendarEvent) {
  const end = new Date(e.start.getTime() + (e.durationMin ?? 180) * 60_000);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${stamp(e.start)}/${stamp(end)}`,
    details: [e.details, e.url].filter(Boolean).join('\n\n'),
  });
  if (e.url) p.set('location', e.url);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

export function icsContent(e: CalendarEvent) {
  const end = new Date(e.start.getTime() + (e.durationMin ?? 180) * 60_000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LuKaQuu Awards//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${stamp(e.start)}-gala@lukaquu-awards`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
    e.details ? `DESCRIPTION:${esc([e.details, e.url].filter(Boolean).join('\n\n'))}` : '',
    e.url ? `URL:${e.url}` : '',
    e.url ? `LOCATION:${esc(e.url)}` : '',
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(e.title)} empieza en 30 minutos`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcs(e: CalendarEvent, filename = 'gala.ics') {
  const blob = new Blob([icsContent(e)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
