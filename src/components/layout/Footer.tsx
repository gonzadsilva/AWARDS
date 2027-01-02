import { Instagram, MessageCircle, Music2, Twitch, Twitter, Youtube, Tv } from 'lucide-react';
import Emote from '../ui/Emote';
import { useData } from '../../context/DataContext';
import BrandLogo from '../BrandLogo';
import { DEVELOPER_NAME } from '../../lib/credits';
import type { Socials } from '../../lib/types';
import { useGoToSection, useNavItems } from './Navbar';

const SOCIALS: Array<{ key: keyof Socials; label: string; Icon: typeof Twitch }> = [
  { key: 'kick', label: 'Kick', Icon: Tv },
  { key: 'twitch', label: 'Twitch', Icon: Twitch },
  { key: 'youtube', label: 'YouTube', Icon: Youtube },
  { key: 'x', label: 'X / Twitter', Icon: Twitter },
  { key: 'instagram', label: 'Instagram', Icon: Instagram },
  { key: 'tiktok', label: 'TikTok', Icon: Music2 },
  { key: 'discord', label: 'Discord', Icon: MessageCircle },
];

export default function Footer() {
  const { settings } = useData();
  const go = useGoToSection();
  const navItems = useNavItems();
  const socials = SOCIALS.filter((s) => settings.socials?.[s.key]);
  const words = settings.event_name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : '';

  return (
    <footer className="relative mt-10 overflow-hidden border-t border-white/5 bg-gradient-to-b from-abyss to-[#0c0d0c]">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neon/60 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_50%_100%_at_50%_0%,rgba(81,154,94,.14),transparent)]" />

      <div className="container-x relative py-16">
        <Emote name="saludo" className="mx-auto mb-5 h-20 w-auto sm:h-24" />
        <p className="mx-auto max-w-4xl text-center font-display text-xl font-extrabold uppercase leading-tight tracking-tight sm:text-3xl lg:text-4xl">
          {settings.tagline.split('.').filter(Boolean).map((part, i, arr) => (
            <span key={i} className={i === arr.length - 1 ? 'text-neon-gradient' : 'text-snow'}>
              {part.trim()}.{i < arr.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>

        <div className="mt-14 grid gap-10 border-t border-white/5 pt-10 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <BrandLogo className="h-12" />
              <span className="font-display text-sm font-extrabold uppercase">
                {words.join(' ')} {last && <span className="text-neon">{last}</span>}
              </span>
            </div>
            <p className="mt-4 text-sm text-snow/50">
              Organizado por <span className="font-semibold text-snow">{settings.organizer_name}</span>
            </p>
            <p className="mt-1 text-sm text-snow/50">
              Desarrollado por <span className="font-semibold text-snow">{DEVELOPER_NAME}</span>
            </p>
            <p className="mt-1 text-sm text-snow/50">Edición {settings.event_year}</p>
          </div>

          <div>
            <p className="label">Navegación</p>
            <ul className="grid grid-cols-2 gap-2 text-sm">
              {navItems.map((n) => (
                <li key={n.id}>
                  <button onClick={() => go(n.id)} className="text-snow/60 transition hover:text-neon">
                    {n.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="label">Redes</p>
            {socials.length ? (
              <div className="flex flex-wrap gap-2">
                {socials.map(({ key, label, Icon }) => (
                  <a
                    key={key}
                    href={settings.socials[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-snow/70 transition hover:-translate-y-0.5 hover:border-neon/50 hover:text-neon hover:shadow-neon"
                    aria-label={label}
                    title={label}
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-sm text-snow/40">Próximamente.</p>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/5 pt-6 text-xs text-snow/35 sm:flex-row">
          <p>
            © {settings.event_year} {settings.event_name}. Votación anónima: no recopilamos datos personales.
          </p>
          <p>Hecho para la comunidad de {settings.organizer_name} 💚</p>
        </div>
      </div>
    </footer>
  );
}
