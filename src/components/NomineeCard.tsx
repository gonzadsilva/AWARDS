import { motion } from 'framer-motion';
import { Check, Lock, Vote } from 'lucide-react';
import Avatar from './ui/Avatar';
import { DemoBadge } from './ui/Bits';
import VideoPlayer from './VideoPlayer';
import TweetEmbed from './TweetEmbed';
import type { Category, Nominee } from '../lib/types';

export type VoteUiState = 'open' | 'closed' | 'voted-this' | 'voted-other' | 'preview' | 'loading' | 'not-votable';

function VoteButton({ state, onVote }: { state: VoteUiState; onVote: () => void }) {
  // Categorías de comunidad/estadísticas: no se votan, no se muestra botón.
  if (state === 'not-votable') return null;
  if (state === 'voted-this')
    return (
      <div className="btn w-full cursor-default border border-neon bg-neon/15 text-neon shadow-neon">
        <Check className="h-4 w-4" /> Tu voto
      </div>
    );
  if (state === 'voted-other')
    return (
      <button disabled className="btn-subtle w-full !text-[10px]">
        Ya votaste en esta categoría
      </button>
    );
  if (state === 'closed')
    return (
      <button disabled className="btn-subtle w-full">
        <Lock className="h-3.5 w-3.5" /> Votación cerrada
      </button>
    );
  if (state === 'preview')
    return (
      <button disabled className="btn-subtle w-full !text-[10px]" title="Configurá Supabase para habilitar la votación">
        Votación pendiente de configuración
      </button>
    );
  return (
    <button onClick={onVote} disabled={state === 'loading'} className="btn-neon w-full !text-[11px]">
      <Vote className="h-4 w-4" /> Votar por este nominado
    </button>
  );
}

export default function NomineeCard({
  nominee,
  category,
  voteState,
  onVote,
  index = 0,
  showDetails = true,
}: {
  nominee: Nominee;
  category: Category;
  voteState: VoteUiState;
  onVote: () => void;
  index?: number;
  /** Descripción, estadística, tweet y clip (fuera de las ternas de clips): solo cuando ya se anunció el ganador de la terna. */
  showDetails?: boolean;
}) {
  const highlighted = voteState === 'voted-this';
  const dimmed = voteState === 'voted-other';
  const isClip = category.kind === 'clip';
  const description = showDetails ? nominee.description : '';
  const stat = showDetails ? nominee.stat_value : null;
  const tweet = showDetails && nominee.tweet_url ? nominee.tweet_url : null;
  // En las ternas que no son de clips, el clip del nominado se muestra recién al anunciar al ganador.
  const clip = showDetails && nominee.video_url ? nominee.video_url : null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.06, 0.4), duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`card group flex flex-col overflow-hidden transition-[border-color,box-shadow,opacity] duration-300 ${
        highlighted ? 'border-neon/70 shadow-neon-lg' : 'hover:border-neon/30'
      } ${dimmed ? 'opacity-70' : ''}`}
    >
      {isClip ? (
        <>
          <div className="p-3 pb-0">
            <VideoPlayer
              type={nominee.video_type}
              url={nominee.video_url}
              thumbnail={nominee.thumbnail_url}
              title={nominee.name}
              isDemo={nominee.is_demo}
            />
          </div>
          <div className="flex flex-1 flex-col gap-3 p-5">
            {/* En las ternas de clips no va la foto/logo del nominado: el clip ya está arriba. */}
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-display text-base font-bold uppercase tracking-tight">{nominee.name}</h3>
                  {nominee.is_demo && <DemoBadge />}
                </div>
                {description && <p className="mt-1 text-sm leading-relaxed text-snow/55">{description}</p>}
              </div>
            </div>
            {tweet && <TweetEmbed url={tweet} />}
            <div className="mt-auto pt-1">
              <VoteButton state={voteState} onVote={onVote} />
            </div>
          </div>
        </>
      ) : (
        <div className="relative flex flex-1 flex-col items-center p-6 text-center">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-neon/10 to-transparent opacity-0 transition group-hover:opacity-100" />
          {nominee.is_demo && <DemoBadge className="absolute right-3 top-3" />}
          <Avatar name={nominee.name} src={nominee.avatar_url} size="lg" ring={highlighted} className="mt-2 transition duration-300 group-hover:scale-105" />
          <h3 className="mt-5 max-w-full font-display text-lg font-bold uppercase tracking-tight [overflow-wrap:anywhere]">{nominee.name}</h3>
          {stat && (
            <div className="mt-3 inline-flex flex-col items-center rounded-xl border border-neon/20 bg-neon/5 px-4 py-2">
              <span className="font-display text-lg font-extrabold text-neon">{stat}</span>
              {category.stat_label && (
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-snow/45">{category.stat_label}</span>
              )}
            </div>
          )}
          {description && <p className="mt-3 text-sm leading-relaxed text-snow/55">{description}</p>}
          {tweet && <TweetEmbed url={tweet} className="mt-4 text-left" />}
          {clip && (
            <div className="mt-4 w-full">
              <VideoPlayer type={nominee.video_type} url={clip} thumbnail={nominee.thumbnail_url} title={nominee.name} />
            </div>
          )}
          {voteState !== 'not-votable' && (
            <div className="mt-auto w-full pt-5">
              <VoteButton state={voteState} onVote={onVote} />
            </div>
          )}
        </div>
      )}
    </motion.article>
  );
}
