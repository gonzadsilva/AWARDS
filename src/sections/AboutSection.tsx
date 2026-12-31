import { Crown } from 'lucide-react';
import { FadeIn, SectionHeading } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import copaUrl from '../assets/copa.webp';
import BrandLogo, { LOGO_URL } from '../components/BrandLogo';
import { DEVELOPER_NAME } from '../lib/credits';
import { useData } from '../context/DataContext';

export default function AboutSection() {
  const { settings, categories, nominees } = useData();
  const paragraphs = settings.about_text.split(/\n\s*\n/).filter((p) => p.trim());

  return (
    <section id="sobre" className="relative py-20 sm:py-28">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="container-x">
        <SectionHeading eyebrow="Sobre el evento" title={<>Más que premios, <span className="text-neon-gradient">una comunidad</span></>} />

        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <FadeIn>
            <div className="space-y-5 text-base leading-relaxed text-snow/70 sm:text-lg">
              {paragraphs.map((p, i) => (
                <p key={i} className={i === paragraphs.length - 1 ? 'font-display text-lg font-bold uppercase leading-snug text-snow sm:text-xl' : ''}>
                  {p}
                </p>
              ))}
            </div>
            <div className="mt-10 grid grid-cols-3 gap-3">
              {[
                [categories.filter((c) => c.kind !== 'mods').length, 'Premios'],
                [nominees.length, 'Nominados'],
                [1, 'Noche'],
              ].map(([n, l]) => (
                <div key={l} className="card p-4 text-center">
                  <p className="font-display text-3xl font-black text-neon">{n}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-snow/45">{l}</p>
                </div>
              ))}
            </div>
          </FadeIn>

          <FadeIn delay={0.15}>
            <div className="relative overflow-hidden rounded-3xl border border-neon/25 bg-gradient-to-br from-forest/35 via-graphite to-abyss p-8 shadow-neon sm:p-10">
              <div className="absolute inset-0 bg-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
              <img
                src={copaUrl}
                alt=""
                aria-hidden
                width={720}
                height={900}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute -bottom-6 -right-4 h-60 w-auto opacity-20"
              />
              <div className="relative">
                <span className="chip border-neon/40 bg-neon/10 text-neon">
                  <Crown className="h-3 w-3" /> Organizado por
                </span>
                <div className="mt-6 flex items-center gap-5">
                  {!settings.organizer_avatar_url && LOGO_URL ? (
                    <BrandLogo className="h-20" framed={false} alt={settings.organizer_name} />
                  ) : (
                    <Avatar name={settings.organizer_name} src={settings.organizer_avatar_url} size="lg" ring />
                  )}
                  <div>
                    <p className="font-display text-3xl font-black uppercase tracking-tight sm:text-4xl">
                      <span className="text-neon-gradient text-glow">{settings.organizer_name}</span>
                    </p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-snow/50">Anfitrión de la ceremonia</p>
                  </div>
                </div>
                {settings.organizer_bio && <p className="mt-6 text-sm leading-relaxed text-snow/65">{settings.organizer_bio}</p>}
                <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 font-display text-sm font-bold uppercase tracking-[0.15em] text-snow sm:flex-row sm:items-center sm:justify-between">
                  <p>
                    Organizado por <span className="text-neon">{settings.organizer_name}</span>
                  </p>
                  <p className="text-snow/70">
                    Desarrollado por <span className="text-neon">{DEVELOPER_NAME}</span>
                  </p>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
