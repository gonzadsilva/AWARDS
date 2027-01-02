import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Emote from '../components/ui/Emote';
import { motion } from 'framer-motion';
import { Lock, Play, Sparkles } from 'lucide-react';
import { SectionHeading } from '../components/ui/Bits';
import Avatar from '../components/ui/Avatar';
import ClipThumb from '../components/ClipThumb';
import Trophy from '../components/fx/Trophy';
import WinnerReveal from '../components/WinnerReveal';
import { useData } from '../context/DataContext';
import { hasWinner } from '../lib/categoryKinds';
import { CategoryIcon } from '../lib/icons';
import type { Category, Nominee } from '../lib/types';

type Item = { category: Category; nominee: Nominee; second: Nominee | null; third: Nominee | null; key: string };

// Revelaciones que este navegador ya vio (por premio y momento de publicación:
// si un premio se vuelve a publicar con otro ganador, se muestra de nuevo).
const SEEN_KEY = 'lkq_seen_winners';
function readSeen(): Set<string> {
  try {
    localStorage.removeItem('lkq_seen_reveals'); // versión anterior
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export default function WinnersSection() {
  const { categories: allCategories, winners, nomineeById, settings } = useData();
  // Los moderadores reciben un agradecimiento, no un premio con ganador.
  const categories = useMemo(() => allCategories.filter(hasWinner), [allCategories]);

  // Ganadores publicados, en el orden de las ternas.
  const revealed = useMemo<Item[]>(
    () =>
      categories.flatMap((c) => {
        const w = winners.find((x) => x.category_id === c.id);
        const nominee = w?.nominee_id ? nomineeById.get(w.nominee_id) : undefined;
        const podium = (id: string | null | undefined) => (id ? nomineeById.get(id) ?? null : null);
        return nominee
          ? [{ category: c, nominee, second: podium(w?.second_id), third: podium(w?.third_id), key: `${c.id}:${nominee.id}:${w?.revealed_at ?? ''}` }]
          : [];
      }),
    [categories, winners, nomineeById],
  );

  const [seen, setSeen] = useState<Set<string>>(readSeen);
  const markSeen = useCallback((keys: string[]) => {
    setSeen((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.add(k));
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // Ceremonia: una revelación tras otra. "single" = repetir un solo premio.
  const [queue, setQueue] = useState<Item[]>([]);
  const [pos, setPos] = useState(0);
  const [single, setSingle] = useState<Item | null>(null);
  const current = queue.length ? queue[pos] : single;

  const startCeremony = useCallback(
    (items: Item[]) => {
      if (!items.length) return;
      setSingle(null);
      setQueue(items);
      setPos(0);
      markSeen([items[0].key]);
    },
    [markSeen],
  );
  const closeAll = () => {
    if (queue.length) markSeen(queue.map((i) => i.key)); // saltear cuenta como visto
    setQueue([]);
    setPos(0);
    setSingle(null);
  };
  const next = () => {
    if (pos + 1 < queue.length) {
      markSeen([queue[pos + 1].key]);
      setPos(pos + 1);
    } else closeAll();
  };

  // Arranca sola la primera vez que el visitante llega a la sección.
  const sectionRef = useRef<HTMLElement>(null);
  const startedFor = useRef('');
  const unseen = revealed.filter((i) => !seen.has(i.key));
  const unseenKey = unseen.map((i) => i.key).join('|');
  const unseenRef = useRef(unseen);
  unseenRef.current = unseen;
  const busy = queue.length > 0 || !!single;
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !unseenKey || busy || startedFor.current === unseenKey) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        startedFor.current = unseenKey;
        startCeremony(unseenRef.current);
      },
      // Cuando el comienzo de la sección pasa el 60 % de la pantalla.
      { rootMargin: '0px 0px -40% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [unseenKey, busy, startCeremony]);

  const total = categories.length;

  return (
    <section ref={sectionRef} id="ganadores" className="relative overflow-hidden py-20 sm:py-28">
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_50%_45%_at_50%_30%,rgba(42,120,58,.18),transparent)]" />
      </div>
      <div className="container-x">
        <Emote name="copa" className="mx-auto mb-3 h-16 w-auto sm:h-20" />
        <SectionHeading
          eyebrow="Ganadores"
          title={
            <>
              Los ganadores de los <span className="text-gold-gradient">{settings.event_name}</span>
            </>
          }
        >
          {revealed.length >= total && total > 0
            ? 'Todos los premios fueron revelados. Las ternas votadas las decidió la comunidad con sus votos.'
            : settings.live_now
              ? `🔴 La gala está en vivo: cada ganador aparece acá apenas LuKaQuu lo anuncia${revealed.length ? ` (${revealed.length} de ${total} revelados)` : ''}.`
              : revealed.length
                ? `${revealed.length} de ${total} premios ya fueron revelados. Las ternas votadas las decidió la comunidad.`
                : 'Los ganadores se revelan en vivo durante la gala. ¡Atentos!'}
        </SectionHeading>

        {revealed.length > 0 && (
          <div className="-mt-4 mb-10 flex justify-center sm:-mt-6">
            <button onClick={() => startCeremony(revealed)} className="btn-gold !px-6 !py-3 !text-[11px]">
              <Play className="h-4 w-4" /> {unseen.length ? 'Ver la ceremonia' : 'Ver la ceremonia de nuevo'}
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c, i) => {
            const item = revealed.find((r) => r.category.id === c.id);
            const isSeen = !!item && seen.has(item.key);

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px 80px 0px' }}
                transition={{ delay: (i % 3) * 0.04, duration: 0.4 }}
              >
                {!item ? (
                  <div className="card relative flex h-full min-h-[13rem] flex-col justify-between overflow-hidden p-6">
                    <div className="flex items-center gap-2 text-snow/40">
                      <CategoryIcon name={c.icon} className="h-4 w-4" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Premio {String(i + 1).padStart(2, '0')}</span>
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
                    onClick={() => {
                      markSeen([item.key]);
                      setSingle(item);
                    }}
                    className="sheen group relative flex h-full min-h-[13rem] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-neon/50 bg-gradient-to-br from-forest/40 via-graphite to-abyss p-6 text-center shadow-neon transition hover:-translate-y-1"
                  >
                    <Sparkles className="relative h-6 w-6 text-gold" />
                    <h3 className="relative mt-3 font-display text-sm font-extrabold uppercase leading-snug">{c.name}</h3>
                    <span className="relative mt-4 btn-gold !py-2.5 !text-[11px]">¡Revelar ganador!</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setSingle(item)}
                    className="group relative flex h-full min-h-[13rem] w-full items-center gap-4 overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-[#171a17] to-graphite p-6 text-left transition hover:-translate-y-1 hover:shadow-gold"
                  >
                    <Trophy variant="gold" glow={false} className="absolute -bottom-4 -right-2 h-32 w-28 opacity-15" />
                    {c.kind === 'clip' ? (
                      <ClipThumb nominee={item.nominee} className="aspect-video w-32 shrink-0 rounded-xl ring-2 ring-gold ring-offset-2 ring-offset-abyss sm:w-36" />
                    ) : (
                      <Avatar name={item.nominee.name} src={item.nominee.avatar_url} size="lg" gold />
                    )}
                    <div className="relative min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold/80">{c.name}</p>
                      <p className="mt-2 font-display text-xl font-black uppercase leading-tight text-gold-gradient [overflow-wrap:anywhere]">{item.nominee.name}</p>
                      {(item.second || item.third) && (
                        <p className="mt-2 text-xs text-snow/55">
                          {item.second && (
                            <>
                              <span className="font-bold text-neon">2°</span> {item.second.name}
                            </>
                          )}
                          {item.second && item.third && ' · '}
                          {item.third && (
                            <>
                              <span className="font-bold text-neon">3°</span> {item.third.name}
                            </>
                          )}
                        </p>
                      )}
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
        open={!!current}
        onClose={closeAll}
        category={current?.category ?? null}
        nominee={current?.nominee ?? null}
        podium={current ? { second: current.second, third: current.third } : undefined}
        eventName={settings.event_name}
        year={settings.event_year}
        ceremony={queue.length ? { index: pos, total: queue.length, onNext: next } : undefined}
      />
    </section>
  );
}
