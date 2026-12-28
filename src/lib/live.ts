import type { EventSettings } from './types';

const PLATFORMS: Array<{ key: 'kick' | 'twitch' | 'youtube'; label: string }> = [
  { key: 'kick', label: 'Kick' },
  { key: 'twitch', label: 'Twitch' },
  { key: 'youtube', label: 'YouTube' },
];

/** Link al stream de la gala: el primer canal cargado en Ajustes → Redes (Kick, Twitch o YouTube). */
export function streamLink(settings: Pick<EventSettings, 'socials'>): { url: string; label: string } | null {
  for (const p of PLATFORMS) {
    const url = settings.socials?.[p.key]?.trim();
    if (url && /^https:\/\//i.test(url)) return { url, label: p.label };
  }
  return null;
}
