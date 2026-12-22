import { EyeOff, Fingerprint, Lock, ShieldCheck, UserX } from 'lucide-react';
import { FadeIn } from '../components/ui/Bits';
import { useData } from '../context/DataContext';

const PRIVACY = [
  { Icon: UserX, text: 'Sin registro: no pedimos nombre, email ni usuario de Kick, Twitch o redes.' },
  { Icon: EyeOff, text: 'Resultados 100% privados hasta la ceremonia. Nadie ve quién va ganando.' },
  { Icon: Fingerprint, text: 'Identificador anónimo y validación en el servidor para evitar votos repetidos.' },
  { Icon: ShieldCheck, text: 'No guardamos direcciones IP asociadas a los votos ni perfiles de votantes.' },
];

/** Bloque de privacidad de la votación (va debajo de las categorías). */
export default function VotingSection() {
  const { settings } = useData();

  return (
    <section id="votaciones" className="relative pb-20 sm:pb-28">
      <div className="container-x">
        {!settings.voting_open && (
          <FadeIn className="mx-auto mb-6 max-w-2xl">
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-4 text-center font-display text-sm font-bold uppercase tracking-wider text-amber-200">
              <Lock className="h-4 w-4" /> Las votaciones han finalizado
            </div>
          </FadeIn>
        )}

        <FadeIn>
          <div className="card relative overflow-hidden p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(81,154,94,.14),transparent_70%)]" />
            <h2 className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-wide sm:text-lg">
              <ShieldCheck className="h-5 w-5 text-neon" /> Privacidad garantizada
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {PRIVACY.map(({ Icon, text }) => (
                <li key={text} className="flex gap-3 text-sm text-snow/65">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-neon" /> {text}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-white/5 pt-4 text-[11px] leading-relaxed text-snow/35">
              Al ser una votación anónima, no es posible garantizar al 100% la identificación única de cada persona. El sistema limita
              los votos repetidos de manera razonable sin recopilar datos personales.
            </p>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
