import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Play } from 'lucide-react';
import { SectionHeading } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import { DemoBadge } from '../components/ui/Bits';
import { useData } from '../context/DataContext';
import { CategoryIcon } from '../lib/icons';
import { autoThumbnail } from '../lib/video';
import { playSound } from '../lib/sound';
import { isVotableCategory } from '../lib/categoryKinds';

export default function NomineesSection() {
  const { categories: allCategories, nomineesByCategory } = useData();
  // Los moderadores se muestran en su propio bloque de agradecimiento.
  const categories = allCategories.filter((c) => c.kind !== 'mods');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!selected && categories.length) setSelected(categories[0].id);
  }, [categories, selected]);

  const cat = categories.find((c) => c.id === selected);
  const list = cat ? nomineesByCategory.get(cat.id) ?? [] : [];

  return (
    <section id="nominados" className="relative overflow-hidden py-20 sm:py-28">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent via-forest/15 to-transparent" />
      <div className="container-x">
        <SectionHeading eyebrow="Los nominados" title={<>Conocé a los <span className="text-neon-gradient">protagonistas</span></>}>
          Recorré cada categoría y descubrí quiénes compiten por el trofeo.
        </SectionHeading>

        {/* selector de categoría */}
        <div className="relative -mx-4 sm:mx-0">
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 sm:flex-wrap sm:justify-center sm:px-0" role="tablist" aria-label="Categorías">
            {categories.map((c, i) => {
              const active = c.id === selected;
              return (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelected(c.id);
                    playSound('click');
                  }}
                  className={`relative flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    active ? 'border-neon text-abyss' : 'border-white/10 text-snow/65 hover:border-neon/40 hover:text-snow'
                  }`}
                >
                  {active && <motion.span layoutId="nom-tab" className="absolute inset-0 rounded-full bg-neon shadow-neon" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                  <span className="relative font-display text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</span>
                  <CategoryIcon name={c.icon} className="relative h-3.5 w-3.5" />
                  <span className="relative whitespace-nowrap">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 min-h-[18rem]">
          <AnimatePresence mode="wait">
            {cat && (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="font-display text-xl font-extrabold uppercase tracking-tight sm:text-2xl">{cat.name}</h3>
                    <p className="mt-1 max-w-2xl text-sm text-snow/55">{cat.description}</p>
                  </div>
                  <Link to={`/categoria/${cat.slug}`} className="btn-neon shrink-0 !py-2.5">
                    {isVotableCategory(cat) ? 'Ver y votar' : 'Ver categoría'} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                {list.length === 0 ? (
                  <p className="card p-10 text-center text-sm text-snow/50">Los nominados de esta categoría se anunciarán pronto.</p>
                ) : cat.kind === 'clip' ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {list.map((n, i) => {
                      const thumb = autoThumbnail(n.video_type, n.video_url, n.thumbnail_url);
                      return (
                        <motion.div key={n.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                          <Link to={`/categoria/${cat.slug}`} className="card card-hover group block overflow-hidden">
                            <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-forest to-abyss">
                              {thumb ? (
                                <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                              ) : (
                                <div className="absolute inset-0 bg-grid opacity-40" />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                              <span className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full bg-neon text-abyss">
                                <Play className="ml-0.5 h-4 w-4 fill-current" />
                              </span>
                              {n.is_demo && <DemoBadge className="absolute right-3 top-3" />}
                            </div>
                            <div className="p-4">
                              <p className="truncate font-display text-sm font-bold uppercase">{n.name}</p>
                            </div>
                          </Link>
                        </motion.div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {list.map((n, i) => (
                      <motion.div key={n.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                        <Link
                          to={`/categoria/${cat.slug}`}
                          className="card card-hover group flex h-full flex-col items-center p-5 text-center"
                        >
                          {n.is_demo && <DemoBadge className="absolute right-2 top-2 !px-1.5 !text-[8px]" />}
                          <Avatar name={n.name} src={n.avatar_url} size="md" className="transition group-hover:scale-105" />
                          <p className="mt-3 line-clamp-2 font-display text-xs font-bold uppercase sm:text-sm">{n.name}</p>
                          {n.stat_value && <p className="mt-1 text-xs font-semibold text-neon">{n.stat_value}</p>}
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
