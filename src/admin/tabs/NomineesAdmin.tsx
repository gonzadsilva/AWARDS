import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Film, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CategoryIcon } from '../../lib/icons';
import type { Nominee } from '../../lib/types';
import Modal from '../../components/ui/Modal';
import Avatar from '../../components/ui/Avatar';
import { DemoBadge } from '../../components/ui/Bits';
import { useAdmin } from '../AdminData';
import NomineeForm, { emptyNominee, type NomineeDraft } from '../NomineeForm';
import { PageTitle, errMsg, useConfirm, useToast } from '../ui';
import { removeMediaIfUnused } from '../storage';

export default function NomineesAdmin() {
  const { categories, nominees, votesByNominee, reload } = useAdmin();
  const toast = useToast();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<string>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<NomineeDraft | null>(null);
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => {
    const query = q.trim().toLowerCase();
    return categories
      .filter((c) => filter === 'all' || c.id === filter)
      .map((c) => ({
        category: c,
        items: nominees.filter((n) => n.category_id === c.id && (!query || n.name.toLowerCase().includes(query))),
      }))
      .filter((g) => !query || g.items.length);
  }, [categories, nominees, filter, q]);

  const move = async (list: Nominee[], index: number, dir: -1 | 1) => {
    if (!supabase) return;
    const t = index + dir;
    if (t < 0 || t >= list.length) return;
    const order = [...list];
    [order[index], order[t]] = [order[t], order[index]];
    setBusy(true);
    const res = await Promise.all(
      order.map((n, i) => (n.sort_order !== i + 1 ? supabase!.from('nominees').update({ sort_order: i + 1 }).eq('id', n.id) : null)).filter(Boolean),
    );
    const err = res.find((r) => r?.error)?.error;
    if (err) toast('error', errMsg(err));
    await reload();
    setBusy(false);
  };

  const remove = async (n: Nominee) => {
    const votes = votesByNominee.get(n.id) ?? 0;
    const ok = await confirm({
      title: 'Eliminar nominado',
      danger: true,
      confirmLabel: 'Eliminar',
      typeToConfirm: votes > 0 ? 'ELIMINAR' : undefined,
      message: (
        <>
          ¿Eliminar a <strong>{n.name}</strong>?
          {votes > 0 && (
            <>
              {' '}
              Tiene <strong className="text-red-300">{votes} votos</strong> que también se borrarán.
            </>
          )}{' '}
          Esta acción no se puede deshacer.
        </>
      ),
    });
    if (!ok || !supabase) return;
    const { error } = await supabase.from('nominees').delete().eq('id', n.id);
    if (error) return toast('error', errMsg(error));
    await Promise.all([n.avatar_url, n.video_url, n.thumbnail_url].map((u) => removeMediaIfUnused(u, nominees, n.id)));
    toast('ok', 'Nominado eliminado.');
    await reload();
  };

  return (
    <>
      <PageTitle
        title="Nominados"
        subtitle="Agregá participantes, cargá sus avatares, estadísticas y videos, y asocialos a cada categoría."
        actions={
          <button
            className="btn-neon"
            disabled={!categories.length}
            onClick={() => setEditing(emptyNominee(filter !== 'all' ? filter : categories[0]?.id ?? ''))}
          >
            <Plus className="h-4 w-4" /> Agregar nominado
          </button>
        }
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <select className="input sm:max-w-xs" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por categoría">
          <option value="all">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-snow/30" />
          <input className="input pl-9" placeholder="Buscar por nombre…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="space-y-8">
        {groups.map(({ category, items }) => (
          <section key={category.id}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase">
                <CategoryIcon name={category.icon} className="h-4 w-4 text-neon" /> {category.name}
                <span className="text-xs font-normal text-snow/40">({items.length})</span>
              </h2>
              <button className="btn-subtle !px-3 !py-1.5 !text-[10px]" onClick={() => setEditing(emptyNominee(category.id))}>
                <Plus className="h-3.5 w-3.5" /> Agregar
              </button>
            </div>
            <div className="space-y-2">
              {items.map((n, i) => (
                <div key={n.id} className="card flex items-center gap-3 p-3">
                  <div className="flex flex-col">
                    <button className="p-0.5 text-snow/40 hover:text-neon disabled:opacity-20" disabled={busy || i === 0 || !!q} onClick={() => void move(items, i, -1)} aria-label="Subir">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      className="p-0.5 text-snow/40 hover:text-neon disabled:opacity-20"
                      disabled={busy || i === items.length - 1 || !!q}
                      onClick={() => void move(items, i, 1)}
                      aria-label="Bajar"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Avatar name={n.name} src={n.avatar_url} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold">{n.name}</p>
                      {n.is_demo && <DemoBadge />}
                      {n.video_url && (
                        <span className="chip border-neon/30 text-neon">
                          <Film className="h-3 w-3" /> {n.video_type}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-snow/40">
                      {[n.stat_value, n.description].filter(Boolean).join(' · ') || 'Sin descripción'}
                    </p>
                  </div>
                  <span className="hidden text-right text-xs text-snow/50 sm:block">
                    <strong className="text-snow">{(votesByNominee.get(n.id) ?? 0).toLocaleString('es-AR')}</strong> votos
                  </span>
                  <div className="flex gap-1.5">
                    <button className="btn-subtle !p-2" title="Editar" onClick={() => setEditing({ ...n })} aria-label="Editar">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="btn-subtle !p-2"
                      title="Duplicar en otra categoría"
                      aria-label="Duplicar en otra categoría"
                      onClick={() => {
                        const { id: _omit, ...rest } = n;
                        void _omit;
                        setEditing({ ...rest, is_demo: false });
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button className="btn-danger !p-2" title="Eliminar" onClick={() => void remove(n)} aria-label="Eliminar">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {!items.length && <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-snow/40">Sin nominados todavía.</p>}
            </div>
          </section>
        ))}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar nominado' : 'Nuevo nominado'} size="lg">
        {editing && <NomineeForm initial={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
