import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, DEMO_CATEGORIES, DEMO_NOMINEES } from '../lib/demoData';
import type { Category, EventSettings, Nominee, Winner } from '../lib/types';
import { fetchNominees } from '../lib/nominees';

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

  // ¿Ya se cargaron los datos alguna vez? Si es así, un refresco que falla no
  // muestra error: la página sigue funcionando con lo que ya tiene.
  const loadedOnce = useRef(false);

  const fetchAll = useCallback(async () => {
    const [s, c, n, w] = await Promise.all([
      supabase!.from('event_settings').select('*').maybeSingle(),
      supabase!.from('categories').select('*').eq('is_active', true).order('sort_order').order('name'),
      fetchNominees(supabase!).then((data) => ({ data, error: null })),
      supabase!.from('winners').select('*').eq('revealed', true),
    ]);
    const firstError = s.error || c.error || n.error || w.error;
    if (firstError) throw firstError;
    return { s, c, n, w };
  }, []);

  const load = useCallback(async () => {
    if (!supabase) return;
    // La librería de Supabase ya reintenta sola cada consulta (4 intentos en ~7 s),
    // así que acá un error significa que la conexión estuvo caída varios segundos.
    try {
      const { s, c, n, w } = await fetchAll();
      if (s.data) setSettings({ ...DEFAULT_SETTINGS, ...s.data, socials: s.data.socials ?? {} });
      setCategories((c.data ?? []) as Category[]);
      setNominees((n.data ?? []) as Nominee[]);
      setWinners((w.data ?? []) as Winner[]);
      loadedOnce.current = true;
      setError(null);
    } catch (e) {
      console.error(e);
      // Solo avisamos si la página quedó sin datos; si ya los tenía, sigue mostrándolos.
      if (!loadedOnce.current) {
        setError('No pudimos conectar con el servidor. Revisá tu conexión: lo volvemos a intentar automáticamente.');
      }
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  useEffect(() => {
    void load();
  }, [load]);

  // Recuperación automática: al volver la conexión y, mientras haya error, cada 15 s.
  useEffect(() => {
    if (!supabase) return;
    const onOnline = () => void load();
    window.addEventListener('online', onOnline);
    const timer = error ? window.setInterval(() => void load(), 15_000) : undefined;
    return () => {
      window.removeEventListener('online', onOnline);
      if (timer) window.clearInterval(timer);
    };
  }, [load, error]);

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
    // Con la pestaña abierta, se actualiza cada minuto: así, cuando se cierran las
    // votaciones, los ganadores aparecen (y arranca la ceremonia) sin recargar.
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        last = Date.now();
        void load();
      }
    }, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(timer);
    };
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
