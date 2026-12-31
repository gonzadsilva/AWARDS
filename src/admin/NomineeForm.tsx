import { useRef, useState, type FormEvent } from 'react';
import { AtSign, Film, ImageIcon, Loader2, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Nominee, VideoType } from '../lib/types';
import { detectVideoType, validateVideo } from '../lib/video';
import VideoPlayer from '../components/VideoPlayer';
import TweetEmbed from '../components/TweetEmbed';
import { normalizeTweetUrl, validateTweetUrl } from '../lib/tweet';
import { useAdmin } from './AdminData';
import { Field, ImageInput, Toggle, errMsg, useToast } from './ui';
import { removeMediaIfUnused, uploadMedia, validateFile, MAX_VIDEO_MB } from './storage';
import { isAutoThumbnail, makeThumbnail } from './thumbnails';

export type NomineeDraft = Omit<Nominee, 'id' | 'sort_order'> & { id?: string };

export function emptyNominee(categoryId: string): NomineeDraft {
  return {
    category_id: categoryId,
    name: '',
    description: '',
    avatar_url: null,
    stat_value: null,
    video_type: null,
    video_url: null,
    thumbnail_url: null,
    is_demo: false,
  };
}

const VIDEO_OPTIONS: Array<[VideoType | 'none', string]> = [
  ['none', 'Sin video'],
  ['mp4', 'Archivo MP4'],
  ['youtube', 'YouTube'],
  ['twitch', 'Twitch Clip'],
];

export function VideoFields({
  type,
  url,
  thumbnail,
  onChange,
  error,
}: {
  type: VideoType | null;
  url: string;
  thumbnail: string;
  onChange: (v: { video_type?: VideoType | null; video_url?: string; thumbnail_url?: string }) => void;
  error?: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [thumbBusy, setThumbBusy] = useState(false);
  const [thumbErr, setThumbErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Saca un cuadro del video y lo usa como miniatura (del archivo recién elegido o del video ya cargado). */
  const autoThumb = async (src: string | File) => {
    setThumbErr(null);
    setThumbBusy(true);
    try {
      onChange({ thumbnail_url: await makeThumbnail(src) });
    } catch (e) {
      setThumbErr(`No se pudo generar la miniatura: ${(e as Error).message}`);
    } finally {
      setThumbBusy(false);
    }
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    const v = validateFile(f, 'video');
    if (v) return setUploadErr(v);
    setUploadErr(null);
    setBusy(true);
    try {
      const publicUrl = await uploadMedia(f, 'videos');
      onChange({ video_type: 'mp4', video_url: publicUrl });
      // Sin miniatura (o con una automática del video anterior): se genera sola con un cuadro del clip.
      if (!thumbnail || isAutoThumbnail(thumbnail)) void autoThumb(f);
    } catch (e) {
      setUploadErr((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-neon/15 bg-neon/[0.03] p-4">
      <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-neon">
        <Film className="h-4 w-4" /> Video
      </p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {VIDEO_OPTIONS.map(([k, l]) => {
          const active = (type ?? 'none') === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onChange({ video_type: k === 'none' ? null : k, video_url: k === 'none' ? '' : type === k ? url : '' })}
              className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                active ? 'border-neon bg-neon/15 text-neon' : 'border-white/10 text-snow/60 hover:border-white/25'
              }`}
            >
              {l}
            </button>
          );
        })}
      </div>

      {type && (
        <>
          <Field
            label={type === 'mp4' ? 'URL del MP4' : type === 'youtube' ? 'Link de YouTube' : 'Link del Twitch Clip'}
            error={error ?? uploadErr}
            hint={
              type === 'mp4'
                ? `Subí un archivo (máx. ${MAX_VIDEO_MB} MB) o pegá una URL https://…mp4`
                : type === 'youtube'
                  ? 'Ej.: https://youtu.be/XXXXXXXXXXX o https://www.youtube.com/shorts/XXXXXXXXXXX'
                  : 'Ej.: https://clips.twitch.tv/NombreDelClip o https://www.twitch.tv/canal/clip/NombreDelClip'
            }
          >
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="https://…"
                value={url}
                onChange={(e) => {
                  const v = e.target.value;
                  const detected = detectVideoType(v);
                  onChange({ video_url: v, ...(detected && detected !== type ? { video_type: detected } : {}) });
                }}
              />
              {type === 'mp4' && (
                <>
                  <button type="button" className="btn-ghost shrink-0 !px-3" disabled={busy} onClick={() => fileRef.current?.click()}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    <span className="hidden sm:inline">{busy ? 'Subiendo…' : 'Subir'}</span>
                  </button>
                  <input ref={fileRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
                </>
              )}
            </div>
          </Field>
          <ImageInput
            label="Miniatura (opcional)"
            folder="thumbnails"
            value={thumbnail}
            onChange={(v) => onChange({ thumbnail_url: v })}
          />
          {type === 'mp4' && url && !validateVideo(type, url) && (
            <div className="-mt-2 flex flex-wrap items-center gap-2">
              <button type="button" className="btn-subtle !px-3 !py-1.5 !text-[11px]" disabled={thumbBusy || busy} onClick={() => void autoThumb(url)}>
                {thumbBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
                {thumbBusy ? 'Generando miniatura…' : thumbnail ? 'Generar otra desde el video' : 'Generar desde el video'}
              </button>
              <span className="text-xs text-snow/40">Saca un cuadro del propio clip.</span>
              {thumbErr && <p className="w-full text-xs text-red-300">{thumbErr}</p>}
            </div>
          )}
          {type === 'youtube' && !thumbnail && <p className="-mt-2 text-xs text-snow/40">Si no cargás miniatura, se usa automáticamente la de YouTube.</p>}
          {url && !validateVideo(type, url) && (
            <div>
              <p className="label">Vista previa</p>
              <VideoPlayer key={`${type}-${url}`} type={type} url={url} thumbnail={thumbnail || null} title="Vista previa" />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function NomineeForm({ initial, onClose, focusVideo }: { initial: NomineeDraft; onClose: () => void; focusVideo?: boolean }) {
  const { categories, nominees, reload } = useAdmin();
  const toast = useToast();
  const [d, setD] = useState<NomineeDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const category = categories.find((c) => c.id === d.category_id);
  const set = <K extends keyof NomineeDraft>(k: K, v: NomineeDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const errs: Record<string, string> = {};
    const name = d.name.trim();
    if (!d.category_id) errs.category = 'Elegí una categoría.';
    if (!name) errs.name = 'El nombre es obligatorio.';
    if (name.length > 80) errs.name = 'Máximo 80 caracteres.';
    if (d.description.length > 500) errs.description = 'Máximo 500 caracteres.';
    const tweetErr = validateTweetUrl(d.tweet_url ?? '');
    if (tweetErr) errs.tweet = tweetErr;
    if (d.video_type) {
      const v = validateVideo(d.video_type, d.video_url ?? '');
      if (v) errs.video = v;
    }
    for (const [k, v] of [
      ['avatar', d.avatar_url],
      ['thumbnail', d.thumbnail_url],
    ] as const) {
      if (v && !/^https?:\/\//i.test(v)) errs[k] = 'La URL debe empezar con https://';
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast('error', 'Revisá los campos marcados.');
      return;
    }

    setBusy(true);
    const payload = {
      category_id: d.category_id,
      name,
      description: d.description.trim(),
      avatar_url: d.avatar_url?.trim() || null,
      stat_value: category?.kind === 'community' ? d.stat_value?.trim() || null : null,
      video_type: d.video_type && d.video_url?.trim() ? d.video_type : null,
      video_url: d.video_type && d.video_url?.trim() ? d.video_url.trim() : null,
      thumbnail_url: d.thumbnail_url?.trim() || null,
      is_demo: d.is_demo,
      // El tweet solo se envía si hay uno o si la base ya tiene la columna
      // (así el formulario sigue andando antes de ejecutar 08_detalles_y_tweets.sql).
      ...(d.tweet_url?.trim() || initial.tweet_url !== undefined ? { tweet_url: normalizeTweetUrl(d.tweet_url ?? '') } : {}),
    };
    try {
      if (d.id) {
        const prev = nominees.find((n) => n.id === d.id);
        const { error } = await supabase.from('nominees').update(payload).eq('id', d.id);
        if (error) throw error;
        // Limpia archivos reemplazados en nuestro storage.
        if (prev) {
          if (prev.video_url !== payload.video_url) void removeMediaIfUnused(prev.video_url, nominees, prev.id);
          if (prev.avatar_url !== payload.avatar_url) void removeMediaIfUnused(prev.avatar_url, nominees, prev.id);
          if (prev.thumbnail_url !== payload.thumbnail_url) void removeMediaIfUnused(prev.thumbnail_url, nominees, prev.id);
        }
      } else {
        const sort_order = Math.max(0, ...nominees.filter((n) => n.category_id === d.category_id).map((n) => n.sort_order)) + 1;
        const { error } = await supabase.from('nominees').insert({ ...payload, sort_order });
        if (error) throw error;
      }
      toast('ok', d.id ? 'Nominado actualizado.' : 'Nominado agregado.');
      await reload();
      onClose();
    } catch (e) {
      toast('error', /tweet_url/i.test(errMsg(e)) ? 'Para guardar tweets, ejecutá supabase/08_detalles_y_tweets.sql en Supabase.' : /nominee_id, category_id|foreign key/i.test(errMsg(e)) ? 'No se puede mover: este nominado ya tiene votos en su categoría actual.' : errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      {!focusVideo && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoría" error={errors.category}>
              <select className="input" value={d.category_id} onChange={(e) => set('category_id', e.target.value)}>
                <option value="">Elegí…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nombre o usuario" error={errors.name}>
              <input className="input" maxLength={80} value={d.name} onChange={(e) => set('name', e.target.value)} autoFocus />
            </Field>
          </div>
          {category?.kind === 'community' && (
            <Field label={category.stat_label ? `Estadística: ${category.stat_label}` : 'Estadística (opcional)'} hint="Ej.: 1.250 · 340 h · 12.000 mensajes. Se muestra recién al anunciar el ganador.">
              <input className="input" maxLength={40} value={d.stat_value ?? ''} onChange={(e) => set('stat_value', e.target.value)} />
            </Field>
          )}
          <Field
            label="Descripción (opcional)"
            error={errors.description}
            hint={`Ideal para la estadística con la que compite: se muestra recién cuando se anuncia el ganador de la terna. ${d.description.length}/500`}
          >
            <textarea className="input min-h-[80px]" maxLength={500} value={d.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
          {category && category.kind !== 'clip' && category.kind !== 'mods' && (
            <div className="space-y-3 rounded-2xl border border-neon/15 bg-neon/[0.03] p-4">
              <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-neon">
                <AtSign className="h-4 w-4" /> Tweet (opcional)
              </p>
              <Field
                label="Link del tweet"
                error={errors.tweet}
                hint="Ej.: https://x.com/usuario/status/1234567890. Se muestra en la presentación y, en la página, al anunciar la terna."
              >
                <input className="input" placeholder="https://x.com/…/status/…" value={d.tweet_url ?? ''} onChange={(e) => set('tweet_url', e.target.value)} />
              </Field>
              {d.tweet_url && !validateTweetUrl(d.tweet_url) && (
                <div>
                  <p className="label">Vista previa</p>
                  <TweetEmbed key={d.tweet_url} url={d.tweet_url} />
                </div>
              )}
            </div>
          )}
          <ImageInput label="Avatar / foto de perfil" folder="avatars" round value={d.avatar_url ?? ''} onChange={(v) => set('avatar_url', v)} />
          {errors.avatar && <p className="-mt-3 text-xs text-red-300">{errors.avatar}</p>}
        </>
      )}

      <VideoFields
        type={d.video_type}
        url={d.video_url ?? ''}
        thumbnail={d.thumbnail_url ?? ''}
        error={errors.video}
        onChange={(v) => setD((p) => ({ ...p, ...v }))}
      />

      {(d.is_demo || initial.is_demo) && (
        <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3">
          <span className="text-sm text-amber-200">
            Contenido de demostración
            <span className="block text-xs text-amber-200/60">Desactivalo cuando cargues los datos reales: se quita la etiqueta "DEMO".</span>
          </span>
          <Toggle checked={d.is_demo} onChange={(v) => set('is_demo', v)} />
        </label>
      )}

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
