import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { getVoterToken } from '../lib/voter';
import { clearVotePass } from '../lib/turnstile';
import type { VoteStatus } from '../lib/types';

type CastResult = VoteStatus | 'not_configured' | 'network_error';

interface VotesState {
  /** category_id -> nominee_id votado por ESTE visitante (solo su propio voto). */
  myVotes: Map<string, string>;
  ready: boolean;
  /** `pass`: pase anti-bots (Turnstile), si está activado. */
  castVote: (categoryId: string, nomineeId: string, pass?: string | null) => Promise<CastResult>;
  /** Detalle técnico del último error al votar (código y mensaje del servidor; sin datos personales). */
  lastError: string | null;
}

const VotesContext = createContext<VotesState | null>(null);
const CACHE_KEY = 'lkq_my_votes';

function readCache(): Map<string, string> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return new Map(Object.entries(JSON.parse(raw) as Record<string, string>));
  } catch {
    /* ignore */
  }
  return new Map();
}

function writeCache(m: Map<string, string>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(m)));
  } catch {
    /* ignore */
  }
}

export function VotesProvider({ children }: { children: ReactNode }) {
  const [myVotes, setMyVotes] = useState<Map<string, string>>(() => readCache());
  const [ready, setReady] = useState(!supabase);
  const inFlight = useRef(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const describe = (e: unknown) => {
    const x = (e ?? {}) as { code?: string; message?: string; details?: string; hint?: string };
    const s = [x.code, x.message, x.details, x.hint].filter(Boolean).join(' · ') || String(e);
    return s.slice(0, 240);
  };

  // La fuente de verdad es el servidor: sincronizamos al cargar.
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc('get_my_votes', { p_voter_token: getVoterToken() });
      if (cancelled) return;
      if (!error && Array.isArray(data)) {
        const m = new Map<string, string>();
        for (const r of data as Array<{ category_id: string; nominee_id: string }>) m.set(r.category_id, r.nominee_id);
        setMyVotes(m);
        writeCache(m);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const castVote = useCallback(async (categoryId: string, nomineeId: string, pass?: string | null): Promise<CastResult> => {
    if (!supabase) return 'not_configured';
    if (inFlight.current) return 'rate_limited';
    inFlight.current = true;
    setLastError(null);
    try {
      const { data, error } = await supabase.rpc('cast_vote', {
        p_category_id: categoryId,
        p_nominee_id: nomineeId,
        p_voter_token: getVoterToken(),
        // Solo se envía si existe (así funciona igual antes de ejecutar supabase/10_antibots.sql).
        ...(pass ? { p_pass: pass } : {}),
      });
      if (error) {
        console.error(error);
        setLastError(describe(error));
        return 'network_error';
      }
      const status = data as VoteStatus;
      if (status === 'captcha') clearVotePass();
      if (status === 'ok') {
        setMyVotes((prev) => {
          const m = new Map(prev);
          m.set(categoryId, nomineeId);
          writeCache(m);
          return m;
        });
      } else if (status === 'already_voted') {
        // Re-sincronizamos para mostrar el voto real registrado.
        const { data: mine } = await supabase.rpc('get_my_votes', { p_voter_token: getVoterToken() });
        if (Array.isArray(mine)) {
          const m = new Map<string, string>();
          for (const r of mine as Array<{ category_id: string; nominee_id: string }>) m.set(r.category_id, r.nominee_id);
          setMyVotes(m);
          writeCache(m);
        }
      }
      return status;
    } catch (e) {
      console.error(e);
      setLastError(describe(e));
      return 'network_error';
    } finally {
      inFlight.current = false;
    }
  }, []);

  const value = useMemo(() => ({ myVotes, ready, castVote, lastError }), [myVotes, ready, castVote, lastError]);
  return <VotesContext.Provider value={value}>{children}</VotesContext.Provider>;
}

export function useVotes() {
  const ctx = useContext(VotesContext);
  if (!ctx) throw new Error('useVotes debe usarse dentro de <VotesProvider>');
  return ctx;
}
