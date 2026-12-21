import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Burst from './fx/Burst';
import { useVotes } from '../context/VotesContext';
import { playSound } from '../lib/sound';
import type { Category, Nominee } from '../lib/types';

type Phase = 'confirm' | 'sending' | 'ok' | 'already_voted' | 'voting_closed' | 'rate_limited' | 'invalid' | 'network_error' | 'not_configured';

const RESULT: Record<Exclude<Phase, 'confirm' | 'sending'>, { title: string; text: string; tone: 'ok' | 'warn' | 'error' }> = {
  ok: {
    title: '¡TU VOTO FUE REGISTRADO CORRECTAMENTE!',
    text: 'Gracias por participar. Tu voto es anónimo y los resultados se conocerán en la ceremonia.',
    tone: 'ok',
  },
  already_voted: {
    title: 'YA REGISTRASTE TU VOTO EN ESTA CATEGORÍA',
    text: 'Solo se permite un voto por categoría. Podés seguir votando en las demás.',
    tone: 'warn',
  },
  voting_closed: {
    title: 'LAS VOTACIONES HAN FINALIZADO',
    text: 'Esta categoría ya no recibe votos. ¡Nos vemos en la ceremonia!',
    tone: 'warn',
  },
  rate_limited: {
    title: 'DEMASIADOS INTENTOS',
    text: 'Detectamos muchos votos desde tu conexión en poco tiempo. Esperá unos minutos e intentá nuevamente.',
    tone: 'warn',
  },
  invalid: {
    title: 'NO SE PUDO REGISTRAR EL VOTO',
    text: 'La categoría o el nominado ya no están disponibles. Recargá la página e intentá de nuevo.',
    tone: 'error',
  },
  network_error: {
    title: 'ERROR DE CONEXIÓN',
    text: 'No pudimos comunicarnos con el servidor. Revisá tu conexión e intentá otra vez.',
    tone: 'error',
  },
  not_configured: {
    title: 'VOTACIÓN PENDIENTE DE CONFIGURACIÓN',
    text: 'El servidor de votación todavía no está conectado.',
    tone: 'error',
  },
};

export default function VoteDialog({
  open,
  onClose,
  nominee,
  category,
  nextCategory,
}: {
  open: boolean;
  onClose: () => void;
  nominee: Nominee | null;
  category: Category;
  nextCategory?: Category | null;
}) {
  const { castVote } = useVotes();
  const [phase, setPhase] = useState<Phase>('confirm');

  useEffect(() => {
    if (open) setPhase('confirm');
  }, [open, nominee?.id]);

  const submit = async () => {
    if (!nominee) return;
    setPhase('sending');
    const res = await castVote(category.id, nominee.id);
    setPhase(res);
    if (res === 'ok') playSound('vote');
  };

  if (!nominee) return null;
  const result = phase !== 'confirm' && phase !== 'sending' ? RESULT[phase] : null;

  return (
    <Modal open={open} onClose={onClose} size="sm" locked={phase === 'sending'} hideClose={phase === 'sending'} title={category.name}>
      <div className="relative overflow-hidden px-6 pb-7 pt-6 text-center">
        <AnimatePresence mode="wait">
          {(phase === 'confirm' || phase === 'sending') && (
            <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
              <Avatar name={nominee.name} src={nominee.avatar_url ?? nominee.thumbnail_url} size="lg" ring className="mx-auto" />
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-snow/50">Confirmá tu voto</p>
              <h3 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight text-neon">{nominee.name}</h3>
              <p className="mx-auto mt-3 max-w-xs text-sm text-snow/60">
                Vas a votar por <strong className="text-snow">{nominee.name}</strong> en esta categoría. Una vez confirmado,{' '}
                <strong className="text-snow">no se puede cambiar</strong>.
              </p>
              <div className="mt-6 grid gap-2">
                <button onClick={submit} disabled={phase === 'sending'} className="btn-neon w-full">
                  {phase === 'sending' ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-abyss/30 border-t-abyss" /> Registrando…
                    </>
                  ) : (
                    'Confirmar voto'
                  )}
                </button>
                <button onClick={onClose} disabled={phase === 'sending'} className="btn-subtle w-full">
                  Cancelar
                </button>
              </div>
              <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-snow/40">
                <ShieldCheck className="h-3.5 w-3.5 text-neon/70" /> Voto 100% anónimo. No pedimos ningún dato personal.
              </p>
            </motion.div>
          )}

          {result && (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="relative"
            >
              {phase === 'ok' && <Burst count={40} radius={180} />}
              <div
                className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${
                  result.tone === 'ok'
                    ? 'bg-neon text-abyss shadow-neon-lg'
                    : result.tone === 'warn'
                      ? 'border border-amber-400/50 bg-amber-400/10 text-amber-300'
                      : 'border border-red-500/50 bg-red-500/10 text-red-300'
                }`}
              >
                {phase === 'ok' && (
                  <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.15, type: 'spring' }}>
                    <CheckCircle2 className="h-10 w-10" />
                  </motion.span>
                )}
                {phase === 'already_voted' && <CheckCircle2 className="h-9 w-9" />}
                {phase === 'voting_closed' && <Lock className="h-9 w-9" />}
                {phase === 'rate_limited' && <Clock className="h-9 w-9" />}
                {phase === 'network_error' && <WifiOff className="h-9 w-9" />}
                {(phase === 'invalid' || phase === 'not_configured') && <AlertTriangle className="h-9 w-9" />}
              </div>
              <h3 className={`mt-6 font-display text-lg font-extrabold uppercase leading-snug ${result.tone === 'ok' ? 'text-neon text-glow' : 'text-snow'}`}>
                {result.title}
              </h3>
              <p className="mx-auto mt-3 max-w-xs text-sm text-snow/60">{result.text}</p>
              <div className="mt-6 grid gap-2">
                {phase === 'network_error' && (
                  <button onClick={submit} className="btn-neon w-full">
                    Reintentar
                  </button>
                )}
                {(phase === 'ok' || phase === 'already_voted') && nextCategory && (
                  <Link to={`/categoria/${nextCategory.slug}`} onClick={onClose} className="btn-neon w-full">
                    Siguiente categoría <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
                <button onClick={onClose} className="btn-subtle w-full">
                  {phase === 'ok' ? 'Listo' : 'Cerrar'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
}
