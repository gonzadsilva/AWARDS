import { Link } from 'react-router-dom';
import { ArrowUpRight, Clapperboard, ShieldCheck, Sparkles, Users, type LucideIcon } from 'lucide-react';
import CategoryCard from '../components/CategoryCard';
import { FadeIn, SectionHeading, DemoBadge } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import Spinner from '../components/ui/Spinner';
import { useData } from '../context/DataContext';
import { KIND_INFO } from '../lib/categoryKinds';
import type { Category, CategoryKind } from '../lib/types';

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

/** Agradecimiento en bloque a los moderadores: todos los nombres juntos, sin votación ni ganador. */
function ModsThanks({ category }: { category: Category }) {
  const { nomineesByCategory } = useData();
  const mods = nomineesByCategory.get(category.id) ?? [];
  return (
    <FadeIn>
      <div className="card relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_50%_0%,rgba(81,154,94,.16),transparent_70%)]" />
        <div className="relative flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-neon/40 bg-neon/10 text-neon shadow-neon">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <p className="eyebrow mt-5">Mención especial</p>
          <h3 className="mt-2 font-display text-2xl font-black uppercase tracking-tight sm:text-4xl">
            Gracias, <span className="text-neon-gradient">{category.name.toLowerCase() === 'moderadores' ? 'mods' : category.name}</span>
          </h3>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-snow/60 sm:text-base">{category.description}</p>

          {mods.length ? (
            <ul className="mt-8 flex flex-wrap justify-center gap-3">
              {mods.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] py-1.5 pl-1.5 pr-4">
                  <Avatar name={m.name} src={m.avatar_url} size="sm" className="!h-8 !w-8 !text-[10px]" />
                  <span className="font-display text-xs font-bold uppercase tracking-tight sm:text-sm">{m.name}</span>
                  {m.is_demo && <DemoBadge className="!px-1.5 !text-[8px]" />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-8 text-sm text-snow/45">Los nombres se anunciarán muy pronto.</p>
          )}

          <Link to={`/categoria/${category.slug}`} className="btn-ghost mt-8 !px-5 !py-2.5 !text-[11px]">
            Ver la mención completa <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </FadeIn>
  );
}

export default function CategoriesSection() {
  const { categories, loading, settings } = useData();
  const numberOf = (id: string) => categories.findIndex((c) => c.id === id) + 1;
  const of = (kind: CategoryKind) => categories.filter((c) => c.kind === kind);
  const awards = categories.filter((c) => c.kind !== 'mods').length;
  const groups = (['community', 'clip', 'mention'] as const).map((kind) => ({ kind, list: of(kind) })).filter((g) => g.list.length);
  const mods = of('mods');

  return (
    <section id="categorias" className="relative py-20 sm:py-28">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="container-x">
        <SectionHeading
          eyebrow="Categorías oficiales"
          title={
            <>
              {awards || 16} premios. <span className="text-neon-gradient">Una sola noche.</span>
            </>
          }
        >
          Los datos de la comunidad se anuncian directo. <strong className="text-snow">Las ternas de contenido y las menciones especiales
          las vota la comunidad</strong>: un voto por categoría. Y un agradecimiento especial para los mods de {settings.organizer_name}.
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

            {mods.map((c) => (
              <div key={c.id} className="mt-16">
                <ModsThanks category={c} />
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
