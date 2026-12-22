import { useState } from 'react';
import { Check, Crown, Eye, EyeOff, Play, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { hasWinner, isVotableCategory } from '../../lib/categoryKinds';
import { CategoryIcon } from '../../lib/icons';
import type { Category, Nominee } from '../../lib/types';
import Avatar from '../../components/ui/Avatar';
import WinnerReveal from '../../components/WinnerReveal';
import { useAdmin } from '../AdminData';
import { PageTitle, PanelCard, Toggle, errMsg, useConfirm, useToast } from '../ui';

export default function WinnersAdmin() {
  const { settings, categories: allCategories, nominees, winners, votesByNominee, votesByCategory, reload } = useAdmin();
  // Los moderadores reciben un agradecimiento en bloque: no tienen ganador.
  const categories = allCategories.filter(hasWinner);
  const toast = useToast();
  const confirm = useConfirm();
  const [saving, setSaving] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ category: Category; nominee: Nominee } | null>(null);

  const save = async (c: Category, values: { nominee_id?: string | null; revealed?: boolean }, okMsg: string) => {
    if (!supabase) return;
    const current = winners.find((w) => w.category_id === c.id);
    setSaving(c.id);
    const { error } = await supabase.from('winners').upsert(
      {
        category_id: c.id,
        nominee_id: values.nominee_id !== undefined ? values.nominee_id : current?.nominee_id ?? null,
        revealed: values.revealed !== undefined ? values.revealed : current?.revealed ?? false,
      },
      { onConflict: 'category_id' },
    );
    setSaving(null);
    if (error) return toast('error', errMsg(error));
    toast('ok', okMsg);
    await reload();
  };

  const choose = async (c: Category, n: Nominee | null) => {
    const current = winners.find((w) => w.category_id === c.id);
    if (current?.revealed && current.nominee_id !== (n?.id ?? null)) {
      const ok = await confirm({
        title: 'Cambiar ganador ya revelado',
        danger: true,
        confirmLabel: 'Cambiar',
        message: n
          ? 'Este premio ya es público. El nuevo ganador se mostrará inmediatamente en el sitio.'
          : 'Este premio ya es público. Al quitar el ganador, dejará de mostrarse en el sitio.',
      });
      if (!ok) return;
    }
    await save(c, { nominee_id: n?.id ?? null }, n ? `Ganador elegido: ${n.name}` : 'Ganador quitado.');
  };

  const setAllRevealed = async (revealed: boolean) => {
    if (!supabase) return;
    const ready = winners.filter((w) => w.nominee_id);
    if (!ready.length) return toast('error', 'Todavía no elegiste ningún ganador.');
    const ok = await confirm({
      title: revealed ? 'Revelar todos los ganadores' : 'Ocultar todos los ganadores',
      danger: revealed,
      confirmLabel: revealed ? 'Revelar todos' : 'Ocultar todos',
      message: revealed
        ? `Se publicarán ${ready.length} ganadores en el sitio al mismo tiempo.`
        : 'Los ganadores dejarán de mostrarse públicamente (podés volver a revelarlos).',
    });
    if (!ok) return;
    const { error } = await supabase.from('winners').update({ revealed }).not('nominee_id', 'is', null);
    if (error) return toast('error', errMsg(error));
    toast('ok', revealed ? 'Ganadores revelados.' : 'Ganadores ocultos.');
    await reload();
  };

  return (
    <>
      <PageTitle
        title="Ganadores"
        subtitle="Elegí manualmente al ganador de cada categoría. Los votos son una referencia: la decisión final es tuya. Publicá cada premio cuando quieras con «Revelar». La sección Ganadores aparece en la home recién cuando terminan las votaciones (interruptor general cerrado o todas las categorías votables cerradas)."
        actions={
          <>
            <button className="btn-subtle" onClick={() => void setAllRevealed(false)}>
              <EyeOff className="h-4 w-4" /> Ocultar todos
            </button>
            <button className="btn-gold" onClick={() => void setAllRevealed(true)}>
              <Eye className="h-4 w-4" /> Revelar todos
            </button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        {categories.map((c) => {
          const w = winners.find((x) => x.category_id === c.id);
          const voted = isVotableCategory(c);
          const inCat = nominees.filter((n) => n.category_id === c.id);
          const list = voted ? inCat.sort((a, b) => (votesByNominee.get(b.id) ?? 0) - (votesByNominee.get(a.id) ?? 0)) : inCat;
          const top = list.length ? votesByNominee.get(list[0].id) ?? 0 : 0;
          const total = votesByCategory.get(c.id) ?? 0;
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
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-sm">
                  <Crown className={`h-4 w-4 ${winner ? 'text-gold' : 'text-snow/30'}`} />
                  {winner ? (
                    <span>
                      Ganador: <strong className="text-gold">{winner.name}</strong>
                    </span>
                  ) : (
                    <span className="text-snow/50">Sin ganador elegido</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {winner && (
                    <button className="btn-subtle !px-3 !py-1.5 !text-[10px]" onClick={() => setPreview({ category: c, nominee: winner })} title="Ensayar la animación (no publica nada)">
                      <Play className="h-3.5 w-3.5" /> Ensayar
                    </button>
                  )}
                  <label className={`flex items-center gap-2 text-xs ${winner ? 'text-snow/70' : 'text-snow/30'}`}>
                    <Toggle
                      checked={!!w?.revealed && !!winner}
                      disabled={!winner || saving === c.id}
                      onChange={(v) => void save(c, { revealed: v }, v ? `¡${c.name} revelado en el sitio!` : 'Ganador oculto del sitio.')}
                      label="Revelar en el sitio"
                    />
                    {w?.revealed && winner ? 'Revelado' : 'Revelar'}
                  </label>
                </div>
              </div>

              <ul className="space-y-1.5">
                {list.map((n) => {
                  const v = votesByNominee.get(n.id) ?? 0;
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
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold">{n.name}</span>
                            {voted && top > 0 && v === top && (
                              <span className="chip border-neon/40 bg-neon/10 !px-1.5 !py-0.5 !text-[8px] text-neon">Más votado</span>
                            )}
                          </span>
                          <span className="text-xs text-snow/45">
                            {voted
                              ? `${v.toLocaleString('es-AR')} votos · ${total ? ((v / total) * 100).toFixed(1) : '0.0'}%`
                              : n.stat_value
                                ? `${n.stat_value}${c.stat_label ? ` ${c.stat_label}` : ''}`
                                : 'Sin votación · elección directa'}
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
