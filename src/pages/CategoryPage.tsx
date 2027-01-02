import { useMemo, useState } from 'react';
import Emote, { KIND_EMOTE } from '../components/ui/Emote';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Crown, Heart, Lock, ShieldCheck, Trophy as TrophyIcon } from 'lucide-react';
import { useData } from '../context/DataContext';
import { CategoryIcon } from '../lib/icons';
import { hasWinner, isVotableCategory, useCategoryVoting } from '../lib/voteState';
import { KIND_INFO } from '../lib/categoryKinds';
import { useVotes } from '../context/VotesContext';
import NomineeCard from '../components/NomineeCard';
import VoteDialog from '../components/VoteDialog';
import WinnerReveal from '../components/WinnerReveal';
import Spinner from '../components/ui/Spinner';
import NotFound from './NotFound';
import type { Nominee } from '../lib/types';
import { showNomineeDetails } from '../lib/nominees';

export default function CategoryPage() {
  const { slug } = useParams();
  const { categories: all, nomineesByCategory, loading, settings, previewMode, winners, nomineeById } = useData();
  // Los moderadores no son una terna: solo tienen su agradecimiento en la home.
  const categories = useMemo(() => all.filter((c) => c.kind !== 'mods'), [all]);
  const isModsSlug = all.some((c) => c.slug === slug && c.kind === 'mods');
  const { myVotes } = useVotes();
  const index = categories.findIndex((c) => c.slug === slug);
  const category = categories[index];
  const { votable, isOpen, myVote, stateFor } = useCategoryVoting(category);
  const [selected, setSelected] = useState<Nominee | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);

  // Las ternas votables (clips y menciones) se recorren una por página, solo entre ellas;
  // las de datos de la comunidad, entre ellas.
  const flow = useMemo(
    () => (category ? categories.filter((c) => isVotableCategory(c) === isVotableCategory(category)) : []),
    [categories, category],
  );
  const flowIndex = category ? flow.findIndex((c) => c.id === category.id) : -1;
  const prev = flowIndex > 0 ? flow[flowIndex - 1] : null;
  const next = flowIndex >= 0 && flowIndex < flow.length - 1 ? flow[flowIndex + 1] : null;
  // Siguiente categoría en la que todavía no votó (para "seguir votando").
  const nextPending = useMemo(() => {
    if (index < 0) return null;
    const ordered = [...categories.slice(index + 1), ...categories.slice(0, index)];
    return ordered.find((c) => isVotableCategory(c) && !myVotes.has(c.id) && c.voting_open) ?? null;
  }, [categories, index, myVotes]);

  if (loading) return <Spinner label="Cargando categoría…" className="min-h-[80dvh] justify-center pt-24" />;
  if (isModsSlug) return <Navigate to="/#moderadores" replace />;
  if (!category) return <NotFound />;

  const nominees = nomineesByCategory.get(category.id) ?? [];
  const winner = winners.find((w) => w.category_id === category.id);
  const winnerNominee = winner?.nominee_id ? nomineeById.get(winner.nominee_id) : undefined;
  const num = String(index + 1).padStart(2, '0');
  const showDetails = showNomineeDetails(category, winners);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={category.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Cabecera */}
        <section className="relative isolate overflow-hidden pb-12 pt-28 sm:pb-16 sm:pt-32">
          <div className="absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_70%_at_50%_0%,rgba(81,154,94,.16),transparent_65%)]" />
            <div className="absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
            <CategoryIcon name={category.icon} className="absolute -right-10 top-10 h-72 w-72 text-neon/[0.04] sm:h-96 sm:w-96" />
          </div>
          <div className="container-x">
            <Link to="/#categorias" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-snow/50 transition hover:text-neon">
              <ArrowLeft className="h-4 w-4" /> Todas las categorías
            </Link>
            <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-3xl">
                <div className="flex items-center gap-3">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl border border-neon/40 bg-neon/10 text-neon shadow-neon">
                    <CategoryIcon name={category.icon} className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="eyebrow">Categoría {num}</p>
                    <p className="text-xs text-snow/45">
                      {KIND_INFO[category.kind].group} · {nominees.length} {category.kind === 'mods' ? 'moderadores' : category.kind === 'clip' ? 'clips' : 'nominados'}
                    </p>
                  </div>
                </div>
                <h1 className="mt-6 font-display text-3xl font-black uppercase leading-[1] tracking-tight sm:text-5xl lg:text-6xl">
                  {category.name}
                </h1>
                <p className="mt-4 max-w-2xl text-base text-snow/60 sm:text-lg">{category.description}</p>
              </div>
              {KIND_EMOTE[category.kind] && <Emote name={KIND_EMOTE[category.kind]} eager className="hidden h-32 w-auto shrink-0 sm:block lg:h-40" />}
            </div>

            {/* Estado de votación */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {category.kind === 'mods' ? (
                <span className="chip border-neon/30 bg-neon/5 text-snow/80">
                  <Heart className="h-3 w-3 text-neon" /> Mención especial · sin votación ni ganador: un reconocimiento para todo el equipo
                </span>
              ) : !votable ? (
                <span className="chip border-white/15 bg-white/5 text-snow/70">
                  <Crown className="h-3 w-3 text-neon" /> Sin votación · se anuncia directo con el dato
                </span>
              ) : previewMode ? (
                <span className="chip border-amber-400/40 bg-amber-400/10 text-amber-300">Votación pendiente de configuración</span>
              ) : myVote ? (
                <span className="chip border-neon/50 bg-neon/10 text-neon">
                  <Check className="h-3 w-3" /> Ya registraste tu voto en esta categoría
                </span>
              ) : isOpen ? (
                <span className="chip border-neon/40 bg-neon/5 text-neon">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" /> Votación abierta · 1 voto por persona
                </span>
              ) : (
                <span className="chip border-white/15 bg-white/5 text-snow/60">
                  <Lock className="h-3 w-3" /> Las votaciones han finalizado
                </span>
              )}
              {votable && (
                <span className="flex items-center gap-1.5 text-[11px] text-snow/40">
                  <ShieldCheck className="h-3.5 w-3.5 text-neon/70" /> Anónimo · resultados privados
                </span>
              )}
            </div>

            {winnerNominee && hasWinner(category) && (
              <button
                onClick={() => setRevealOpen(true)}
                className="mt-6 flex w-full items-center gap-4 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/15 to-transparent p-4 text-left shadow-gold transition hover:-translate-y-0.5 sm:w-auto sm:pr-8"
              >
                <TrophyIcon className="h-8 w-8 shrink-0 text-gold" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Ganador revelado</p>
                  <p className="font-display text-sm font-bold uppercase">Ver la revelación del ganador</p>
                </div>
              </button>
            )}
          </div>
        </section>

        {/* Nominados */}
        <section id="votar" className="container-x scroll-mt-24 pb-16">
          {nominees.length === 0 ? (
            <div className="card p-12 text-center text-snow/50">Los nominados de esta categoría se anunciarán pronto.</div>
          ) : (
            <div
              className={`grid gap-5 ${
                category.kind === 'clip'
                  ? 'md:grid-cols-2'
                  : category.kind === 'mods'
                    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {nominees.map((n, i) => (
                <NomineeCard
                  key={n.id}
                  index={i}
                  nominee={n}
                  category={category}
                  voteState={stateFor(n.id)}
                  showDetails={showDetails}
                  onVote={() => {
                    setSelected(n);
                    setDialogOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </section>

        {/* Navegación entre categorías */}
        <nav className="container-x pb-10" aria-label="Otras categorías">
          <div className="border-t border-white/5 pt-8">
            {flow.length > 1 && flowIndex >= 0 && (
              <p className="mb-4 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-snow/40">
                {votable ? 'Terna' : 'Categoría'} {flowIndex + 1} de {flow.length}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link to={`/categoria/${prev.slug}`} className="card card-hover group flex min-w-0 items-center gap-4 p-5">
                <ChevronLeft className="h-5 w-5 text-neon transition group-hover:-translate-x-1" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-snow/40">Anterior</p>
                  <p className="truncate font-display text-sm font-bold uppercase">{prev.name}</p>
                </div>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link to={`/categoria/${next.slug}`} className="card card-hover group flex min-w-0 items-center justify-end gap-4 p-5 text-right">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-snow/40">Siguiente</p>
                  <p className="truncate font-display text-sm font-bold uppercase">{next.name}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-neon transition group-hover:translate-x-1" />
              </Link>
            )}
          </div>
          {!next && (
            <div className="mt-6 text-center">
              <Link to="/#categorias" className="btn-ghost">
                Volver a las categorías <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </nav>

        <VoteDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          nominee={selected}
          category={category}
          nextCategory={nextPending}
        />
        <WinnerReveal
          open={revealOpen}
          onClose={() => setRevealOpen(false)}
          category={category}
          nominee={winnerNominee ?? null}
          eventName={settings.event_name}
          year={settings.event_year}
        />
      </motion.div>
    </AnimatePresence>
  );
}
