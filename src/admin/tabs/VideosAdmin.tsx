import { useState } from 'react';
import { Film, Plus, Trash2, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Nominee } from '../../lib/types';
import Modal from '../../components/ui/Modal';
import VideoPlayer from '../../components/VideoPlayer';
import { DemoBadge } from '../../components/ui/Bits';
import { useAdmin } from '../AdminData';
import NomineeForm, { emptyNominee, type NomineeDraft } from '../NomineeForm';
import { PageTitle, errMsg, useConfirm, useToast } from '../ui';
import { removeMediaIfUnused } from '../storage';

const TYPE_LABEL = { mp4: 'MP4', youtube: 'YouTube', twitch: 'Twitch Clip' } as const;

export default function VideosAdmin() {
  const { categories, nominees, reload } = useAdmin();
  const toast = useToast();
  const confirm = useConfirm();
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [editing, setEditing] = useState<{ draft: NomineeDraft; focusVideo: boolean } | null>(null);

  const clipCats = categories.filter((c) => c.kind === 'clip');
  const otherWithVideo = categories.filter((c) => c.kind !== 'clip');
  const sections = [
    ...clipCats.map((c) => ({ category: c, items: nominees.filter((n) => n.category_id === c.id) })),
    ...otherWithVideo
      .map((c) => ({ category: c, items: nominees.filter((n) => n.category_id === c.id && n.video_url) }))
      .filter((s) => s.items.length),
  ].map((s) => ({ ...s, items: onlyMissing ? s.items.filter((n) => !n.video_url) : s.items }));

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
        subtitle="Cargá un MP4, pegá un link de YouTube o de un Twitch Clip. El tipo se detecta solo al pegar el link."
        actions={
          <>
            <label className="btn-subtle cursor-pointer">
              <input type="checkbox" className="accent-[#39FF14]" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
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

      <div className="space-y-10">
        {sections.map(({ category, items }) => (
          <section key={category.id}>
            <h2 className="mb-4 flex items-center gap-2 font-display text-sm font-bold uppercase">
              <Film className="h-4 w-4 text-neon" /> {category.name}
            </h2>
            {items.length ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((n) => (
                  <div key={n.id} className="card overflow-hidden p-3">
                    <VideoPlayer type={n.video_type} url={n.video_url} thumbnail={n.thumbnail_url} title={n.name} isDemo={n.is_demo} />
                    <div className="mt-3 flex items-start justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{n.name}</p>
                        <p className="text-xs text-snow/45">{n.video_type ? TYPE_LABEL[n.video_type] : 'Sin video'}</p>
                      </div>
                      {n.is_demo && <DemoBadge />}
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                      <button className="btn-ghost !py-2 !text-[10px]" onClick={() => setEditing({ draft: { ...n }, focusVideo: true })}>
                        <Upload className="h-3.5 w-3.5" /> {n.video_url ? 'Cambiar video' : 'Cargar video'}
                      </button>
                      {n.video_url && (
                        <button className="btn-danger !p-2" onClick={() => void removeVideo(n)} aria-label="Quitar video">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-snow/40">
                {onlyMissing ? 'Todos tienen video. 🎉' : 'Sin clips en esta categoría.'}
              </p>
            )}
          </section>
        ))}
        {!sections.length && <p className="card p-10 text-center text-sm text-snow/50">No hay categorías de clips.</p>}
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
