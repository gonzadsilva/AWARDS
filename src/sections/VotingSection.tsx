import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, ChevronRight, EyeOff, Fingerprint, Lock, MousePointerClick, ShieldCheck, Trophy, UserX } from 'lucide-react';
import { FadeIn, SectionHeading } from '../components/ui/Bits';
import { useData } from '../context/DataContext';
import { useVotes } from '../context/VotesContext';
import { CategoryIcon } from '../lib/icons';
import { isVotableCategory } from '../lib/voteState';

const STEPS = [
  { Icon: MousePointerClick, title: 'Elegí una categoría', text: 'Las ternas de contenido y las menciones especiales.' },
  { Icon: Trophy, title: 'Mirá a los nominados', text: 'Los clips se reproducen acá mismo, sin salir del sitio.' },
  { Icon: Check, title: 'Confirmá tu voto', text: 'Un voto por categoría. No se puede cambiar.' },
];

const PRIVACY = [
  { Icon: UserX, text: 'Sin registro: no pedimos nombre, email ni usuario de Kick, Twitch o redes.' },
  { Icon: EyeOff, text: 'Resultados 100% privados hasta la ceremonia. Nadie ve quién va ganando.' },
  { Icon: Fingerprint, text: 'Identificador anónimo y validación en el servidor para evitar votos repetidos.' },
  { Icon: ShieldCheck, text: 'No guardamos direcciones IP asociadas a los votos ni perfiles de votantes.' },
];

export default function VotingSection() {
  const { categories: allCategories, settings, previewMode } = useData();
  const { myVotes } = useVotes();
  // Se votan las ternas de contenido y las menciones especiales.
  const categories = allCategories.filter(isVotableCategory);
  const voted = categories.filter((c) => myVotes.has(c.id)).length;
  const total = categories.length;
  const pct = total ? voted / total : 0;
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <section id="votaciones" className="relative py-20 sm:py-28">
      <div className="container-x">
        <SectionHeading eyebrow="Votaciones" title={<>Tu voto, <span className="text-neon-gradient">anónimo</span> y seguro</>}>
          La comunidad vota <strong className="text-snow">{total} premios</strong>: las ternas de contenido y las menciones
          especiales. Los datos de la comunidad se anuncian directo con el dato.
        </SectionHeading>

        {!settings.voting_open && (
          <FadeIn className="mx-auto mb-10 max-w-2xl">
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-4 text-center font-display text-sm font-bold uppercase tracking-wider text-amber-200">
              <Lock className="h-4 w-4" /> Las votaciones han finalizado
            </div>
          </FadeIn>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-3">
            <div className="grid gap-3 sm:grid-cols-3">
              {STEPS.map(({ Icon, title, text }, i) => (
                <FadeIn key={title} delay={i * 0.08}>
                  <div className="card h-full p-5">
                    <span className="font-display text-xs font-bold text-neon/60">PASO 0{i + 1}</span>
                    <Icon className="mt-3 h-6 w-6 text-neon" />
                    <h3 className="mt-3 font-display text-sm font-bold uppercase">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-snow/50">{text}</p>
                  </div>
                </FadeIn>
              ))}
            </div>
            <FadeIn>
              <div className="card overflow-hidden p-6">
                <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(81,154,94,.14),transparent_70%)]" />
                <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wide">
                  <ShieldCheck className="h-5 w-5 text-neon" /> Privacidad garantizada
                </h3>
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

          <FadeIn className="min-w-0 lg:col-span-2" delay={0.1}>
            <div className="card flex h-full flex-col p-6">
              <div className="flex items-center gap-5">
                <div className="relative h-32 w-32 shrink-0">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                    <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="10" />
                    <motion.circle
                      cx="60"
                      cy="60"
                      r={R}
                      fill="none"
                      stroke="#519A5E"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={C}
                      initial={{ strokeDashoffset: C }}
                      whileInView={{ strokeDashoffset: C * (1 - pct) }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.2, ease: 'easeOut' }}
                    />
                  </svg>
                  <div className="absolute inset-0 grid place-items-center text-center">
                    <div>
                      <span className="font-display text-3xl font-black">{voted}</span>
                      <span className="text-sm text-snow/40">/{total}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="eyebrow">Tu progreso</p>
                  <p className="mt-2 font-display text-lg font-bold uppercase leading-tight">
                    {voted === total && total > 0
                      ? '¡Votaste en todas las categorías!'
                      : `Te ${total - voted === 1 ? 'falta 1 categoría' : `faltan ${total - voted} categorías`} por votar`}
                  </p>
                  <p className="mt-1 text-xs text-snow/45">Solo vos ves esta información.</p>
                </div>
              </div>

              <ul data-lenis-prevent className="mt-6 max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {categories.map((c) => {
                  const done = myVotes.has(c.id);
                  const closed = !settings.voting_open || !c.voting_open;
                  return (
                    <li key={c.id}>
                      <Link
                        to={`/categoria/${c.slug}`}
                        className="group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition hover:border-neon/20 hover:bg-neon/5"
                      >
                        <span
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                            done ? 'bg-neon text-abyss' : 'bg-white/5 text-snow/50'
                          }`}
                        >
                          {done ? <Check className="h-4 w-4" /> : <CategoryIcon name={c.icon} className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-snow/80">{c.name}</span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${done ? 'text-neon' : closed || previewMode ? 'text-snow/30' : 'text-snow/50'}`}>
                          {done ? 'Votado' : previewMode ? 'Pendiente' : closed ? 'Cerrada' : 'Votar'}
                        </span>
                        <ChevronRight className="h-4 w-4 text-snow/20 transition group-hover:translate-x-0.5 group-hover:text-neon" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
