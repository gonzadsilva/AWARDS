import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Sparkles } from 'lucide-react';
import { SectionHeading } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import Trophy from '../components/fx/Trophy';
import WinnerReveal from '../components/WinnerReveal';
import { useData } from '../context/DataContext';
import { hasWinner } from '../lib/categoryKinds';
import { CategoryIcon } from '../lib/icons';
import type { Category, Nominee } from '../lib/types';

const SEEN_KEY = 'lkq_seen_reveals';
function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export default function WinnersSection() {
  const { categories: allCategories, winners, nomineeById, settings } = useData();
  // Los moderadores reciben un agradecimiento, no un premio con ganador.
  const categories = allCategories.filter(hasWinner);
  const [seen, setSeen] = useState<Set<string>>(readSeen);
  const [reveal, setReveal] = useState<{ category: Category; nominee: Nominee } | null>(null);
  const revealedCount = winners.filter((w) => w.nominee_id && nomineeById.has(w.nominee_id) && categories.some((c) => c.id === w.category_id)).length;

  const open = (category: Category, nominee: Nominee) => {
    setReveal({ category, nominee });
    const next = new Set(seen).add(category.id);
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  };

  return (
    <section id="ganadores" className="relative overflow-hidden py-20 sm:py-28">
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_50%_45%_at_50%_30%,rgba(42,120,58,.18),transparent)]" />
      </div>
      <div className="container-x">
        <SectionHeading
          eyebrow="Ganadores"
          title={
            <>
              Los ganadores de los <span className="text-gold-gradient">{settings.event_name}</span>
            </>
          }
        >
          {revealedCount
            ? `${revealedCount} de ${categories.length} premios ya fueron revelados. Tocá cada sobre para descubrir al ganador.`
            : 'Los ganadores se revelarán durante la ceremonia. ¡Atentos!'}
        </SectionHeading>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c, i) => {
            const w = winners.find((x) => x.category_id === c.id);
            const nominee = w?.nominee_id ? nomineeById.get(w.nominee_id) : undefined;
            const isSeen = seen.has(c.id);

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px 80px 0px' }}
                transition={{ delay: (i % 3) * 0.04, duration: 0.4 }}
              >
                {!nominee ? (
                  <div className="card relative flex h-full min-h-[13rem] flex-col justify-between overflow-hidden p-6">
                    <div className="flex items-center gap-2 text-snow/40">
                      <CategoryIcon name={c.icon} className="h-4 w-4" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Categoría {String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h3 className="mt-3 font-display text-base font-extrabold uppercase leading-snug">{c.name}</h3>
                    <div className="mt-6 flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5">
                        <Lock className="h-4 w-4 text-snow/40" />
                      </span>
                      <span className="font-display text-xs font-bold uppercase tracking-[0.18em] text-snow/50">Ganador por anunciar</span>
                    </div>
                  </div>
                ) : !isSeen ? (
                  <button
                    onClick={() => open(c, nominee)}
                    className="sheen group relative flex h-full min-h-[13rem] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-neon/50 bg-gradient-to-br from-forest/40 via-graphite to-abyss p-6 text-center shadow-neon transition hover:-translate-y-1"
                  >
                    <Sparkles className="relative h-6 w-6 text-gold" />
                    <h3 className="relative mt-3 font-display text-sm font-extrabold uppercase leading-snug">{c.name}</h3>
                    <span className="relative mt-4 btn-gold !py-2.5 !text-[11px]">¡Revelar ganador!</span>
                  </button>
                ) : (
                  <button
                    onClick={() => open(c, nominee)}
                    className="group relative flex h-full min-h-[13rem] w-full items-center gap-4 overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-[#171a17] to-graphite p-6 text-left transition hover:-translate-y-1 hover:shadow-gold"
                  >
                    <Trophy variant="gold" glow={false} className="absolute -bottom-4 -right-2 h-32 w-28 opacity-15" />
                    <Avatar name={nominee.name} src={nominee.avatar_url} size="lg" gold />
                    <div className="relative min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold/80">{c.name}</p>
                      <p className="mt-2 font-display text-xl font-black uppercase leading-tight text-gold-gradient">{nominee.name}</p>
                      <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-snow/40 group-hover:text-gold">Ver revelación →</p>
                    </div>
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      <WinnerReveal
        open={!!reveal}
        onClose={() => setReveal(null)}
        category={reveal?.category ?? null}
        nominee={reveal?.nominee ?? null}
        eventName={settings.event_name}
        year={settings.event_year}
      />
    </section>
  );
}
