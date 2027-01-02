import { useEffect, useRef, useState } from 'react';
import Emote from './ui/Emote';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Bot, CheckCircle2, Clock, Lock, Share2, ShieldCheck, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import ClipThumb from './ClipThumb';
import Burst from './fx/Burst';
import { useVotes } from '../context/VotesContext';
import { useData } from '../context/DataContext';
import ShareCardDialog from './ShareCardDialog';
import { votedCard } from '../lib/shareCard';
import { getVotePass, turnstileEnabled } from '../lib/turnstile';
import { getVoterToken } from '../lib/voter';
import { playSound } from '../lib/sound';
import type { Category, Nominee } from '../lib/types';

type Phase = 'confirm' | 'sending' | 'ok' | 'already_voted' | 'voting_closed' | 'rate_limited' | 'invalid' | 'network_error' | 'not_configured' | 'captcha';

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
  captcha: {
    title: 'NO PUDIMOS VERIFICAR TU VOTO',
    text: 'Es un control anti-bots, sin datos personales. Intentá de nuevo; si aparece un recuadro de verificación, completalo.',
    tone: 'warn',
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
  const { castVote, myVotes, lastError } = useVotes();
  const { settings } = useData();
  const [phase, setPhase] = useState<Phase>('confirm');
  const [shareOpen, setShareOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (open) setPhase('confirm');
  }, [open, nominee?.id]);

  // Anti-bots: la verificación arranca apenas se abre la confirmación (casi siempre
  // invisible), así al tocar "Confirmar voto" ya está lista.
  const challengeRef = useRef<HTMLDivElement>(null);
  const passRef = useRef<Promise<string | null> | null>(null);
  const confirming = open && phase === 'confirm';
  useEffect(() => {
    if (!turnstileEnabled || !confirming || !challengeRef.current) return;
    passRef.current = getVotePass(challengeRef.current, getVoterToken()).catch((e) => {
      console.warn(e);
      return null;
    });
  }, [confirming, attempt]);

  const submit = async () => {
    if (!nominee) return;
    setPhase('sending');
    // Si la verificación falla, se intenta igual: el servidor decide (solo exige el
    // pase cuando la protección está activada desde el panel).
    const pass = turnstileEnabled && passRef.current ? await passRef.current : null;
    const res = await castVote(category.id, nominee.id, pass);
    setPhase(res);
    if (res === 'ok') playSound('vote');
  };
  const retry = () => {
    passRef.current = null;
    setAttempt((a) => a + 1);
    setPhase('confirm');
  };

  if (!nominee) return null;
  const result = phase !== 'confirm' && phase !== 'sending' ? RESULT[phase] : null;

  return (
    <Modal open={open} onClose={onClose} size="sm" locked={phase === 'sending'} hideClose={phase === 'sending'} title={category.name}>
      <div className="relative overflow-hidden px-6 pb-7 pt-6 text-center">
        <AnimatePresence mode="wait">
          {(phase === 'confirm' || phase === 'sending') && (
            <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
              {category.kind === 'clip' ? (
                <ClipThumb nominee={nominee} className="mx-auto aspect-video w-48 rounded-2xl ring-2 ring-neon/70 ring-offset-4 ring-offset-abyss" />
              ) : (
                <Avatar name={nominee.name} src={nominee.avatar_url ?? nominee.thumbnail_url} size="lg" ring className="mx-auto" />
              )}
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-snow/50">Confirmá tu voto</p>
              <h3 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight text-neon [overflow-wrap:anywhere]">{nominee.name}</h3>
              <p className="mx-auto mt-3 max-w-xs text-sm text-snow/60">
                Vas a votar por <strong className="text-snow [overflow-wrap:anywhere]">{nominee.name}</strong> en esta categoría. Una vez confirmado,{' '}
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
              {turnstileEnabled && <div ref={challengeRef} className="mt-4 flex justify-center empty:hidden" />}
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
              {phase === 'ok' ? (
                <motion.div className="mx-auto w-fit" initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.1, type: 'spring', stiffness: 220, damping: 14 }}>
                  <Emote name="corazon" eager className="h-28 w-28" />
                </motion.div>
              ) : (
              <div
                className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${
                  result.tone === 'ok'
                    ? 'bg-neon text-abyss shadow-neon-lg'
                    : result.tone === 'warn'
                      ? 'border border-amber-400/50 bg-amber-400/10 text-amber-300'
                      : 'border border-red-500/50 bg-red-500/10 text-red-300'
                }`}
              >
                {phase === 'already_voted' && <CheckCircle2 className="h-9 w-9" />}
                {phase === 'voting_closed' && <Lock className="h-9 w-9" />}
                {phase === 'rate_limited' && <Clock className="h-9 w-9" />}
                {phase === 'captcha' && <Bot className="h-9 w-9" />}
                {phase === 'network_error' && <WifiOff className="h-9 w-9" />}
                {(phase === 'invalid' || phase === 'not_configured') && <AlertTriangle className="h-9 w-9" />}
              </div>
              )}
              <h3 className={`mt-6 font-display text-lg font-extrabold uppercase leading-snug ${result.tone === 'ok' ? 'text-neon text-glow' : 'text-snow'}`}>
                {result.title}
              </h3>
              <p className="mx-auto mt-3 max-w-xs text-sm text-snow/60">{result.text}</p>
              {phase === 'network_error' && lastError && (
                <p className="mx-auto mt-3 max-w-xs select-text break-words rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-[10px] leading-relaxed text-snow/50">
                  Detalle: {lastError}
                </p>
              )}
              <div className="mt-6 grid gap-2">
                {phase === 'network_error' && (
                  <button onClick={submit} className="btn-neon w-full">
                    Reintentar
                  </button>
                )}
                {phase === 'captcha' && (
                  <button onClick={retry} className="btn-neon w-full">
                    Intentar de nuevo
                  </button>
                )}
                {phase === 'ok' && (
                  <button onClick={() => setShareOpen(true)} className="btn-subtle w-full">
                    <Share2 className="h-4 w-4 text-neon" /> Compartir que voté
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
      <ShareCardDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        make={() => votedCard({ eventName: settings.event_name, year: settings.event_year, count: Math.max(1, myVotes.size) })}
        filename="ya-vote-lukaquu-awards.png"
        text={`¡Ya voté en los ${settings.event_name}! 🏆 Votá vos también:`}
      />
    </Modal>
  );
}
