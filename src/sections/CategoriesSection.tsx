import { Link } from 'react-router-dom';
import { Clapperboard, Presentation, Sparkles, Users, type LucideIcon } from 'lucide-react';
import CategoryCard from '../components/CategoryCard';
import { FadeIn, SectionHeading } from '../components/ui/Bits';
import Spinner from '../components/ui/Spinner';
import { useData } from '../context/DataContext';
import { KIND_INFO } from '../lib/categoryKinds';
import { useVotingFinished } from '../lib/voteState';
import type { CategoryKind } from '../lib/types';

const GROUP_ICON: Record<Exclude<CategoryKind, 'mods'>, LucideIcon> = {
  community: Users,
  clip: Clapperboard,
  mention: Sparkles,
};

function GroupHeader({ kind, first, last }: { kind: Exclude<CategoryKind, 'mods'>; first: number; last: number }) {
  const Icon = GROUP_ICON[kind];
  const info = KIND_INFO[kind];
  return (
    <FadeIn className="mb-6 flex items-end justify-between gap-4 border-b border-white/5 pb-4">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon/10 text-neon">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-display text-lg font-extrabold uppercase tracking-tight sm:text-xl">{info.group}</h3>
          <p className="text-xs text-snow/45">{info.groupText}</p>
        </div>
      </div>
      <span className="hidden shrink-0 font-display text-xs font-bold text-snow/30 sm:block">
        {String(first).padStart(2, '0')}
        {last !== first && <> — {String(last).padStart(2, '0')}</>}
      </span>
    </FadeIn>
  );
}

export default function CategoriesSection() {
  const { categories: all, loading } = useData();
  const finished = useVotingFinished();
  // Los moderadores no son una terna: tienen su propio agradecimiento más abajo en la home.
  // Los datos de la comunidad se muestran recién cuando terminan las votaciones (junto con
  // los ganadores); mientras tanto, solo las ternas que vota la comunidad.
  const categories = all.filter((c) => c.kind !== 'mods' && (finished || c.kind !== 'community'));
  const numberOf = (id: string) => categories.findIndex((c) => c.id === id) + 1;
  const of = (kind: CategoryKind) => categories.filter((c) => c.kind === kind);
  const awards = categories.length;
  const groups = (['community', 'clip', 'mention'] as const).map((kind) => ({ kind, list: of(kind) })).filter((g) => g.list.length);

  return (
    <section id="categorias" className="relative py-20 sm:py-28">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="container-x">
        <SectionHeading
          eyebrow="Categorías oficiales"
          title={
            <>
              {finished ? (
                <>
                  {awards || 16} premios. <span className="text-neon-gradient">Una sola noche.</span>
                </>
              ) : (
                <>
                  {awards || 8} ternas. <span className="text-neon-gradient">Vos decidís.</span>
                </>
              )}
            </>
          }
        >
          {finished ? (
            <>
              Los datos de la comunidad se anuncian directo. <strong className="text-snow">Las ternas de contenido y las menciones
              especiales las votó la comunidad</strong>: un voto por categoría.
            </>
          ) : (
            <>
              <strong className="text-snow">Las ternas de contenido y las menciones especiales las vota la comunidad</strong>: un voto
              por categoría. Los datos de la comunidad se revelan junto con los ganadores.
            </>
          )}
          {awards > 0 && (
            <div className="mt-6 flex justify-center">
              <Link to="/presentacion" className="btn-ghost">
                <Presentation className="h-4 w-4" /> Ver en modo presentación
              </Link>
            </div>
          )}
        </SectionHeading>

        {loading ? (
          <Spinner label="Cargando categorías…" className="py-20" />
        ) : (
          <>
            {groups.map(({ kind, list }, gi) => (
              <div key={kind} className={gi ? 'mt-16' : ''}>
                <GroupHeader kind={kind} first={numberOf(list[0].id)} last={numberOf(list[list.length - 1].id)} />
                <div
                  className={
                    kind === 'clip'
                      ? 'grid gap-5 md:grid-cols-2 xl:grid-cols-3'
                      : kind === 'mention'
                        ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                        : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                  }
                >
                  {list.map((c, i) => (
                    <CategoryCard key={c.id} category={c} number={numberOf(c.id)} index={i} />
                  ))}
                </div>
              </div>
            ))}

            {!categories.length && (
              <p className="py-16 text-center text-sm text-snow/50">Las categorías se anunciarán muy pronto.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
