import { Link } from 'react-router-dom';
import { AlertTriangle, BarChart3, CalendarClock, CheckCircle2, Crown, Film, FlaskConical, LayoutGrid, Lock, Unlock, Users, Vote } from 'lucide-react';
import { useAdmin } from '../AdminData';
import { hasWinner, isVotableCategory } from '../../lib/categoryKinds';
import { PageTitle, PanelCard } from '../ui';
import VoteBars from '../VoteBars';

function Stat({ label, value, Icon, sub }: { label: string; value: React.ReactNode; Icon: typeof Vote; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-snow/45">{label}</span>
        <Icon className="h-4 w-4 text-neon" />
      </div>
      <p className="mt-3 font-display text-3xl font-black tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-snow/40">{sub}</p>}
    </div>
  );
}

export default function Overview() {
  const { settings, categories, nominees, winners, totalVotes, votesByCategory } = useAdmin();
  const active = categories.filter((c) => c.is_active);
  const votable = active.filter(isVotableCategory);
  const awards = active.filter(hasWinner);
  const openCount = votable.filter((c) => c.voting_open).length;
  const demo = nominees.filter((n) => n.is_demo).length;
  const clipCats = new Set(categories.filter((c) => c.kind === 'clip').map((c) => c.id));
  const clipsWithoutVideo = nominees.filter((n) => clipCats.has(n.category_id) && !n.video_url).length;
  const awardIds = new Set(awards.map((c) => c.id));
  const chosen = winners.filter((w) => w.nominee_id && awardIds.has(w.category_id)).length;
  const communityIds = new Set(awards.filter((c) => !isVotableCategory(c)).map((c) => c.id));
  const communityChosen = winners.filter((w) => w.nominee_id && communityIds.has(w.category_id)).length;
  const revealed = winners.filter((w) => w.revealed && w.nominee_id && awardIds.has(w.category_id)).length;

  const todo: Array<{ text: string; to: string }> = [];
  if (!settings.event_date) todo.push({ text: 'Configurar la fecha del evento (el contador muestra "MUY PRONTO").', to: '/admin/configuracion' });
  if (demo) todo.push({ text: `Hay ${demo} nominados de demostración. Reemplazalos o eliminalos.`, to: '/admin/nominados' });
  if (clipsWithoutVideo) todo.push({ text: `${clipsWithoutVideo} nominados de categorías de clips no tienen video.`, to: '/admin/videos' });
  if (communityChosen < communityIds.size)
    todo.push({ text: `Faltan elegir ${communityIds.size - communityChosen} ganadores de datos de la comunidad.`, to: '/admin/ganadores' });

  return (
    <>
      <PageTitle title="Resumen" subtitle={`Estado general de ${settings.event_name} ${settings.event_year}.`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Votos totales" value={totalVotes.toLocaleString('es-AR')} Icon={Vote} sub="Privado: solo vos lo ves" />
        <Stat label="Categorías activas" value={active.length} Icon={LayoutGrid} sub={`${categories.length} en total`} />
        <Stat label="Nominados" value={nominees.length} Icon={Users} sub={demo ? `${demo} de demostración` : 'Todos reales'} />
        <Stat label="Ganadores revelados" value={`${revealed}/${awards.length}`} Icon={Crown} sub={`${chosen} definidos`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <PanelCard
          className="xl:col-span-2"
          title="Votos por categoría votable"
          actions={
            <Link to="/admin/votaciones" className="btn-subtle !py-2 !text-[10px]">
              <BarChart3 className="h-3.5 w-3.5" /> Ver detalle
            </Link>
          }
        >
          <VoteBars
            showAvatars={false}
            total={totalVotes}
            rows={votable.map((c) => ({ id: c.id, name: c.name, value: votesByCategory.get(c.id) ?? 0 }))}
          />
        </PanelCard>

        <div className="space-y-6">
          <PanelCard title="Estado de la votación">
            <div className="flex items-center gap-3">
              {settings.voting_open ? <Unlock className="h-5 w-5 text-neon" /> : <Lock className="h-5 w-5 text-amber-300" />}
              <div>
                <p className="font-semibold">{settings.voting_open ? 'Votación general ABIERTA' : 'Votación general CERRADA'}</p>
                <p className="text-xs text-snow/45">
                  {openCount} de {votable.length} categorías votables (contenido y menciones) aceptan votos. Los datos de la comunidad y los moderadores no se votan.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 border-t border-white/5 pt-4">
              <CalendarClock className="h-5 w-5 text-neon" />
              <p className="text-sm text-snow/70">
                {settings.event_date
                  ? new Date(settings.event_date).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' })
                  : 'Fecha sin configurar'}
              </p>
            </div>
          </PanelCard>

          <PanelCard title="Pendientes">
            {todo.length ? (
              <ul className="space-y-2">
                {todo.map((t) => (
                  <li key={t.text}>
                    <Link to={t.to} className="flex gap-2.5 rounded-lg p-2 text-sm text-snow/70 transition hover:bg-white/5 hover:text-snow">
                      {t.text.includes('demostración') ? (
                        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      ) : t.text.includes('video') ? (
                        <Film className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      )}
                      {t.text}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-neon">
                <CheckCircle2 className="h-4 w-4" /> ¡Todo listo para la ceremonia!
              </p>
            )}
          </PanelCard>
        </div>
      </div>
    </>
  );
}
