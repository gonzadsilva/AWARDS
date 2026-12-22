import { ShieldCheck } from 'lucide-react';
import { FadeIn, DemoBadge } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import { useData } from '../context/DataContext';
import type { Category } from '../lib/types';

/**
 * Mención especial a los moderadores: un agradecimiento en bloque en la home.
 * No es una terna: no se vota, no tiene ganador ni página propia.
 */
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
        </div>
      </div>
    </FadeIn>
  );
}

export default function ModsSection() {
  const { categories, loading } = useData();
  const mods = categories.filter((c) => c.kind === 'mods');
  if (loading || !mods.length) return null;
  return (
    <section id="moderadores" className="relative pb-20 sm:pb-28">
      <div className="container-x space-y-8">
        {mods.map((c) => (
          <ModsThanks key={c.id} category={c} />
        ))}
      </div>
    </section>
  );
}
