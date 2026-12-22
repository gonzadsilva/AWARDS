import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CATEGORY_ICONS, CategoryIcon } from '../../lib/icons';
import type { Category, CategoryKind } from '../../lib/types';
import { isVotableCategory, KIND_INFO, KIND_ORDER } from '../../lib/categoryKinds';
import Modal from '../../components/ui/Modal';
import { useAdmin } from '../AdminData';
import { Field, PageTitle, Toggle, errMsg, slugify, useConfirm, useToast } from '../ui';

type Draft = Omit<Category, 'id' | 'sort_order'> & { id?: string };

const EMPTY: Draft = {
  slug: '',
  name: '',
  description: '',
  icon: 'Trophy',
  kind: 'community',
  stat_label: '',
  is_active: true,
  voting_open: true,
};

function CategoryForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const { categories, reload } = useAdmin();
  const toast = useToast();
  const [d, setD] = useState<Draft>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const errs: Record<string, string> = {};
    const name = d.name.trim();
    const slug = slugify(d.slug || name);
    if (name.length < 2) errs.name = 'El nombre debe tener al menos 2 caracteres.';
    if (name.length > 120) errs.name = 'Máximo 120 caracteres.';
    if (!slug) errs.slug = 'Identificador inválido.';
    if (categories.some((c) => c.slug === slug && c.id !== d.id)) errs.slug = 'Ya existe otra categoría con este identificador.';
    if (d.description.length > 400) errs.description = 'Máximo 400 caracteres.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    const payload = {
      name,
      slug,
      description: d.description.trim(),
      icon: d.icon,
      kind: d.kind,
      stat_label: d.kind === 'community' ? d.stat_label?.trim() || null : null,
      is_active: d.is_active,
      voting_open: d.voting_open,
    };
    try {
      if (d.id) {
        const { error } = await supabase.from('categories').update(payload).eq('id', d.id);
        if (error) throw error;
      } else {
        const sort_order = Math.max(0, ...categories.map((c) => c.sort_order)) + 1;
        const { error } = await supabase.from('categories').insert({ ...payload, sort_order });
        if (error) throw error;
      }
      toast('ok', d.id ? 'Categoría actualizada.' : 'Categoría creada.');
      await reload();
      onClose();
    } catch (e) {
      toast('error', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      <Field label="Nombre" error={errors.name}>
        <input
          className="input"
          value={d.name}
          maxLength={120}
          onChange={(e) => {
            set('name', e.target.value);
            if (!slugTouched) set('slug', slugify(e.target.value));
          }}
          autoFocus
        />
      </Field>
      <Field label="Identificador en la URL (slug)" error={errors.slug} hint={`/categoria/${d.slug || '…'}`}>
        <input
          className="input"
          value={d.slug}
          onChange={(e) => {
            setSlugTouched(true);
            set('slug', slugify(e.target.value));
          }}
        />
      </Field>
      <Field label="Descripción breve" error={errors.description} hint={`${d.description.length}/400`}>
        <textarea className="input min-h-[90px]" maxLength={400} value={d.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <Field label="Tipo de categoría">
        <div className="grid grid-cols-2 gap-2">
          {KIND_ORDER.map((k) => [k, KIND_INFO[k].group, KIND_INFO[k].adminHint] as [CategoryKind, string, string]).map(([k, l, s]) => (
            <button
              key={k}
              type="button"
              onClick={() => set('kind', k)}
              className={`rounded-xl border p-3 text-left transition ${d.kind === k ? 'border-neon bg-neon/10' : 'border-white/10 hover:border-white/25'}`}
            >
              <p className="text-sm font-semibold">{l}</p>
              <p className="mt-0.5 text-xs text-snow/45">{s}</p>
            </button>
          ))}
        </div>
      </Field>
      {d.kind === 'community' && (
        <Field label="Nombre de la estadística (opcional)" hint="Ej.: Kicks donados, Horas vistas. Se muestra debajo del dato de cada nominado.">
          <input className="input" maxLength={60} value={d.stat_label ?? ''} onChange={(e) => set('stat_label', e.target.value)} />
        </Field>
      )}
      <Field label="Ícono">
        <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
          {Object.keys(CATEGORY_ICONS).map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              onClick={() => set('icon', name)}
              className={`grid aspect-square place-items-center rounded-lg border transition ${
                d.icon === name ? 'border-neon bg-neon/15 text-neon' : 'border-white/5 text-snow/60 hover:border-white/20 hover:text-snow'
              }`}
            >
              <CategoryIcon name={name} className="h-4 w-4" />
            </button>
          ))}
        </div>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
          <span className="text-sm">Visible en el sitio</span>
          <Toggle checked={d.is_active} onChange={(v) => set('is_active', v)} />
        </label>
        {isVotableCategory(d) ? (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
            <span className="text-sm">Votación abierta</span>
            <Toggle checked={d.voting_open} onChange={(v) => set('voting_open', v)} />
          </label>
        ) : (
          <p className="rounded-xl border border-white/10 p-3 text-xs text-snow/50">
            {d.kind === 'mods'
              ? 'Agradecimiento a los moderadores: no se vota ni tiene ganador. Se muestran todos juntos.'
              : 'Los datos de la comunidad no se votan: el ganador lo elegís vos en “Ganadores”, con el dato.'}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-white/5 pt-5">
        <button type="button" className="btn-subtle" onClick={onClose} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn-neon" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}

export default function CategoriesAdmin() {
  const { categories, nominees, votesByCategory, reload } = useAdmin();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = async (id: string, values: Partial<Category>, okMsg?: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('categories').update(values).eq('id', id);
    if (error) toast('error', errMsg(error));
    else {
      if (okMsg) toast('ok', okMsg);
      await reload();
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!supabase) return;
    const target = index + dir;
    if (target < 0 || target >= categories.length) return;
    const order = [...categories];
    [order[index], order[target]] = [order[target], order[index]];
    setBusy(true);
    const updates = order
      .map((c, i) => ({ id: c.id, sort_order: i + 1, changed: c.sort_order !== i + 1 }))
      .filter((u) => u.changed);
    const res = await Promise.all(updates.map((u) => supabase!.from('categories').update({ sort_order: u.sort_order }).eq('id', u.id)));
    const err = res.find((r) => r.error)?.error;
    if (err) toast('error', errMsg(err));
    await reload();
    setBusy(false);
  };

  const remove = async (c: Category) => {
    const count = nominees.filter((n) => n.category_id === c.id).length;
    const votes = votesByCategory.get(c.id) ?? 0;
    const ok = await confirm({
      title: 'Eliminar categoría',
      danger: true,
      confirmLabel: 'Eliminar',
      typeToConfirm: votes > 0 ? 'ELIMINAR' : undefined,
      message: (
        <>
          Vas a eliminar <strong>{c.name}</strong> junto con sus <strong>{count} nominados</strong>
          {votes > 0 && (
            <>
              {' '}
              y <strong className="text-red-300">{votes} votos registrados</strong>
            </>
          )}
          . Esta acción no se puede deshacer. Si solo querés ocultarla, desactivá "Visible".
        </>
      ),
    });
    if (!ok || !supabase) return;
    const { error } = await supabase.from('categories').delete().eq('id', c.id);
    if (error) toast('error', errMsg(error));
    else {
      toast('ok', 'Categoría eliminada.');
      await reload();
    }
  };

  return (
    <>
      <PageTitle
        title="Categorías"
        subtitle="Creá, editá, ordená, ocultá o eliminá categorías. Los cambios se reflejan al instante en el sitio."
        actions={
          <button className="btn-neon" onClick={() => setEditing({ ...EMPTY })}>
            <Plus className="h-4 w-4" /> Nueva categoría
          </button>
        }
      />

      <div className="space-y-2">
        {categories.map((c, i) => (
          <div key={c.id} className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center ${!c.is_active ? 'opacity-60' : ''}`}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex flex-col">
                <button className="p-1 text-snow/40 hover:text-neon disabled:opacity-20" disabled={busy || i === 0} onClick={() => void move(i, -1)} aria-label="Subir">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  className="p-1 text-snow/40 hover:text-neon disabled:opacity-20"
                  disabled={busy || i === categories.length - 1}
                  onClick={() => void move(i, 1)}
                  aria-label="Bajar"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
              <span className="w-6 text-center font-display text-xs font-bold text-snow/40">{String(i + 1).padStart(2, '0')}</span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon/10 text-neon">
                <CategoryIcon name={c.icon} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="text-xs text-snow/40">
                  {KIND_INFO[c.kind].short} · {nominees.filter((n) => n.category_id === c.id).length} {c.kind === 'mods' ? 'moderadores' : 'nominados'} ·{' '}
                  {isVotableCategory(c) ? `${(votesByCategory.get(c.id) ?? 0).toLocaleString('es-AR')} votos` : 'sin votación'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 pl-12 sm:pl-0">
              <label className="flex items-center gap-2 text-xs text-snow/60">
                <Toggle checked={c.is_active} onChange={(v) => void patch(c.id, { is_active: v }, v ? 'Categoría visible.' : 'Categoría oculta.')} label="Visible" />
                Visible
              </label>
              {isVotableCategory(c) && (
                <label className="flex items-center gap-2 text-xs text-snow/60">
                  <Toggle
                    checked={c.voting_open}
                    onChange={(v) => void patch(c.id, { voting_open: v }, v ? 'Votación abierta.' : 'Votación cerrada.')}
                    label="Votación"
                  />
                  Votación
                </label>
              )}
              <button className="btn-subtle !p-2.5" onClick={() => setEditing({ ...c, stat_label: c.stat_label ?? '' })} aria-label="Editar">
                <Pencil className="h-4 w-4" />
              </button>
              <button className="btn-danger !p-2.5" onClick={() => void remove(c)} aria-label="Eliminar">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {!categories.length && <p className="card p-10 text-center text-sm text-snow/50">No hay categorías. Creá la primera.</p>}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar categoría' : 'Nueva categoría'} size="lg">
        {editing && <CategoryForm initial={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
