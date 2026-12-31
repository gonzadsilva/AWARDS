import { useEffect, useState } from 'react';
import { Film, ImageIcon, Loader2, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Nominee } from '../../lib/types';
import Modal from '../../components/ui/Modal';
import VideoPlayer from '../../components/VideoPlayer';
import Avatar from '../../components/ui/Avatar';
import { DemoBadge } from '../../components/ui/Bits';
import { useAdmin } from '../AdminData';
import NomineeForm, { emptyNominee, type NomineeDraft } from '../NomineeForm';
import { PageTitle, errMsg, useConfirm, useToast } from '../ui';
import { removeMediaIfUnused } from '../storage';
import { generateNomineeThumbnail, isAutoThumbnail } from '../thumbnails';

const TYPE_LABEL = { mp4: 'MP4', youtube: 'YouTube', twitch: 'Twitch Clip' } as const;

export default function VideosAdmin() {
  const { categories, nominees, reload } = useAdmin();
  const toast = useToast();
  const confirm = useConfirm();
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [editing, setEditing] = useState<{ draft: NomineeDraft; focusVideo: boolean } | null>(null);
  const [gen, setGen] = useState<{ done: number; total: number; current: string } | null>(null);
  const [genErrors, setGenErrors] = useState<string[]>([]);
  // Mientras se generan, si la pestaña queda oculta el navegador frena los videos: se avisa.
  const [tabHidden, setTabHidden] = useState(false);
  useEffect(() => {
    if (!gen) return;
    const on = () => setTabHidden(document.hidden);
    on();
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [gen]);

  // Videos subidos como archivo (MP4): a esos se les puede sacar un cuadro como miniatura.
  // (Los de YouTube ya traen la suya; los de Twitch no se pueden leer desde acá.)
  const mp4 = nominees.filter((n) => n.video_type === 'mp4' && n.video_url);
  const missingThumbs = mp4.filter((n) => !n.thumbnail_url);

  const runThumbnails = async (list: Nominee[]) => {
    const failed: string[] = [];
    setGenErrors([]);
    for (const [i, n] of list.entries()) {
      setGen({ done: i, total: list.length, current: n.name });
      try {
        const url = await generateNomineeThumbnail(n);
        if (n.thumbnail_url && n.thumbnail_url !== url) await removeMediaIfUnused(n.thumbnail_url, nominees, n.id);
      } catch (e) {
        failed.push(`${n.name}: ${(e as Error).message}`);
      }
    }
    setGen(null);
    setGenErrors(failed);
    await reload();
    const ok = list.length - failed.length;
    if (failed.length) toast('error', ok ? `Se generaron ${ok} miniaturas; fallaron ${failed.length}.` : 'No se pudo generar la miniatura.');
    else toast('ok', ok === 1 ? 'Miniatura generada.' : `Se generaron ${ok} miniaturas.`);
  };

  const regenerate = async (n: Nominee) => {
    if (n.thumbnail_url && !isAutoThumbnail(n.thumbnail_url)) {
      const ok = await confirm({
        title: 'Reemplazar miniatura',
        confirmLabel: 'Reemplazar',
        message: (
          <>
            <strong>{n.name}</strong> ya tiene una miniatura cargada a mano. ¿Reemplazarla por un cuadro del video?
          </>
        ),
      });
      if (!ok) return;
    }
    await runThumbnails([n]);
  };

  const clipCats = categories.filter((c) => c.kind === 'clip');
  const sections = clipCats
    .map((c) => ({ category: c, items: nominees.filter((n) => n.category_id === c.id) }))
    .map((s) => ({ ...s, items: onlyMissing ? s.items.filter((n) => !n.video_url) : s.items }));
  // Ternas que no son de clips: el clip es opcional (si un nominado tiene uno, se ve en su ficha y en la presentación).
  const optional = categories
    .filter((c) => c.kind !== 'clip' && c.kind !== 'mods')
    .map((c) => ({ category: c, items: nominees.filter((n) => n.category_id === c.id) }))
    .filter((s) => s.items.length);

  const videoCard = (n: Nominee) => (
    <div key={n.id} className="card overflow-hidden p-3">
      <VideoPlayer type={n.video_type} url={n.video_url} thumbnail={n.thumbnail_url} title={n.name} isDemo={n.is_demo} />
      <div className="mt-3 flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="truncate font-semibold">{n.name}</p>
          <p className="text-xs text-snow/45">{n.video_type ? TYPE_LABEL[n.video_type] : 'Sin video'}</p>
        </div>
        {n.is_demo && <DemoBadge />}
      </div>
      <div className={`mt-3 grid gap-2 ${n.video_type === 'mp4' && n.video_url ? 'grid-cols-[1fr_auto_auto]' : 'grid-cols-[1fr_auto]'}`}>
        <button className="btn-ghost !py-2 !text-[10px]" onClick={() => setEditing({ draft: { ...n }, focusVideo: true })}>
          <Upload className="h-3.5 w-3.5" /> {n.video_url ? 'Cambiar video' : 'Cargar video'}
        </button>
        {n.video_type === 'mp4' && n.video_url && (
          <button
            className="btn-subtle !p-2"
            onClick={() => void regenerate(n)}
            disabled={!!gen}
            aria-label={n.thumbnail_url ? 'Generar otra miniatura desde el video' : 'Generar miniatura desde el video'}
            title={n.thumbnail_url ? 'Generar otra miniatura desde el video' : 'Generar miniatura desde el video'}
          >
            {gen?.current === n.name ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
          </button>
        )}
        {n.video_url && (
          <button className="btn-danger !p-2" onClick={() => void removeVideo(n)} aria-label="Quitar video">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  const removeVideo = async (n: Nominee) => {
    const ok = await confirm({
      title: 'Quitar video',
      danger: true,
      confirmLabel: 'Quitar',
      message: (
        <>
          ¿Quitar el video de <strong>{n.name}</strong>? Si el archivo fue subido al sitio, también se elimina del almacenamiento.
        </>
      ),
    });
    if (!ok || !supabase) return;
    const { error } = await supabase.from('nominees').update({ video_type: null, video_url: null, thumbnail_url: null }).eq('id', n.id);
    if (error) return toast('error', errMsg(error));
    await Promise.all([removeMediaIfUnused(n.video_url, nominees, n.id), removeMediaIfUnused(n.thumbnail_url, nominees, n.id)]);
    toast('ok', 'Video eliminado.');
    await reload();
  };

  return (
    <>
      <PageTitle
        title="Videos"
        subtitle="Cargá un MP4, pegá un link de YouTube o de un Twitch Clip. El tipo se detecta solo al pegar el link. Las ternas que no son de clips también pueden tener uno (abajo)."
        actions={
          <>
            <label className="btn-subtle cursor-pointer">
              <input type="checkbox" className="accent-[#519A5E]" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
              Solo sin video
            </label>
            {clipCats[0] && (
              <button className="btn-neon" onClick={() => setEditing({ draft: emptyNominee(clipCats[0].id), focusVideo: false })}>
                <Plus className="h-4 w-4" /> Nuevo clip
              </button>
            )}
          </>
        }
      />

      {mp4.length > 0 && (
        <div className="card mb-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-display text-sm font-bold uppercase">
              <ImageIcon className="h-4 w-4 text-neon" /> Miniaturas de los clips
            </p>
            <p className="mt-1 text-sm text-snow/55">
              {gen
                ? `Generando ${gen.done + 1} de ${gen.total} · ${gen.current}${tabHidden ? ' · En pausa hasta que vuelvas a esta pestaña' : ' · No cambies de pestaña hasta que termine'}`
                : missingThumbs.length
                  ? `${missingThumbs.length} ${missingThumbs.length === 1 ? 'video MP4 no tiene' : 'videos MP4 no tienen'} miniatura. Se saca un cuadro de cada clip y se usa en el home, en la terna y en la presentación.`
                  : 'Todos los videos MP4 tienen miniatura. Para cambiar una, usá el botón de imagen de cada video.'}
            </p>
            {gen && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-neon transition-all duration-500" style={{ width: `${(gen.done / gen.total) * 100}%` }} />
              </div>
            )}
            {genErrors.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-red-300">
                {genErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
          {missingThumbs.length > 0 && (
            <button className="btn-neon shrink-0" disabled={!!gen} onClick={() => void runThumbnails(missingThumbs)}>
              {gen ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {gen ? 'Generando…' : `Generar ${missingThumbs.length} ${missingThumbs.length === 1 ? 'miniatura' : 'miniaturas'}`}
            </button>
          )}
        </div>
      )}

      <div className="space-y-10">
        {sections.map(({ category, items }) => (
          <section key={category.id}>
            <h2 className="mb-4 flex items-center gap-2 font-display text-sm font-bold uppercase">
              <Film className="h-4 w-4 text-neon" /> {category.name}
            </h2>
            {items.length ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map(videoCard)}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-snow/40">
                {onlyMissing ? 'Todos tienen video. 🎉' : 'Sin clips en esta categoría.'}
              </p>
            )}
          </section>
        ))}
        {!sections.length && <p className="card p-10 text-center text-sm text-snow/50">No hay categorías de clips.</p>}

        {optional.length > 0 && (
          <section className="border-t border-white/5 pt-8">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase">
              <Film className="h-4 w-4 text-neon" /> Clips en otras ternas (opcional)
            </h2>
            <p className="mb-5 mt-1 text-sm text-snow/50">
              Si un nominado de una terna que no es de clips tiene un clip, cargalo acá: se ve en su ficha de la terna y en la presentación.
            </p>
            <div className="space-y-8">
              {optional.map(({ category, items }) => {
                const withVideo = items.filter((n) => n.video_url);
                const without = items.filter((n) => !n.video_url);
                return (
                  <div key={category.id}>
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-snow/60">{category.name}</p>
                    {withVideo.length > 0 && <div className="mb-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{withVideo.map(videoCard)}</div>}
                    {without.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {without.map((n) => (
                          <div key={n.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                            <Avatar name={n.name} src={n.avatar_url} size="sm" />
                            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{n.name}</p>
                            <button className="btn-ghost shrink-0 !px-3 !py-1.5 !text-[10px]" onClick={() => setEditing({ draft: { ...n }, focusVideo: true })}>
                              <Plus className="h-3.5 w-3.5" /> Clip
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.focusVideo ? `Video · ${editing.draft.name}` : 'Nuevo clip'}
        size="lg"
      >
        {editing && <NomineeForm initial={editing.draft} focusVideo={editing.focusVideo} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
