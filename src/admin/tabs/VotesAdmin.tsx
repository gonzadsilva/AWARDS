import { useState } from 'react';
import { Download, Lock, RefreshCw, RotateCcw, ShieldCheck, Unlock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CategoryIcon } from '../../lib/icons';
import { isVotableCategory, VOTABLE_KINDS } from '../../lib/categoryKinds';
import type { Category } from '../../lib/types';
import { useAdmin } from '../AdminData';
import VoteBars from '../VoteBars';
import VoteProtectionCard from '../VoteProtectionCard';
import { PageTitle, PanelCard, Toggle, errMsg, useConfirm, useToast } from '../ui';

export default function VotesAdmin() {
  const { settings, categories: allCategories, nominees, votesByNominee, votesByCategory, totalVotes, resultsAt, reload, reloadResults } = useAdmin();
  // Se votan las ternas de contenido y las menciones especiales.
  const categories = allCategories.filter(isVotableCategory);
  const toast = useToast();
  const confirm = useConfirm();
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await reloadResults();
    setRefreshing(false);
  };

  const setGlobal = async (open: boolean) => {
    if (!supabase) return;
    if (!open) {
      const ok = await confirm({
        title: 'Cerrar todas las votaciones',
        danger: true,
        confirmLabel: 'Cerrar votaciones',
        message: 'Nadie podrá votar en ninguna categoría hasta que vuelvas a abrirlas. El sitio mostrará "LAS VOTACIONES HAN FINALIZADO". Los ganadores de las ternas votadas se calculan con los votos. No se publican solos: aparecen en la web cuando los revelás en el modo presentación.',
      });
      if (!ok) return;
    }
    setBusy(true);
    const { error } = await supabase.from('event_settings').update({ voting_open: open }).eq('id', true);
    setBusy(false);
    if (error) return toast('error', errMsg(error));
    toast('ok', open ? 'Votación general abierta.' : 'Todas las votaciones fueron cerradas.');
    await reload();
  };

  // ¿Este cierre termina las votaciones? (entonces se calculan los ganadores)
  const confirmFinish = async () =>
    confirm({
      title: 'Terminar las votaciones',
      danger: true,
      confirmLabel: 'Cerrar votaciones',
      message: `Con este cierre no queda ninguna terna abierta. Los ganadores de las ternas votadas se calculan con los votos. No se publican solos: aparecen en la web cuando los revelás en el modo presentación.`,
    });

  const setAllCategories = async (open: boolean) => {
    if (!supabase) return;
    if (!open && settings.voting_open && !(await confirmFinish())) return;
    setBusy(true);
    const { error } = await supabase.from('categories').update({ voting_open: open }).in('kind', VOTABLE_KINDS);
    setBusy(false);
    if (error) return toast('error', errMsg(error));
    toast('ok', open ? 'Todas las categorías votables abiertas.' : 'Todas las categorías votables cerradas.');
    await reload();
  };

  const toggleCategory = async (c: Category, open: boolean) => {
    if (!supabase) return;
    const othersOpen = categories.some((x) => x.id !== c.id && x.is_active && x.voting_open);
    if (!open && settings.voting_open && c.is_active && !othersOpen && !(await confirmFinish())) return;
    const { error } = await supabase.from('categories').update({ voting_open: open }).eq('id', c.id);
    if (error) return toast('error', errMsg(error));
    toast('ok', `${c.name}: votación ${open ? 'abierta' : 'cerrada'}.`);
    await reload();
  };

  const reset = async (c?: Category) => {
    if (!supabase) return;
    const ok = await confirm({
      title: c ? 'Reiniciar votos de la categoría' : 'Reiniciar TODAS las votaciones',
      danger: true,
      confirmLabel: 'Reiniciar',
      typeToConfirm: 'REINICIAR',
      message: c ? (
        <>
          Se borrarán <strong className="text-red-300">{(votesByCategory.get(c.id) ?? 0).toLocaleString('es-AR')} votos</strong> de{' '}
          <strong>{c.name}</strong>. Los visitantes podrán volver a votar en esta categoría.
        </>
      ) : (
        <>
          Se borrarán <strong className="text-red-300">los {totalVotes.toLocaleString('es-AR')} votos</strong> de todas las categorías. No se
          puede deshacer.
        </>
      ),
    });
    if (!ok) return;
    const { data, error } = await supabase.rpc('admin_reset_votes', { p_category_id: c?.id ?? null });
    if (error) return toast('error', errMsg(error));
    toast('ok', `Se eliminaron ${Number(data ?? 0).toLocaleString('es-AR')} votos.`);
    await reloadResults();
  };

  const exportCsv = () => {
    const rows = [['Categoría', 'Nominado', 'Votos', 'Porcentaje en la categoría']];
    for (const c of categories) {
      const total = votesByCategory.get(c.id) ?? 0;
      nominees
        .filter((n) => n.category_id === c.id)
        .sort((a, b) => (votesByNominee.get(b.id) ?? 0) - (votesByNominee.get(a.id) ?? 0))
        .forEach((n) => {
          const v = votesByNominee.get(n.id) ?? 0;
          rows.push([c.name, n.name, String(v), total ? ((v / total) * 100).toFixed(2) + '%' : '0%']);
        });
    }
    const csv = rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `resultados-lukaquu-awards-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageTitle
        title="Gestión de votaciones"
        subtitle="Reciben votos las ternas de contenido y las menciones especiales. Resultados privados: solo vos podés verlos; el sitio público nunca recibe conteos, porcentajes ni rankings."
        actions={
          <>
            <button className="btn-subtle" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Actualizar
            </button>
            <button className="btn-subtle" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Exportar CSV
            </button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-snow/45">Total de votos del evento</p>
          <p className="mt-2 font-display text-5xl font-black tabular-nums text-neon">{totalVotes.toLocaleString('es-AR')}</p>
          <p className="mt-2 text-xs text-snow/40">
            {resultsAt ? `Actualizado ${resultsAt.toLocaleTimeString('es-AR')}` : ''}
          </p>
        </div>

        <PanelCard title="Votación general" className="lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {settings.voting_open ? <Unlock className="h-6 w-6 text-neon" /> : <Lock className="h-6 w-6 text-amber-300" />}
              <div>
                <p className="font-semibold">{settings.voting_open ? 'ABIERTA' : 'CERRADA (ninguna categoría acepta votos)'}</p>
                <p className="text-xs text-snow/45">Interruptor maestro. Tiene prioridad sobre cada categoría.</p>
              </div>
            </div>
            {settings.voting_open ? (
              <button className="btn-danger" disabled={busy} onClick={() => void setGlobal(false)}>
                <Lock className="h-4 w-4" /> Cerrar todas las votaciones
              </button>
            ) : (
              <button className="btn-neon" disabled={busy} onClick={() => void setGlobal(true)}>
                <Unlock className="h-4 w-4" /> Abrir votaciones
              </button>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/5 pt-4">
            <button className="btn-subtle !py-2 !text-[10px]" disabled={busy} onClick={() => void setAllCategories(true)}>
              Abrir todas
            </button>
            <button className="btn-subtle !py-2 !text-[10px]" disabled={busy} onClick={() => void setAllCategories(false)}>
              Cerrar todas
            </button>
            <button className="btn-danger !py-2 !text-[10px]" onClick={() => void reset()}>
              <RotateCcw className="h-3.5 w-3.5" /> Reiniciar todas
            </button>
          </div>
        </PanelCard>
      </div>

      <VoteProtectionCard />

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {categories.map((c) => {
          const total = votesByCategory.get(c.id) ?? 0;
          const list = nominees.filter((n) => n.category_id === c.id);
          return (
            <PanelCard
              key={c.id}
              className={!c.is_active ? 'opacity-60' : ''}
              title={
                <span className="flex items-center gap-2 normal-case tracking-normal">
                  <CategoryIcon name={c.icon} className="h-4 w-4 text-neon" />
                  <span className="uppercase tracking-[0.08em]">{c.name}</span>
                </span>
              }
              actions={
                <>
                  <label className="flex items-center gap-2 text-xs text-snow/60">
                    <Toggle checked={c.voting_open} onChange={(v) => void toggleCategory(c, v)} label={`Votación ${c.name}`} />
                    {c.voting_open ? 'Abierta' : 'Cerrada'}
                  </label>
                  <button className="btn-subtle !p-2" title="Reiniciar votos de esta categoría" onClick={() => void reset(c)} aria-label="Reiniciar votos">
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              }
            >
              <p className="-mt-2 mb-3 text-xs text-snow/45">
                <strong className="text-snow">{total.toLocaleString('es-AR')}</strong> votos en esta categoría
                {!c.is_active && ' · categoría oculta'}
              </p>
              <VoteBars
                total={total}
                rows={list.map((n) => ({ id: n.id, name: n.name, value: votesByNominee.get(n.id) ?? 0, avatar: n.avatar_url }))}
              />
            </PanelCard>
          );
        })}
      </div>

      <p className="mt-8 flex items-start gap-2 text-xs text-snow/40">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neon/70" />
        Cada voto se guarda con un identificador anónimo cifrado (hash). No se almacenan IPs, nombres ni datos personales asociados a los
        votos. En cada terna gana el más votado (los empates los resolvés vos en "Ganadores") y aparece en la web cuando lo revelás en la presentación.
      </p>
    </>
  );
}
