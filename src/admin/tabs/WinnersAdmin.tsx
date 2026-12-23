import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Crown, Eye, EyeOff, Play, Scale, Undo2, Users, Vote, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { hasWinner, isVotableCategory, isVotingFinished } from '../../lib/categoryKinds';
import { CategoryIcon } from '../../lib/icons';
import type { Category, Nominee, Winner } from '../../lib/types';
import Avatar from '../../components/ui/Avatar';
import WinnerReveal from '../../components/WinnerReveal';
import { useAdmin } from '../AdminData';
import { PageTitle, PanelCard, errMsg, useConfirm, useToast } from '../ui';

const TIE_ERRORS: Record<string, string> = {
  voting_open: 'La votación de esta terna sigue abierta: cerrala primero.',
  no_tie: 'Ya no hay empate en esta terna (los votos cambiaron). Actualizá la página.',
  not_tied: 'Solo podés elegir entre los nominados empatados.',
  invalid: 'Esta categoría no se decide por votos.',
};

function PublishChip({ winner, finished }: { winner: Winner | undefined; finished: boolean }) {
  if (winner?.revealed)
    return (
      <span className="chip border-gold/40 bg-gold/10 !text-[9px] text-gold">
        <Eye className="h-3 w-3" /> Publicado
      </span>
    );
  return (
    <span className="chip border-white/10 bg-white/[0.03] !text-[9px] text-snow/50">
      <EyeOff className="h-3 w-3" /> {finished ? 'Sin publicar' : 'Se publica al terminar las votaciones'}
    </span>
  );
}

export default function WinnersAdmin() {
  const { settings, categories: allCategories, nominees, winners, votesByNominee, votesByCategory, reload } = useAdmin();
  // Los moderadores reciben un agradecimiento en bloque: no tienen ganador.
  const categories = allCategories.filter(hasWinner);
  const community = categories.filter((c) => !isVotableCategory(c));
  const voted = categories.filter(isVotableCategory);
  const finished = isVotingFinished(settings, allCategories);
  const toast = useToast();
  const confirm = useConfirm();
  const [saving, setSaving] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ category: Category; nominee: Nominee } | null>(null);

  const winnerOf = (c: Category) => winners.find((w) => w.category_id === c.id);
  const inCategory = (c: Category) => nominees.filter((n) => n.category_id === c.id);
  const isClosed = (c: Category) => !settings.voting_open || !c.voting_open;
  const leadersOf = (c: Category) => {
    const list = inCategory(c);
    if (!list.length) return [];
    const top = Math.max(...list.map((n) => votesByNominee.get(n.id) ?? 0));
    return list.filter((n) => (votesByNominee.get(n.id) ?? 0) === top);
  };

  // ---- Datos de la comunidad: el ganador lo elige el admin ----
  const choose = async (c: Category, n: Nominee | null) => {
    if (!supabase) return;
    const current = winnerOf(c);
    if (current?.revealed && current.nominee_id !== (n?.id ?? null)) {
      const ok = await confirm({
        title: 'Cambiar ganador ya publicado',
        danger: true,
        confirmLabel: 'Cambiar',
        message: n
          ? 'Este premio ya es público. El nuevo ganador se mostrará inmediatamente en el sitio.'
          : 'Este premio ya es público. Al quitar el ganador, dejará de mostrarse en el sitio.',
      });
      if (!ok) return;
    } else if (n && finished) {
      const ok = await confirm({
        title: 'Publicar ganador',
        confirmLabel: 'Elegir y publicar',
        message: `Las votaciones ya terminaron: ${n.name} se publicará en el sitio apenas lo elijas.`,
      });
      if (!ok) return;
    }
    setSaving(c.id);
    const { error } = await supabase
      .from('winners')
      .upsert({ category_id: c.id, nominee_id: n?.id ?? null }, { onConflict: 'category_id' });
    setSaving(null);
    if (error) return toast('error', errMsg(error));
    toast('ok', n ? `Ganador elegido: ${n.name}` : 'Ganador quitado.');
    await reload();
  };

  // ---- Ternas votadas: solo desempate ----
  const breakTie = async (c: Category, n: Nominee | null) => {
    if (!supabase) return;
    if (n && finished) {
      const ok = await confirm({
        title: 'Desempatar y publicar',
        confirmLabel: 'Elegir y publicar',
        message: `Las votaciones ya terminaron: ${n.name} se publicará como ganador de «${c.name}» apenas lo elijas.`,
      });
      if (!ok) return;
    }
    setSaving(c.id);
    const { data, error } = await supabase.rpc('admin_break_tie', { p_category_id: c.id, p_nominee_id: n?.id ?? null });
    setSaving(null);
    if (error) return toast('error', errMsg(error));
    if (data !== 'ok') return toast('error', TIE_ERRORS[data as string] ?? 'No se pudo desempatar.');
    toast('ok', n ? `Desempate: ganó ${n.name}` : 'Desempate deshecho.');
    await reload();
  };

  const pendingTies = voted.filter((c) => isClosed(c) && leadersOf(c).length > 1 && !winnerOf(c)?.nominee_id).length;
  const pendingCommunity = community.filter((c) => !winnerOf(c)?.nominee_id).length;

  return (
    <>
      <PageTitle
        title="Ganadores"
        subtitle="Las ternas votadas (clips y menciones especiales) se deciden solas con los votos: gana el más votado. Vos elegís solo los ganadores de los datos de la comunidad y desempatás si hace falta. Cuando terminan las votaciones, todos los ganadores se publican automáticamente y la home los revela con una ceremonia, terna por terna."
      />

      <PanelCard className={`mb-6 ${finished ? 'border-gold/40' : ''}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${finished ? 'bg-gold/10 text-gold' : 'bg-neon/10 text-neon'}`}>
              {finished ? <Crown className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
            </span>
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-wide">
                {finished ? 'Votaciones terminadas: ganadores publicados' : 'Votaciones en curso'}
              </p>
              <p className="mt-1 text-sm text-snow/55">
                {finished
                  ? 'La sección Ganadores ya está en la home con la ceremonia de revelación. Si reabrís las votaciones, se vuelven a ocultar.'
                  : 'Cuando cierres las votaciones (todas las ternas o el interruptor general), se calculan los ganadores y se publican solos.'}
              </p>
              {(pendingTies > 0 || pendingCommunity > 0) && (
                <ul className="mt-2 space-y-0.5 text-xs text-amber-300">
                  {pendingTies > 0 && <li>• {pendingTies === 1 ? '1 terna empatada' : `${pendingTies} ternas empatadas`}: elegí al ganador abajo.</li>}
                  {pendingCommunity > 0 && (
                    <li>• Falta{pendingCommunity === 1 ? '' : 'n'} elegir {pendingCommunity} ganador{pendingCommunity === 1 ? '' : 'es'} de datos de la comunidad.</li>
                  )}
                </ul>
              )}
            </div>
          </div>
          {!finished && (
            <Link to="/admin/votaciones" className="btn-subtle shrink-0">
              <Vote className="h-4 w-4" /> Gestión de votaciones
            </Link>
          )}
        </div>
      </PanelCard>

      {/* ---------------- Datos de la comunidad ---------------- */}
      {community.length > 0 && (
        <>
          <h2 className="mb-1 flex items-center gap-2 font-display text-base font-extrabold uppercase tracking-tight">
            <Users className="h-4 w-4 text-neon" /> Datos de la comunidad
          </h2>
          <p className="mb-4 text-sm text-snow/50">No se votan: elegís vos al ganador con el dato.</p>
          <div className="mb-10 grid gap-4 xl:grid-cols-2">
            {community.map((c) => {
              const w = winnerOf(c);
              const list = inCategory(c);
              const winner = list.find((n) => n.id === w?.nominee_id) ?? null;
              return (
                <PanelCard
                  key={c.id}
                  className={winner ? (w?.revealed ? 'border-gold/40' : 'border-neon/30') : ''}
                  title={
                    <span className="flex items-center gap-2">
                      <CategoryIcon name={c.icon} className="h-4 w-4 text-neon" /> {c.name}
                    </span>
                  }
                  actions={<PublishChip winner={w} finished={finished} />}
                >
                  <WinnerBar winner={winner} onPreview={winner ? () => setPreview({ category: c, nominee: winner }) : undefined} emptyText="Sin ganador elegido" />
                  <ul className="space-y-1.5">
                    {list.map((n) => {
                      const selected = n.id === w?.nominee_id;
                      return (
                        <li key={n.id}>
                          <button
                            disabled={saving === c.id}
                            onClick={() => void choose(c, selected ? null : n)}
                            className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                              selected ? 'border-gold/60 bg-gold/10' : 'border-white/5 hover:border-white/20 hover:bg-white/[0.03]'
                            }`}
                          >
                            <Avatar name={n.name} src={n.avatar_url} size="sm" gold={selected} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{n.name}</span>
                              <span className="text-xs text-snow/45">
                                {n.stat_value ? `${n.stat_value}${c.stat_label ? ` ${c.stat_label}` : ''}` : 'Sin dato cargado'}
                              </span>
                            </span>
                            {selected ? (
                              <span className="flex items-center gap-1 text-xs font-bold uppercase text-gold">
                                <Check className="h-4 w-4" /> Ganador
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-snow/30">Elegir</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                    {!list.length && <li className="py-4 text-center text-sm text-snow/40">Sin nominados.</li>}
                  </ul>
                  {winner && (
                    <button className="mt-3 flex items-center gap-1 text-xs text-snow/40 hover:text-red-300" onClick={() => void choose(c, null)}>
                      <X className="h-3.5 w-3.5" /> Quitar ganador
                    </button>
                  )}
                </PanelCard>
              );
            })}
          </div>
        </>
      )}

      {/* ---------------- Ternas votadas ---------------- */}
      {voted.length > 0 && (
        <>
          <h2 className="mb-1 flex items-center gap-2 font-display text-base font-extrabold uppercase tracking-tight">
            <Vote className="h-4 w-4 text-neon" /> Ternas votadas
          </h2>
          <p className="mb-4 text-sm text-snow/50">Automático: gana el nominado con más votos al cerrarse la votación. Solo intervenís si hay empate.</p>
          <div className="grid gap-4 xl:grid-cols-2">
            {voted.map((c) => {
              const w = winnerOf(c);
              const closed = isClosed(c);
              const total = votesByCategory.get(c.id) ?? 0;
              const list = inCategory(c).sort((a, b) => (votesByNominee.get(b.id) ?? 0) - (votesByNominee.get(a.id) ?? 0));
              const leaders = leadersOf(c);
              const tie = leaders.length > 1;
              const leaderIds = new Set(leaders.map((n) => n.id));
              const winner = list.find((n) => n.id === w?.nominee_id) ?? null;
              const top = leaders.length ? votesByNominee.get(leaders[0].id) ?? 0 : 0;

              return (
                <PanelCard
                  key={c.id}
                  className={winner ? (w?.revealed ? 'border-gold/40' : 'border-neon/30') : closed && tie ? 'border-amber-400/40' : ''}
                  title={
                    <span className="flex items-center gap-2">
                      <CategoryIcon name={c.icon} className="h-4 w-4 text-neon" /> {c.name}
                    </span>
                  }
                  actions={
                    closed ? (
                      <PublishChip winner={w} finished={finished} />
                    ) : (
                      <span className="chip border-neon/40 bg-neon/10 !text-[9px] text-neon">
                        <span className="h-1.5 w-1.5 rounded-full bg-neon" /> Votación abierta
                      </span>
                    )
                  }
                >
                  {!closed ? (
                    <div className="mb-4 rounded-xl bg-white/[0.03] p-3 text-sm text-snow/55">
                      El ganador se calcula solo cuando cierres la votación de esta terna.
                    </div>
                  ) : tie && !winner ? (
                    <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3 text-sm text-amber-200">
                      <p className="flex items-center gap-2 font-semibold">
                        <Scale className="h-4 w-4" /> {top === 0 ? 'Sin votos' : `Empate con ${top.toLocaleString('es-AR')} votos`}
                      </p>
                      <p className="mt-1 text-xs text-amber-200/70">
                        {top === 0 ? 'Nadie votó en esta terna: elegí vos al ganador.' : 'Elegí al ganador entre los empatados.'}
                      </p>
                    </div>
                  ) : (
                    <WinnerBar
                      winner={winner}
                      note={winner && tie ? 'por desempate' : winner ? 'por votos' : undefined}
                      onPreview={winner ? () => setPreview({ category: c, nominee: winner }) : undefined}
                      emptyText="Calculando…"
                    />
                  )}

                  <ul className="space-y-1.5">
                    {list.map((n) => {
                      const v = votesByNominee.get(n.id) ?? 0;
                      const isWinner = n.id === w?.nominee_id;
                      const canPick = closed && tie && leaderIds.has(n.id) && !isWinner;
                      return (
                        <li
                          key={n.id}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 ${isWinner ? 'border-gold/60 bg-gold/10' : 'border-white/5'}`}
                        >
                          <Avatar name={n.name} src={n.avatar_url} size="sm" gold={isWinner} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold">{n.name}</span>
                              {!closed && top > 0 && v === top && (
                                <span className="chip border-neon/40 bg-neon/10 !px-1.5 !py-0.5 !text-[8px] text-neon">{tie ? 'Empatando' : 'Va ganando'}</span>
                              )}
                            </span>
                            <span className="text-xs text-snow/45">
                              {v.toLocaleString('es-AR')} votos · {total ? ((v / total) * 100).toFixed(1) : '0.0'}%
                            </span>
                          </span>
                          {isWinner ? (
                            <span className="flex items-center gap-1 text-xs font-bold uppercase text-gold">
                              <Check className="h-4 w-4" /> Ganador
                            </span>
                          ) : canPick ? (
                            <button
                              disabled={saving === c.id}
                              onClick={() => void breakTie(c, n)}
                              className="btn-subtle !px-3 !py-1.5 !text-[10px]"
                            >
                              Elegir
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                    {!list.length && <li className="py-4 text-center text-sm text-snow/40">Sin nominados.</li>}
                  </ul>
                  {winner && tie && (
                    <button className="mt-3 flex items-center gap-1 text-xs text-snow/40 hover:text-red-300" onClick={() => void breakTie(c, null)}>
                      <Undo2 className="h-3.5 w-3.5" /> Deshacer desempate
                    </button>
                  )}
                </PanelCard>
              );
            })}
          </div>
        </>
      )}

      <WinnerReveal
        open={!!preview}
        onClose={() => setPreview(null)}
        category={preview?.category ?? null}
        nominee={preview?.nominee ?? null}
        eventName={settings.event_name}
        year={settings.event_year}
      />
    </>
  );
}

function WinnerBar({ winner, note, onPreview, emptyText }: { winner: Nominee | null; note?: string; onPreview?: () => void; emptyText: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
      <div className="flex items-center gap-2 text-sm">
        <Crown className={`h-4 w-4 ${winner ? 'text-gold' : 'text-snow/30'}`} />
        {winner ? (
          <span>
            Ganador: <strong className="text-gold">{winner.name}</strong>
            {note && <span className="ml-1 text-xs text-snow/40">({note})</span>}
          </span>
        ) : (
          <span className="text-snow/50">{emptyText}</span>
        )}
      </div>
      {onPreview && (
        <button className="btn-subtle !px-3 !py-1.5 !text-[10px]" onClick={onPreview} title="Ensayar la animación (no publica nada)">
          <Play className="h-3.5 w-3.5" /> Ensayar
        </button>
      )}
    </div>
  );
}
