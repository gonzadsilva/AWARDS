import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS } from '../lib/demoData';
import { fetchNominees } from '../lib/nominees';
import type { Category, EventSettings, Nominee, VoteResultRow, Winner } from '../lib/types';

interface AdminData {
  loading: boolean;
  error: string | null;
  settings: EventSettings;
  categories: Category[];
  nominees: Nominee[];
  winners: Winner[];
  results: VoteResultRow[];
  resultsAt: Date | null;
  votesByNominee: Map<string, number>;
  votesByCategory: Map<string, number>;
  totalVotes: number;
  reload: () => Promise<void>;
  reloadResults: () => Promise<void>;
}

const Ctx = createContext<AdminData | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<EventSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [nominees, setNominees] = useState<Nominee[]>([]);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [results, setResults] = useState<VoteResultRow[]>([]);
  const [resultsAt, setResultsAt] = useState<Date | null>(null);

  const reloadResults = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc('admin_vote_results');
    if (error) {
      setError(error.message);
      return;
    }
    setResults(((data ?? []) as VoteResultRow[]).map((r) => ({ ...r, vote_count: Number(r.vote_count) })));
    setResultsAt(new Date());
  }, []);

  const reload = useCallback(async () => {
    if (!supabase) return;
    setError(null);
    const [s, c, n, w] = await Promise.all([
      supabase.from('event_settings').select('*').maybeSingle(),
      supabase.from('categories').select('*').order('sort_order').order('name'),
      fetchNominees(supabase).then(
        (data) => ({ data, error: null }),
        (error: Error) => ({ data: null, error }),
      ),
      supabase.from('winners').select('*'),
    ]);
    const e = s.error || c.error || n.error || w.error;
    if (e) setError(e.message);
    if (s.data) setSettings({ ...DEFAULT_SETTINGS, ...s.data, socials: s.data.socials ?? {} });
    setCategories((c.data ?? []) as Category[]);
    setNominees((n.data ?? []) as Nominee[]);
    setWinners((w.data ?? []) as Winner[]);
    await reloadResults();
    setLoading(false);
  }, [reloadResults]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<AdminData>(() => {
    const votesByNominee = new Map<string, number>();
    const votesByCategory = new Map<string, number>();
    let totalVotes = 0;
    for (const r of results) {
      votesByNominee.set(r.nominee_id, r.vote_count);
      votesByCategory.set(r.category_id, (votesByCategory.get(r.category_id) ?? 0) + r.vote_count);
      totalVotes += r.vote_count;
    }
    return {
      loading,
      error,
      settings,
      categories,
      nominees,
      winners,
      results,
      resultsAt,
      votesByNominee,
      votesByCategory,
      totalVotes,
      reload,
      reloadResults,
    };
  }, [loading, error, settings, categories, nominees, winners, results, resultsAt, reload, reloadResults]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin fuera de AdminDataProvider');
  return c;
}
