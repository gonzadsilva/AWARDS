import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, Lock, Play, Users, Vote } from 'lucide-react';
import { CategoryIcon } from '../lib/icons';
import { autoThumbnail } from '../lib/video';
import { useCategoryVoting } from '../lib/voteState';
import { useData } from '../context/DataContext';
import Avatar from './ui/Avatar';
import type { Category } from '../lib/types';

function StatusChip({ category }: { category: Category }) {
  const { previewMode } = useData();
  const { isOpen, myVote } = useCategoryVoting(category);
  if (myVote)
    return (
      <span className="chip border-neon/50 bg-neon/10 text-neon">
        <Check className="h-3 w-3" /> Votaste
      </span>
    );
  if (previewMode || !isOpen)
    return (
      <span className="chip border-white/10 bg-white/5 text-snow/50">
        <Lock className="h-3 w-3" /> {previewMode ? 'Pendiente' : 'Cerrada'}
      </span>
    );
  return (
    <span className="chip border-neon/30 bg-neon/5 text-neon/90">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" /> Abierta
    </span>
  );
}

export default function CategoryCard({ category, number, index }: { category: Category; number: number; index: number }) {
  const { nomineesByCategory } = useData();
  const nominees = nomineesByCategory.get(category.id) ?? [];
  const num = String(number).padStart(2, '0');
  const url = `/categoria/${category.slug}`;

  if (category.kind === 'clip') {
    const thumbs = nominees
      .map((n) => autoThumbnail(n.video_type, n.video_url, n.thumbnail_url))
      .filter(Boolean)
      .slice(0, 4) as string[];
    return (
      <motion.article
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ delay: (index % 2) * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="card card-hover group overflow-hidden"
      >
        <Link to={url} className="relative block aspect-[16/8] overflow-hidden" aria-label={`Ver clips de ${category.name}`}>
          {thumbs.length ? (
            <div className={`grid h-full w-full ${thumbs.length > 1 ? 'grid-cols-2' : ''} gap-px`}>
              {thumbs.map((t, i) => (
                <img key={i} src={t} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              ))}
            </div>
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-forest via-[#0b1a10] to-abyss">
              <div className="absolute inset-0 bg-grid opacity-50" />
              <CategoryIcon name={category.icon} className="absolute -bottom-6 -right-4 h-40 w-40 text-neon/[0.07]" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-graphite via-graphite/30 to-transparent" />
          <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-neon/50 bg-black/50 text-neon backdrop-blur transition duration-300 group-hover:scale-110 group-hover:bg-neon group-hover:text-abyss">
            <Play className="ml-0.5 h-6 w-6 fill-current" />
          </span>
          <span className="absolute left-4 top-4 font-display text-4xl font-black text-white/90 [text-shadow:0_2px_20px_rgba(0,0,0,.8)]">{num}</span>
          <span className="absolute right-4 top-4">
            <StatusChip category={category} />
          </span>
        </Link>
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-neon">
            <CategoryIcon name={category.icon} className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Clip · {nominees.length} nominados</span>
          </div>
          <h3 className="mt-2 font-display text-xl font-extrabold uppercase leading-tight tracking-tight">{category.name}</h3>
          <p className="mt-2 line-clamp-2 text-sm text-snow/55">{category.description}</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Link to={url} className="btn-ghost !px-3 !text-[11px]">
              Ver clips
            </Link>
            <Link to={`${url}#votar`} className="btn-neon !px-3 !text-[11px]">
              <Vote className="h-4 w-4" /> Votar
            </Link>
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: (index % 4) * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="card card-hover group flex flex-col overflow-hidden p-5 sm:p-6"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-neon/10 opacity-0 blur-2xl transition duration-500 group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-neon/30 bg-gradient-to-b from-neon/15 to-neon/5 text-neon transition duration-300 group-hover:scale-110 group-hover:shadow-neon">
          <CategoryIcon name={category.icon} className="h-5 w-5" />
        </span>
        <span className="font-display text-3xl font-black text-transparent [-webkit-text-stroke:1px_rgba(57,255,20,.45)]">{num}</span>
      </div>
      <h3 className="mt-5 font-display text-[15px] font-extrabold uppercase leading-snug tracking-tight sm:text-base">{category.name}</h3>
      <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-snow/55">{category.description}</p>

      <div className="mt-auto flex items-center justify-between gap-2 pt-5">
        <div className="flex items-center">
          <div className="flex -space-x-1.5">
            {nominees.slice(0, 4).map((n) => (
              <Avatar key={n.id} name={n.name} src={n.avatar_url} size="sm" className="!h-7 !w-7 !text-[9px] ring-2 !ring-graphite" />
            ))}
          </div>
          <span className="ml-2 flex items-center gap-1 text-xs text-snow/50">
            <Users className="h-3.5 w-3.5" /> {nominees.length}
          </span>
        </div>
        <StatusChip category={category} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/5 pt-5">
        <Link to={url} className="btn-subtle !px-2 !py-2.5 !text-[10px]">
          Nominados <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <Link to={`${url}#votar`} className="btn-neon !px-2 !py-2.5 !text-[10px]">
          Votar
        </Link>
      </div>
    </motion.article>
  );
}
