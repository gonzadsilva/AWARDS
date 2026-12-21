/**
 * DATOS DE DEMOSTRACIÓN LOCALES — solo se usan en "modo vista previa",
 * es decir, cuando todavía no se configuró Supabase (.env vacío).
 * Una vez conectado Supabase, el sitio lee TODO desde la base de datos y
 * este archivo deja de usarse. No contiene votos ni resultados.
 */
import type { Category, EventSettings, Nominee } from './types';

export const DEFAULT_SETTINGS: EventSettings = {
  event_name: 'LUKAQUU AWARDS',
  subtitle: 'Una noche para reconocer los mejores momentos',
  description:
    'La comunidad, los momentos y los protagonistas de todo un año reunidos en una sola premiación',
  tagline: 'UNA COMUNIDAD. MUCHOS MOMENTOS. UNA SOLA PREMIACIÓN.',
  about_text: `Los LukaQuu Awards llegan para celebrar los mejores momentos, las jugadas más increíbles, los fails más memorables y todo aquello que hace única a nuestra comunidad.

Una noche para reconocer a quienes hicieron historia, a quienes estuvieron presentes y a quienes convirtieron cada stream en un momento inolvidable.

Porque detrás de cada directo hay una comunidad que merece su reconocimiento.`,
  organizer_name: 'LuKaQuu',
  organizer_bio: '',
  organizer_avatar_url: null,
  event_date: null,
  event_year: new Date().getFullYear(),
  voting_open: true,
  socials: {},
};

const RAW: Array<[string, string, string, string, Category['kind'], string | null]> = [
  ['suscriptor-del-ano', 'Suscriptor del año', 'Reconocimiento al usuario que se destacó por su apoyo y participación como suscriptor durante el año.', 'Star', 'community', 'Meses suscripto'],
  ['mayor-donador-de-suscripciones', 'Mayor donador de suscripciones del año', 'Para el usuario que más suscripciones regaló durante el año.', 'Gift', 'community', 'Suscripciones regaladas'],
  ['mayor-donador-de-kicks', 'Mayor donador de Kicks', 'Reconocimiento al usuario que más Kicks donó durante el año.', 'Coins', 'community', 'Kicks donados'],
  ['mas-horas-vistas', 'Usuario con más horas vistas', 'Para el usuario que acumuló la mayor cantidad de horas de visualización del contenido del streamer.', 'Clock', 'community', 'Horas vistas'],
  ['mas-mensajes-enviados', 'Usuario con más mensajes enviados', 'Reconocimiento al usuario que más mensajes envió en el chat durante el año.', 'MessagesSquare', 'community', 'Mensajes enviados'],
  ['mas-kicks-en-un-stream', 'Mayor cantidad de Kicks enviados en un solo stream', 'Para el usuario que realizó la mayor donación de Kicks durante una única transmisión.', 'Zap', 'community', 'Kicks en un stream'],
  ['mas-subs-regaladas-en-un-stream', 'Mayor cantidad de suscripciones regaladas en un solo stream', 'Para el usuario que regaló la mayor cantidad de suscripciones durante una única transmisión.', 'PartyPopper', 'community', 'Subs regaladas en un stream'],
  ['twittero-del-ano', 'Usuario twittero del año', 'Para el usuario más activo, creativo o destacado en Twitter/X en relación con la comunidad de LuKaQuu.', 'AtSign', 'community', 'Actividad en X'],
  ['clip-gracioso-del-ano', 'Clip gracioso del año', 'Para el clip que protagonizó el momento más divertido y generó las mayores risas.', 'Laugh', 'clip', null],
  ['clip-fail-del-ano', 'Clip fail del año', 'Para el clip que capturó el error, fracaso o momento más desastroso del año.', 'Skull', 'clip', null],
  ['clip-susto-del-ano', 'Clip susto del año', 'Para el clip que tuvo el momento más inesperado, aterrador o sorprendente.', 'Ghost', 'clip', null],
  ['clip-troll-del-ano', 'Clip troll del año', 'Para el clip que protagonizó la situación más troll, engañosa o divertida de la comunidad.', 'VenetianMask', 'clip', null],
];

export const DEMO_CATEGORIES: Category[] = RAW.map(([slug, name, description, icon, kind, stat_label], i) => ({
  id: `demo-cat-${i + 1}`,
  slug,
  name,
  description,
  icon,
  kind,
  stat_label,
  sort_order: i + 1,
  is_active: true,
  voting_open: true,
}));

export const DEMO_NOMINEES: Nominee[] = DEMO_CATEGORIES.flatMap((c) =>
  Array.from({ length: c.kind === 'clip' ? 4 : 5 }, (_, i) => ({
    id: `${c.id}-nom-${i + 1}`,
    category_id: c.id,
    name: c.kind === 'clip' ? `Clip demo ${i + 1}` : `Nominado demo ${i + 1}`,
    description:
      c.kind === 'clip'
        ? 'Contenido de demostración. Reemplazá este clip desde el panel de administración.'
        : 'Participante de demostración. Reemplazalo desde el panel de administración.',
    avatar_url: null,
    stat_value: c.kind === 'clip' ? null : 'Dato demo',
    video_type: null,
    video_url: null,
    thumbnail_url: null,
    sort_order: i + 1,
    is_demo: true,
  })),
);
