import { Clapperboard, Users } from 'lucide-react';
import CategoryCard from '../components/CategoryCard';
import { FadeIn, SectionHeading } from '../components/ui/Bits';
import Spinner from '../components/ui/Spinner';
import { useData } from '../context/DataContext';

export default function CategoriesSection() {
  const { categories, loading, settings } = useData();
  const community = categories.filter((c) => c.kind === 'community');
  const clips = categories.filter((c) => c.kind === 'clip');
  const numberOf = (id: string) => categories.findIndex((c) => c.id === id) + 1;

  return (
    <section id="categorias" className="relative py-20 sm:py-28">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="container-x">
        <SectionHeading
          eyebrow="Categorías oficiales"
          title={
            <>
              {categories.length || 12} premios. <span className="text-neon-gradient">Una sola noche.</span>
            </>
          }
        >
          Conocé a los nominados de cada premio. <strong className="text-snow">Los clips del año se votan</strong>: un voto por
          categoría. Los premios de comunidad los define {settings.organizer_name}.
        </SectionHeading>

        {loading ? (
          <Spinner label="Cargando categorías…" className="py-20" />
        ) : (
          <>
            {community.length > 0 && (
              <div>
                <FadeIn className="mb-6 flex items-end justify-between gap-4 border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-neon/10 text-neon">
                      <Users className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-extrabold uppercase tracking-tight sm:text-xl">Comunidad & estadísticas</h3>
                      <p className="text-xs text-snow/45">Los protagonistas del chat, las subs y los Kicks. Sin votación: elige el organizador.</p>
                    </div>
                  </div>
                  <span className="hidden font-display text-xs font-bold text-snow/30 sm:block">
                    {String(numberOf(community[0].id)).padStart(2, '0')} — {String(numberOf(community[community.length - 1].id)).padStart(2, '0')}
                  </span>
                </FadeIn>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {community.map((c, i) => (
                    <CategoryCard key={c.id} category={c} number={numberOf(c.id)} index={i} />
                  ))}
                </div>
              </div>
            )}

            {clips.length > 0 && (
              <div className="mt-16">
                <FadeIn className="mb-6 flex items-end justify-between gap-4 border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-neon/10 text-neon">
                      <Clapperboard className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-extrabold uppercase tracking-tight sm:text-xl">Clips del año</h3>
                      <p className="text-xs text-snow/45">Los momentos que quedaron grabados. Dale play y votá: ¡acá decide la comunidad!</p>
                    </div>
                  </div>
                  <span className="hidden font-display text-xs font-bold text-snow/30 sm:block">
                    {String(numberOf(clips[0].id)).padStart(2, '0')} — {String(numberOf(clips[clips.length - 1].id)).padStart(2, '0')}
                  </span>
                </FadeIn>
                <div className="grid gap-5 md:grid-cols-2">
                  {clips.map((c, i) => (
                    <CategoryCard key={c.id} category={c} number={numberOf(c.id)} index={i} />
                  ))}
                </div>
              </div>
            )}

            {!categories.length && (
              <p className="py-16 text-center text-sm text-snow/50">Las categorías se anunciarán muy pronto.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
