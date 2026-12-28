import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category, Nominee, Winner } from './types';

/**
 * Lee los nominados. Con supabase/08_detalles_y_tweets.sql aplicado, la
 * descripción, la estadística y el tweet llegan vacíos hasta que se publica el
 * ganador de su terna (el admin los recibe siempre). Si la función todavía no
 * existe en la base, se usa la lectura anterior para que el sitio no se caiga.
 */
export async function fetchNominees(client: SupabaseClient): Promise<Nominee[]> {
  const r = await client.rpc('list_nominees');
  if (!r.error) return (r.data ?? []) as Nominee[];
  if (r.error.code !== 'PGRST202' && !/list_nominees/.test(r.error.message)) throw r.error;
  const old = await client.from('nominees').select('*').order('sort_order').order('name');
  if (old.error) throw old.error;
  return (old.data ?? []) as Nominee[];
}

/**
 * ¿Se pueden mostrar los detalles (descripción, estadística, tweet) de los
 * nominados de esta terna? Solo cuando ya se anunció su ganador; los
 * moderadores no compiten, así que siempre.
 */
export function showNomineeDetails(category: Pick<Category, 'id' | 'kind'>, winners: Winner[]) {
  return category.kind === 'mods' || winners.some((w) => w.category_id === category.id && w.revealed);
}
