import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** true cuando las variables de entorno de Supabase están configuradas. */
export const isSupabaseConfigured = Boolean(url && anonKey && /^https?:\/\//.test(url));

/**
 * Cliente público de Supabase. Usa SOLO la clave pública (anon/publishable).
 * Es `null` si todavía no se configuró el archivo .env: en ese caso el sitio
 * funciona en "modo vista previa" con datos de demostración locales y
 * todas las funciones que requieren servidor quedan deshabilitadas.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: 'lkq-admin-auth',
      },
    })
  : null;

export const MEDIA_BUCKET = 'media';
