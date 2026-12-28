import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Crown, Eye, EyeOff, Play, Radio, Scale, Undo2, Users, Vote, X } from 'lucide-react';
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
      <EyeOff className="h-3 w-3" /> {finished ? 'Sin publicar · se publica al revelarlo' : 'Se publica en la gala'}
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

  // ---- Datos de la comunidad: el admin elige el ganador y, si quiere, el podio (2° y 3°) ----
  type PlaceKey = 'nominee_id' | 'second_id' | 'third_id';
  const PLACE_KEYS: PlaceKey[] = ['nominee_id', 'second_id', 'third_id'];
  const savePlaces = async (c: Category, next: Record<PlaceKey, string | null>, okMsg: string) => {
    if (!supabase) return;
    const current = winnerOf(c);
    const cur: Record<PlaceKey, string | null> = {
      nominee_id: current?.nominee_id ?? null,
      second_id: current?.second_id ?? null,
      third_id: current?.third_id ?? null,
    };
    const changed = PLACE_KEYS.filter((k) => next[k] !== cur[k]);
    if (!changed.length) return;
    if (current?.revealed) {
      const ok = await confirm({
        title: 'Cambiar un premio ya publicado',
        danger: true,
        confirmLabel: 'Cambiar',
        message: next.nominee_id
          ? 'Este premio ya es público: el cambio se mostrará inmediatamente en el sitio.'
          : 'Este premio ya es público. Al quitar el ganador, dejará de mostrarse en el sitio.',
      });
      if (!ok) return;
    }
    // Solo se envían los puestos que cambiaron.
    const payload: Record<string, string | null> = { category_id: c.id };
    changed.forEach((k) => (payload[k] = next[k]));
    setSaving(c.id);
    const { error } = await supabase.from('winners').upsert(payload, { onConflict: 'category_id' });
    setSaving(null);
    if (error) {
      return toast(
        'error',
        /second_id|third_id/.test(error.message) ? 'Falta ejecutar supabase/07_top3.sql en Supabase para guardar el podio.' : errMsg(error),
      );
    }
    toast('ok', okMsg);
    await reload();
  };
  /** Pone (o saca, si ya estaba) a un nominado en un puesto. Un nominado ocupa un solo puesto. */
  const setPlace = (c: Category, n: Nominee, place: 1 | 2 | 3) => {
    const w = winnerOf(c);
    const key = PLACE_KEYS[place - 1];
    const next: Record<PlaceKey, string | null> = {
      nominee_id: w?.nominee_id ?? null,
      second_id: w?.second_id ?? null,
      third_id: w?.third_id ?? null,
    };
    const already = next[key] === n.id;
    PLACE_KEYS.forEach((k) => {
      if (next[k] === n.id) next[k] = null;
    });
    if (!already) next[key] = n.id;
    const label = place === 1 ? 'Ganador' : `${place}° puesto`;
    void savePlaces(c, next, already ? `${label}: quitado.` : `${label}: ${n.name}`);
  };
  const clearPlaces = (c: Category) => void savePlaces(c, { nominee_id: null, second_id: null, third_id: null }, 'Ganador y podio quitados.');

  // ---- Ternas votadas: solo desempate ----
  const breakTie = async (c: Category, n: Nominee | null) => {
    if (!supabase) return;
    setSaving(c.id);
    const { data, error } = await supabase.rpc('admin_break_tie', { p_category_id: c.id, p_nominee_id: n?.id ?? null });
    setSaving(null);
    if (error) return toast('error', errMsg(error));
    if (data !== 'ok') return toast('error', TIE_ERRORS[data as string] ?? 'No se pudo desempatar.');
    toast('ok', n ? `Desempate: ganó ${n.name}` : 'Desempate deshecho.');
    await reload();
  };

  // ---- Publicación en la web (normalmente la hace la presentación al revelar) ----
  const publishOne = async (c: Category, on: boolean) => {
    if (!supabase) return;
    if (on) {
      const ok = await confirm({
        title: 'Publicar ahora',
        confirmLabel: 'Publicar',
        message: `El ganador de «${c.name}» aparece en la web ya mismo. Normalmente se publica solo cuando lo revelás en la presentación.`,
      });
      if (!ok) return;
    }
    setSaving(c.id);
    const { data, error } = await supabase.rpc('admin_publish_winner', { p_category_id: c.id, p_publish: on });
    setSaving(null);
    if (error) return toast('error', /admin_publish_winner|PGRST202/.test(`${error.code} ${error.message}`) ? 'Falta ejecutar supabase/09_gala_en_vivo.sql en Supabase.' : errMsg(error));
    if (data !== 'ok') return toast('error', data === 'not_ready' ? 'Primero tienen que terminar las votaciones y estar definido el ganador.' : 'No se pudo publicar.');
    toast('ok', on ? 'Publicado en la web.' : 'Ocultado de la web.');
    await reload();
  };
  const publishAll = async (on: boolean) => {
    if (!supabase) return;
    const ok = await confirm({
      title: on ? 'Publicar todos los ganadores' : 'Ocultar todos los ganadores',
      danger: !on,
      confirmLabel: on ? 'Publicar todos' : 'Ocultar todos',
      message: on
        ? 'Todos los ganadores definidos aparecen en la web ya mismo (útil si la presentación se cortó). Los que falten se publican cuando estén definidos y los publiques.'
        : 'Ningún ganador se verá en la web hasta que los vuelvas a publicar.',
    });
    if (!ok) return;
    const { data, error } = await supabase.rpc('admin_publish_all_winners', { p_publish: on });
    if (error) return toast('error', errMsg(error));
    toast('ok', on ? `Publicados: ${data}` : 'Ganadores ocultados.');
    await reload();
  };
  const live = !!settings.live_now;
  const setLive = async (on: boolean) => {
    if (!supabase) return;
    const { error } = await supabase.from('event_settings').update({ live_now: on }).eq('id', true);
    if (error) return toast('error', /live_now/.test(error.message) ? 'Falta ejecutar supabase/09_gala_en_vivo.sql en Supabase.' : errMsg(error));
    toast('ok', on ? 'La web muestra que la gala está en vivo.' : 'Aviso de gala en vivo apagado.');
    await reload();
  };
  const publishedCount = winners.filter((w) => w.revealed).length;
  const definedCount = winners.filter((w) => w.nominee_id && categories.some((c) => c.id === w.category_id)).length;
  const publishButton = (c: Category, w: Winner | undefined) =>
    finished && w?.nominee_id ? (
      <button
        className="btn-subtle !px-3 !py-1.5 !text-[10px]"
        disabled={saving === c.id}
        onClick={() => void publishOne(c, !w.revealed)}
        title={w.revealed ? 'Sacarlo de la web' : 'Publicarlo en la web ya mismo'}
      >
        {w.revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {w.revealed ? 'Ocultar' : 'Publicar'}
      </button>
    ) : null;

  const pendingTies = voted.filter((c) => isClosed(c) && leadersOf(c).length > 1 && !winnerOf(c)?.nominee_id).length;
  const pendingCommunity = community.filter((c) => !winnerOf(c)?.nominee_id).length;

  return (
    <>
      <PageTitle
        title="Ganadores"
        subtitle="Las ternas votadas (clips y menciones especiales) se deciden solas con los votos: gana el más votado. Vos elegís solo los ganadores de los datos de la comunidad y desempatás si hace falta. Nada se publica solo: cada ganador aparece en la web cuando lo revelás en el modo presentación, en plena gala."
      />

      <PanelCard className={`mb-6 ${finished ? 'border-gold/40' : ''}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${finished ? 'bg-gold/10 text-gold' : 'bg-neon/10 text-neon'}`}>
              {finished ? <Crown className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
            </span>
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-wide">
                {finished ? `Votaciones terminadas · ${publishedCount} de ${definedCount} publicados en la web` : 'Votaciones en curso'}
              </p>
              <p className="mt-1 text-sm text-snow/55">
                {finished
                  ? 'Los ganadores ya están definidos, pero la web no los muestra hasta que los revelás en la presentación (o los publicás acá). Si reabrís las votaciones, se vuelven a ocultar.'
                  : 'Cuando cierres las votaciones (todas las ternas o el interruptor general), se calculan los ganadores. No se publican solos: aparecen en la web cuando los revelás en la gala.'}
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
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              onClick={() => void setLive(!live)}
              aria-pressed={live}
              className={`btn-subtle ${live ? '!border-red-500/60 !bg-red-500/15 !text-red-200' : ''}`}
              title="Muestra en la web el aviso de que la gala está en vivo, con el link al stream"
            >
              <Radio className={`h-4 w-4 ${live ? 'animate-pulse text-red-400' : ''}`} /> {live ? 'Gala en vivo: SÍ' : 'Gala en vivo: no'}
            </button>
            {finished ? (
              definedCount > publishedCount ? (
                <button onClick={() => void publishAll(true)} className="btn-subtle">
                  <Eye className="h-4 w-4" /> Publicar todos
                </button>
              ) : publishedCount > 0 ? (
                <button onClick={() => void publishAll(false)} className="btn-subtle">
                  <EyeOff className="h-4 w-4" /> Ocultar todos
                </button>
              ) : null
            ) : (
              <Link to="/admin/votaciones" className="btn-subtle">
                <Vote className="h-4 w-4" /> Gestión de votaciones
              </Link>
            )}
          </div>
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
              const second = list.find((n) => n.id === w?.second_id) ?? null;
              const third = list.find((n) => n.id === w?.third_id) ?? null;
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
                  <WinnerBar winner={winner} onPreview={winner ? () => setPreview({ category: c, nominee: winner }) : undefined} emptyText="Sin ganador elegido" extra={publishButton(c, w)} />
                  {(second || third) && (
                    <p className="-mt-1 mb-3 text-xs text-snow/55">
                      Podio: {second && <><span className="text-neon">2°</span> {second.name}</>}
                      {second && third && ' · '}
                      {third && <><span className="text-neon">3°</span> {third.name}</>}
                    </p>
                  )}
                  {list.length === 1 && (
                    <p className="-mt-1 mb-3 text-xs text-snow/45">Un solo nominado: en la presentación no se muestra antes, se revela directo.</p>
                  )}
                  <ul className="space-y-1.5">
                    {list.map((n) => {
                      const place = n.id === w?.nominee_id ? 1 : n.id === w?.second_id ? 2 : n.id === w?.third_id ? 3 : 0;
                      return (
                        <li
                          key={n.id}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
                            place === 1 ? 'border-gold/60 bg-gold/10' : place ? 'border-neon/40 bg-neon/5' : 'border-white/5'
                          }`}
                        >
                          <Avatar name={n.name} src={n.avatar_url} size="sm" gold={place === 1} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{n.name}</span>
                            <span className="text-xs text-snow/45">
                              {n.stat_value ? `${n.stat_value}${c.stat_label ? ` ${c.stat_label}` : ''}` : 'Sin dato cargado'}
                            </span>
                          </span>
                          <span className="flex shrink-0 gap-1" role="group" aria-label={`Puesto de ${n.name}`}>
                            {([1, 2, 3] as const).map((p) => (
                              <button
                                key={p}
                                disabled={saving === c.id}
                                onClick={() => setPlace(c, n, p)}
                                aria-pressed={place === p}
                                title={p === 1 ? 'Ganador' : `${p}° puesto (podio, opcional)`}
                                className={`h-8 min-w-[2.25rem] rounded-lg border px-2 font-display text-[11px] font-bold transition disabled:opacity-50 ${
                                  place === p
                                    ? p === 1
                                      ? 'border-gold bg-gold text-abyss'
                                      : 'border-neon bg-neon/20 text-neon'
                                    : 'border-white/10 text-snow/50 hover:border-white/30 hover:text-snow'
                                }`}
                              >
                                {p === 1 ? <Crown className="mx-auto h-3.5 w-3.5" /> : `${p}°`}
                              </button>
                            ))}
                          </span>
                        </li>
                      );
                    })}
                    {!list.length && <li className="py-4 text-center text-sm text-snow/40">Sin nominados.</li>}
                  </ul>
                  <p className="mt-2 text-[11px] text-snow/35">
                    <Crown className="mr-1 inline h-3 w-3 -translate-y-px" /> = ganador. 2° y 3° son opcionales: si los elegís, la presentación revela el podio antes del ganador.
                  </p>
                  {(winner || second || third) && (
                    <button className="mt-3 flex items-center gap-1 text-xs text-snow/40 hover:text-red-300" onClick={() => clearPlaces(c)}>
                      <X className="h-3.5 w-3.5" /> Quitar ganador y podio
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
                      extra={publishButton(c, w)}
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
        shareable={false}
      />
    </>
  );
}

function WinnerBar({
  winner,
  note,
  onPreview,
  emptyText,
  extra,
}: {
  winner: Nominee | null;
  note?: string;
  onPreview?: () => void;
  emptyText: string;
  extra?: React.ReactNode;
}) {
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
      <div className="flex gap-2">
        {extra}
        {onPreview && (
          <button className="btn-subtle !px-3 !py-1.5 !text-[10px]" onClick={onPreview} title="Ensayar la animación (no publica nada)">
            <Play className="h-3.5 w-3.5" /> Ensayar
          </button>
        )}
      </div>
    </div>
  );
}
