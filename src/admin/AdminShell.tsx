import { NavLink, Route, Routes } from 'react-router-dom';
import { BarChart3, Crown, ExternalLink, Film, LayoutDashboard, LayoutGrid, LogOut, Presentation, RotateCcw, Settings, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import BrandLogo from '../components/BrandLogo';
import { AdminDataProvider, useAdmin } from './AdminData';
import Spinner from '../components/ui/Spinner';
import Overview from './tabs/Overview';
import CategoriesAdmin from './tabs/CategoriesAdmin';
import NomineesAdmin from './tabs/NomineesAdmin';
import VideosAdmin from './tabs/VideosAdmin';
import VotesAdmin from './tabs/VotesAdmin';
import WinnersAdmin from './tabs/WinnersAdmin';
import SettingsAdmin from './tabs/SettingsAdmin';

const TABS = [
  { to: '/admin', label: 'Resumen', Icon: LayoutDashboard, end: true },
  { to: '/admin/categorias', label: 'Categorías', Icon: LayoutGrid },
  { to: '/admin/nominados', label: 'Nominados', Icon: Users },
  { to: '/admin/videos', label: 'Videos', Icon: Film },
  { to: '/admin/votaciones', label: 'Gestión de votaciones', Icon: BarChart3 },
  { to: '/admin/ganadores', label: 'Ganadores', Icon: Crown },
  { to: '/admin/configuracion', label: 'Configuración', Icon: Settings },
];

function Body() {
  const { loading, error, reload } = useAdmin();
  if (loading) return <Spinner label="Cargando datos…" className="py-32" />;
  return (
    <>
      {error && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-3 text-sm text-red-200">
          <span className="flex-1">Error al cargar datos: {error}</span>
          <button className="btn-subtle !py-1.5" onClick={() => void reload()}>
            <RotateCcw className="h-3.5 w-3.5" /> Reintentar
          </button>
        </div>
      )}
      <Routes>
        <Route index element={<Overview />} />
        <Route path="categorias" element={<CategoriesAdmin />} />
        <Route path="nominados" element={<NomineesAdmin />} />
        <Route path="videos" element={<VideosAdmin />} />
        <Route path="votaciones" element={<VotesAdmin />} />
        <Route path="ganadores" element={<WinnersAdmin />} />
        <Route path="configuracion" element={<SettingsAdmin />} />
        <Route path="*" element={<Overview />} />
      </Routes>
    </>
  );
}

export default function AdminShell({ email }: { email: string }) {
  return (
    <AdminDataProvider>
      <div className="min-h-dvh bg-abyss lg:grid lg:grid-cols-[260px_1fr]">
        {/* Barra lateral (desktop) */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/5 bg-graphite/40 p-5 lg:flex">
          <div className="flex items-center gap-2.5 px-2">
            <BrandLogo className="h-10" />
            <div>
              <p className="font-display text-xs font-extrabold uppercase">
                LuKaQuu <span className="text-neon">Awards</span>
              </p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-snow/40">Panel privado</p>
            </div>
          </div>
          <nav className="mt-8 flex flex-1 flex-col gap-1">
            {TABS.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-neon/10 text-neon shadow-[inset_2px_0_0_#519A5E]' : 'text-snow/60 hover:bg-white/5 hover:text-snow'
                  }`
                }
              >
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="space-y-2 border-t border-white/5 pt-4">
            <p className="truncate px-2 text-xs text-snow/40" title={email}>
              {email}
            </p>
            <a href="/admin/presentacion" target="_blank" rel="noopener" className="btn-ghost w-full !justify-start !py-2 !text-[10px]">
              <Presentation className="h-3.5 w-3.5" /> Modo presentación
            </a>
            <a href="/" target="_blank" rel="noopener" className="btn-subtle w-full !justify-start !py-2 !text-[10px]">
              <ExternalLink className="h-3.5 w-3.5" /> Ver sitio público
            </a>
            <button onClick={() => void supabase?.auth.signOut()} className="btn-subtle w-full !justify-start !py-2 !text-[10px]">
              <LogOut className="h-3.5 w-3.5" /> Cerrar sesión
            </button>
          </div>
        </aside>

        {/* Cabecera (móvil) */}
        <div className="sticky top-0 z-30 border-b border-white/5 bg-abyss lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="font-display text-xs font-extrabold uppercase">
              Panel <span className="text-neon">LuKaQuu</span>
            </p>
            <div className="flex gap-2">
              <a href="/admin/presentacion" target="_blank" rel="noopener" className="grid h-9 w-9 place-items-center rounded-lg border border-neon/40 text-neon" aria-label="Modo presentación">
                <Presentation className="h-4 w-4" />
              </a>
              <a href="/" target="_blank" rel="noopener" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10" aria-label="Ver sitio">
                <ExternalLink className="h-4 w-4" />
              </a>
              <button onClick={() => void supabase?.auth.signOut()} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10" aria-label="Cerrar sesión">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3">
            {TABS.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                    isActive ? 'bg-neon text-abyss' : 'bg-white/5 text-snow/70'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <Body />
        </main>
      </div>
    </AdminDataProvider>
  );
}
