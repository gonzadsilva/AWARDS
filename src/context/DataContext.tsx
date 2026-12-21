import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, DEMO_CATEGORIES, DEMO_NOMINEES } from '../lib/demoData';
import type { Category, EventSettings, Nominee, Winner } from '../lib/types';

interface DataState {
  loading: boolean;
  error: string | null;
  /** true = sin Supabase: se muestran datos de demostración locales. */
  previewMode: boolean;
  settings: EventSettings;
  categories: Category[];
  nominees: Nominee[];
  /** Solo los ganadores ya revelados (el servidor no envía los demás). */
  winners: Winner[];
  nomineesByCategory: Map<string, Nominee[]>;
  nomineeById: Map<string, Nominee>;
  reload: () => Promise<void>;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<EventSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(isSupabaseConfigured ? [] : DEMO_CATEGORIES);
  const [nominees, setNominees] = useState<Nominee[]>(isSupabaseConfigured ? [] : DEMO_NOMINEES);
  const [winners, setWinners] = useState<Winner[]>([]);

  const load = useCallback(async () => {
    if (!supabase) return;
    setError(null);
    try {
      const [s, c, n, w] = await Promise.all([
        supabase.from('event_settings').select('*').maybeSingle(),
        supabase.from('categories').select('*').eq('is_active', true).order('sort_order').order('name'),
        supabase.from('nominees').select('*').order('sort_order').order('name'),
        supabase.from('winners').select('*').eq('revealed', true),
      ]);
      const firstError = s.error || c.error || n.error || w.error;
      if (firstError) throw firstError;
      if (s.data) setSettings({ ...DEFAULT_SETTINGS, ...s.data, socials: s.data.socials ?? {} });
      setCategories((c.data ?? []) as Category[]);
      setNominees((n.data ?? []) as Nominee[]);
      setWinners((w.data ?? []) as Winner[]);
    } catch (e) {
      console.error(e);
      setError(
        'No pudimos conectar con el servidor. Revisá tu conexión e intentá de nuevo en unos segundos.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Refresco liviano cuando la pestaña vuelve a estar visible (p. ej. durante la ceremonia).
  useEffect(() => {
    if (!supabase) return;
    let last = Date.now();
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 30_000) {
        last = Date.now();
        void load();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [load]);

  const value = useMemo<DataState>(() => {
    const activeIds = new Set(categories.map((c) => c.id));
    const visibleNominees = nominees.filter((n) => activeIds.has(n.category_id));
    const nomineesByCategory = new Map<string, Nominee[]>();
    for (const c of categories) nomineesByCategory.set(c.id, []);
    for (const n of visibleNominees) nomineesByCategory.get(n.category_id)?.push(n);
    return {
      loading,
      error,
      previewMode: !isSupabaseConfigured,
      settings,
      categories,
      nominees: visibleNominees,
      winners,
      nomineesByCategory,
      nomineeById: new Map(visibleNominees.map((n) => [n.id, n])),
      reload: load,
    };
  }, [loading, error, settings, categories, nominees, winners, load]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>');
  return ctx;
}
