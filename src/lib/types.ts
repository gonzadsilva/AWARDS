/**
 * community: dato de Kick/bot, se anuncia directo (sin votación).
 * clip:      ternas de contenido, vota la comunidad.
 * mention:   menciones especiales (personas nominadas), vota la comunidad.
 * mods:      agradecimiento a los moderadores: sin votación ni ganador.
 */
export type CategoryKind = 'community' | 'clip' | 'mention' | 'mods';
export type VideoType = 'mp4' | 'youtube' | 'twitch';

export interface Socials {
  twitch?: string;
  kick?: string;
  youtube?: string;
  x?: string;
  instagram?: string;
  tiktok?: string;
  discord?: string;
}

export interface EventSettings {
  event_name: string;
  subtitle: string;
  description: string;
  tagline: string;
  about_text: string;
  organizer_name: string;
  organizer_bio: string;
  organizer_avatar_url: string | null;
  event_date: string | null;
  event_year: number;
  voting_open: boolean;
  /** La gala se está transmitiendo ahora (requiere supabase/09_gala_en_vivo.sql). */
  live_now?: boolean;
  socials: Socials;
  updated_at?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  kind: CategoryKind;
  stat_label: string | null;
  sort_order: number;
  is_active: boolean;
  voting_open: boolean;
}

export interface Nominee {
  id: string;
  category_id: string;
  name: string;
  description: string;
  avatar_url: string | null;
  stat_value: string | null;
  video_type: VideoType | null;
  video_url: string | null;
  thumbnail_url: string | null;
  /** Tweet con el que compite (opcional). Requiere supabase/08_detalles_y_tweets.sql. */
  tweet_url?: string | null;
  sort_order: number;
  is_demo: boolean;
}

export interface Winner {
  category_id: string;
  nominee_id: string | null;
  /** Podio opcional (solo datos de la comunidad). Requiere supabase/07_top3.sql. */
  second_id?: string | null;
  third_id?: string | null;
  revealed: boolean;
  revealed_at: string | null;
}

export type VoteStatus = 'ok' | 'already_voted' | 'voting_closed' | 'invalid' | 'rate_limited' | 'captcha';

export interface VoteResultRow {
  category_id: string;
  nominee_id: string;
  vote_count: number;
}
