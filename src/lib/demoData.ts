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
  // Datos de la comunidad (no se votan)
  ['suscriptor-del-ano', 'Suscriptor del año', 'El suscriptor con más meses acumulados en el año.', 'Star', 'community', 'Meses suscripto'],
  ['subeador-del-ano', 'Subeador del año', 'Quién más subs regaló a otros durante el año.', 'Gift', 'community', 'Subs regaladas'],
  ['kickero-del-ano', 'Kickero del año', 'Quién más Kicks donó en el año.', 'Coins', 'community', 'Kicks donados'],
  ['viewer-mas-fiel', 'Viewer más fiel', 'Quién acumuló más horas vistas en el canal.', 'Clock', 'community', 'Horas vistas'],
  ['chatter-del-ano', 'Chatter del año', 'Quién envió más mensajes en el chat.', 'MessagesSquare', 'community', 'Mensajes enviados'],
  ['kickero-unico', 'Kickero único', 'Quién donó más Kicks en un único stream (no en el acumulado anual).', 'Zap', 'community', 'Kicks en un stream'],
  ['twittero-del-ano', 'El twittero del año', 'Quién más escribió o interactuó sobre LuKaQuu y el canal en X.', 'AtSign', 'community', 'Interacciones en X'],
  ['subeador-unico', 'Subeador único', 'Quién regaló más subs en un único stream (no en el acumulado anual).', 'PartyPopper', 'community', 'Subs en un stream'],
  // Ternas de contenido (se votan)
  ['mejor-clip-del-ano', 'Mejor clip del año', 'El clip más gracioso del canal en el año.', 'Laugh', 'clip', null],
  ['susto-del-ano', 'El susto del año', 'El clip con el susto más grande: terror, jumpscares y sustos reales en cámara.', 'Ghost', 'clip', null],
  ['fail-del-ano', 'El fail del año', 'El fail más memorable del canal.', 'Skull', 'clip', null],
  ['stream-goty', 'Stream GOTY', 'El fragmento destacado del stream en el que mejor la pasó la comunidad.', 'Gamepad2', 'clip', null],
  ['troleo-del-ano', 'El troleo del año', 'El clip del mejor troleo del año.', 'VenetianMask', 'clip', null],
  // Menciones especiales (se votan)
  ['chatter-mas-gracioso', 'Chatter más gracioso', 'El miembro del chat con los mensajes más graciosos del año.', 'Smile', 'mention', null],
  ['bardero-del-ano', 'Bardero del año', 'Quién más bardea a LuKaQuu o más quilombo arma en el chat (en joda).', 'Flame', 'mention', null],
  ['streamer-del-ano', 'Streamer del año', 'El mejor streamer del año entre los nominados.', 'Mic', 'mention', null],
  // Agradecimiento (sin votación ni ganador)
  ['moderadores', 'Moderadores', 'Un agradecimiento a todos los moderadores por bancar los streams todo el año.', 'ShieldCheck', 'mods', null],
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

/** Nominados reales de "Streamer del año" (no son demo). */
const STREAMERS = ['Spreen', 'Davo', 'Coker', 'Goncho', 'LuKaQuu'];

const DEMO_COUNT: Record<Category['kind'], number> = { community: 5, clip: 4, mention: 4, mods: 6 };
const DEMO_NAME: Record<Category['kind'], string> = {
  community: 'Nominado demo',
  clip: 'Clip demo',
  mention: 'Candidato demo',
  mods: 'Moderador demo',
};

const EMPTY = { avatar_url: null, stat_value: null, video_type: null, video_url: null, thumbnail_url: null } as const;

export const DEMO_NOMINEES: Nominee[] = DEMO_CATEGORIES.flatMap((c): Nominee[] =>
  c.slug === 'streamer-del-ano'
    ? STREAMERS.map((name, i) => ({
        ...EMPTY,
        id: `${c.id}-nom-${i + 1}`,
        category_id: c.id,
        name,
        description: '',
        sort_order: i + 1,
        is_demo: false,
      }))
    : Array.from({ length: DEMO_COUNT[c.kind] }, (_, i) => ({
        ...EMPTY,
        id: `${c.id}-nom-${i + 1}`,
        category_id: c.id,
        name: `${DEMO_NAME[c.kind]} ${i + 1}`,
        description:
          c.kind === 'clip'
            ? 'Contenido de demostración. Reemplazá este clip desde el panel de administración.'
            : 'Participante de demostración. Reemplazalo desde el panel de administración.',
        stat_value: c.kind === 'community' ? 'Dato demo' : null,
        sort_order: i + 1,
        is_demo: true,
      })),
);
