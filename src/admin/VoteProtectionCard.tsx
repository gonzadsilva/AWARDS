import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, CheckCircle2, FlaskConical, ShieldAlert, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { clearVotePass, getVotePass, turnstileEnabled } from '../lib/turnstile';
import { getVoterToken } from '../lib/voter';
import { PanelCard, Toggle, errMsg, useConfirm, useToast } from './ui';

type Status = { ready: boolean; required: boolean } | 'missing' | null;

/**
 * Protección anti-bots de la votación (Cloudflare Turnstile).
 * Para activarla sin riesgo: primero se prueba que todo esté bien configurado
 * (clave pública en el sitio, claves en el hosting, secreto en la base) y recién
 * ahí se puede exigir la verificación para votar.
 */
export default function VoteProtectionCard() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState<Status>(null);
  const [test, setTest] = useState<'idle' | 'running' | 'ok' | 'fail'>('idle');
  const [testError, setTestError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc('admin_vote_protection');
    if (error) setStatus('missing');
    else setStatus(data as { ready: boolean; required: boolean });
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const runTest = async () => {
    if (!supabase || !boxRef.current) return;
    setTest('running');
    setTestError(null);
    clearVotePass();
    try {
      const token = getVoterToken();
      const pass = await getVotePass(boxRef.current, token);
      const { data, error } = await supabase.rpc('admin_check_vote_pass', { p_pass: pass, p_voter_token: token });
      if (error) throw error;
      if (data !== true) throw new Error('La base no reconoce el pase: VOTE_PASS_SECRET del hosting (Netlify o Cloudflare) no coincide con el de supabase/10_antibots.sql.');
      setTest('ok');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setTest('fail');
      setTestError(
        /vote-pass 503/.test(msg)
          ? 'Faltan TURNSTILE_SECRET_KEY o VOTE_PASS_SECRET en las variables del hosting (Netlify o Cloudflare Pages): cargalas y volvé a publicar.'
          : /vote-pass 404/.test(msg)
            ? 'La función /api/vote-pass no está disponible (solo funciona en el sitio publicado en Netlify o Cloudflare Pages).'
            : /vote-pass 403/.test(msg)
              ? 'Cloudflare rechazó la verificación: revisá que TURNSTILE_SECRET_KEY corresponda a la clave del sitio.'
              : msg,
      );
    } finally {
      clearVotePass();
    }
  };

  const setRequired = async (on: boolean) => {
    if (!supabase) return;
    if (on) {
      const ok = await confirm({
        title: 'Exigir verificación anti-bots',
        confirmLabel: 'Activar',
        message:
          'Desde ahora, para votar hay que pasar la verificación de Cloudflare (casi siempre invisible). Si algo falla, podés desactivarla acá mismo y la votación vuelve a funcionar como antes.',
      });
      if (!ok) return;
    }
    const { data, error } = await supabase.rpc('admin_set_vote_protection', { p_required: on });
    if (error) return toast('error', errMsg(error));
    if (data !== 'ok') return toast('error', 'Falta ejecutar supabase/10_antibots.sql.');
    toast('ok', on ? 'Verificación anti-bots activada.' : 'Verificación anti-bots desactivada.');
    await load();
  };

  const required = typeof status === 'object' && status?.required;
  const dbReady = typeof status === 'object' && !!status?.ready;
  const steps: Array<[boolean, string]> = [
    [turnstileEnabled, 'Clave pública de Turnstile en el sitio (VITE_TURNSTILE_SITE_KEY en netlify.toml)'],
    [dbReady, 'supabase/10_antibots.sql ejecutado'],
    [test === 'ok', 'Prueba completa: servidor + Turnstile + base de datos'],
  ];

  return (
    <PanelCard
      className="mt-6"
      title={
        <span className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-neon" /> Protección anti-bots
        </span>
      }
      actions={
        <span className={`chip !text-[9px] ${required ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 bg-white/[0.03] text-snow/50'}`}>
          {required ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />} {required ? 'Activada' : 'Desactivada'}
        </span>
      }
    >
      <p className="-mt-2 text-sm text-snow/55">
        Cloudflare Turnstile comprueba que quien vota es una persona y no un programa, sin pedir datos ni mostrar acertijos en la mayoría de los
        casos. Complementa el límite por conexión: frena a quien intente votar muchas veces con scripts.
      </p>
      <ul className="mt-4 space-y-1.5 text-sm">
        {steps.map(([done, text]) => (
          <li key={text} className={`flex items-start gap-2 ${done ? 'text-snow/80' : 'text-snow/45'}`}>
            <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${done ? 'text-neon' : 'text-snow/20'}`} /> {text}
          </li>
        ))}
      </ul>
      {status === 'missing' && <p className="mt-3 text-xs text-amber-300">Falta ejecutar supabase/10_antibots.sql en Supabase.</p>}
      <div ref={boxRef} className="mt-3 empty:hidden" />
      {testError && <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{testError}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/5 pt-4">
        <button className="btn-subtle !py-2 !text-[10px]" onClick={() => void runTest()} disabled={!turnstileEnabled || !dbReady || test === 'running'}>
          <FlaskConical className="h-3.5 w-3.5" /> {test === 'running' ? 'Probando…' : 'Probar configuración'}
        </button>
        <label className="flex items-center gap-2 text-xs text-snow/60">
          <Toggle
            checked={!!required}
            disabled={!dbReady || (!required && test !== 'ok')}
            onChange={(v) => void setRequired(v)}
            label="Exigir verificación para votar"
          />
          Exigir verificación para votar
        </label>
        {!required && test !== 'ok' && dbReady && <span className="text-[11px] text-snow/35">(primero hacé la prueba)</span>}
      </div>
      <p className="mt-3 text-[11px] text-snow/35">Pasos completos en el README, sección "Protección anti-bots".</p>
    </PanelCard>
  );
}
