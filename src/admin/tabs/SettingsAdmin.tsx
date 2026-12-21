import { useEffect, useState, type FormEvent } from 'react';
import { FlaskConical, Save } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { EventSettings, Socials } from '../../lib/types';
import { useAdmin } from '../AdminData';
import { Field, ImageInput, PageTitle, PanelCard, Toggle, errMsg, useConfirm, useToast } from '../ui';

const SOCIAL_FIELDS: Array<[keyof Socials, string, string]> = [
  ['kick', 'Kick', 'https://kick.com/…'],
  ['twitch', 'Twitch', 'https://twitch.tv/…'],
  ['youtube', 'YouTube', 'https://youtube.com/@…'],
  ['x', 'X / Twitter', 'https://x.com/…'],
  ['instagram', 'Instagram', 'https://instagram.com/…'],
  ['tiktok', 'TikTok', 'https://tiktok.com/@…'],
  ['discord', 'Discord', 'https://discord.gg/…'],
];

/** ISO (UTC) -> valor para <input type="datetime-local"> en hora local. */
function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function SettingsAdmin() {
  const { settings, nominees, reload } = useAdmin();
  const toast = useToast();
  const confirm = useConfirm();
  const [s, setS] = useState<EventSettings>(settings);
  const [date, setDate] = useState(toLocalInput(settings.event_date));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const demoCount = nominees.filter((n) => n.is_demo).length;

  useEffect(() => {
    setS(settings);
    setDate(toLocalInput(settings.event_date));
  }, [settings]);

  const set = <K extends keyof EventSettings>(k: K, v: EventSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const errs: Record<string, string> = {};
    if (!s.event_name.trim()) errs.event_name = 'Obligatorio.';
    if (!s.organizer_name.trim()) errs.organizer_name = 'Obligatorio.';
    if (!Number.isInteger(s.event_year) || s.event_year < 2000 || s.event_year > 2100) errs.event_year = 'Año inválido.';
    if (date && Number.isNaN(new Date(date).getTime())) errs.event_date = 'Fecha inválida.';
    for (const [k] of SOCIAL_FIELDS) {
      const v = s.socials[k]?.trim();
      if (v && !/^https:\/\//i.test(v)) errs[`social_${k}`] = 'Debe empezar con https://';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return toast('error', 'Revisá los campos marcados.');

    const socials: Socials = {};
    for (const [k] of SOCIAL_FIELDS) {
      const v = s.socials[k]?.trim();
      if (v) socials[k] = v;
    }
    setBusy(true);
    const { error } = await supabase
      .from('event_settings')
      .update({
        event_name: s.event_name.trim(),
        subtitle: s.subtitle.trim(),
        description: s.description.trim(),
        tagline: s.tagline.trim(),
        about_text: s.about_text.trim(),
        organizer_name: s.organizer_name.trim(),
        organizer_bio: s.organizer_bio.trim(),
        organizer_avatar_url: s.organizer_avatar_url?.trim() || null,
        event_date: date ? new Date(date).toISOString() : null,
        event_year: s.event_year,
        voting_open: s.voting_open,
        socials,
      })
      .eq('id', true);
    setBusy(false);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Configuración guardada.');
    await reload();
  };

  const deleteDemo = async () => {
    if (!supabase) return;
    const ok = await confirm({
      title: 'Eliminar datos de demostración',
      danger: true,
      confirmLabel: 'Eliminar',
      typeToConfirm: 'DEMO',
      message: (
        <>
          Se eliminarán los <strong>{demoCount} nominados marcados como DEMO</strong> (y cualquier voto que tengan). Las categorías y los
          nominados reales no se tocan.
        </>
      ),
    });
    if (!ok) return;
    const { error } = await supabase.from('nominees').delete().eq('is_demo', true);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Datos de demostración eliminados.');
    await reload();
  };

  return (
    <form onSubmit={submit} noValidate>
      <PageTitle
        title="Configuración"
        subtitle="Textos principales, fecha del evento, organizador y redes. Todo se actualiza en el sitio al guardar."
        actions={
          <button type="submit" className="btn-neon" disabled={busy}>
            <Save className="h-4 w-4" /> {busy ? 'Guardando…' : 'Guardar cambios'}
          </button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <PanelCard title="Evento">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <Field label="Nombre del evento" error={errors.event_name} hint="La última palabra se destaca en verde.">
                <input className="input" maxLength={60} value={s.event_name} onChange={(e) => set('event_name', e.target.value)} />
              </Field>
              <Field label="Año" error={errors.event_year}>
                <input className="input" type="number" min={2000} max={2100} value={s.event_year} onChange={(e) => set('event_year', Number(e.target.value))} />
              </Field>
            </div>
            <Field label="Fecha y hora de la ceremonia" error={errors.event_date} hint="Hora local de tu dispositivo. Vacío = se muestra «MUY PRONTO».">
              <div className="flex gap-2">
                <input className="input" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
                {date && (
                  <button type="button" className="btn-subtle shrink-0" onClick={() => setDate('')}>
                    Quitar
                  </button>
                )}
              </div>
            </Field>
            <Field label="Subtítulo">
              <input className="input" maxLength={140} value={s.subtitle} onChange={(e) => set('subtitle', e.target.value)} />
            </Field>
            <Field label="Texto descriptivo de la portada">
              <textarea className="input min-h-[80px]" maxLength={300} value={s.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <Field label="Frase final (footer)" hint="Separá las frases con puntos: la última se destaca.">
              <input className="input" maxLength={140} value={s.tagline} onChange={(e) => set('tagline', e.target.value)} />
            </Field>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
              <span className="text-sm">
                Votación general abierta
                <span className="block text-xs text-snow/40">Interruptor maestro de todas las categorías.</span>
              </span>
              <Toggle checked={s.voting_open} onChange={(v) => set('voting_open', v)} />
            </label>
          </div>
        </PanelCard>

        <PanelCard title="Sobre el evento y organizador">
          <div className="space-y-4">
            <Field label="Texto «Sobre el evento»" hint="Separá párrafos con una línea en blanco. El último párrafo se destaca.">
              <textarea className="input min-h-[180px]" maxLength={2000} value={s.about_text} onChange={(e) => set('about_text', e.target.value)} />
            </Field>
            <Field label="Nombre del organizador" error={errors.organizer_name}>
              <input className="input" maxLength={40} value={s.organizer_name} onChange={(e) => set('organizer_name', e.target.value)} />
            </Field>
            <Field label="Bio del organizador (opcional)">
              <textarea className="input min-h-[70px]" maxLength={400} value={s.organizer_bio} onChange={(e) => set('organizer_bio', e.target.value)} />
            </Field>
            <ImageInput label="Foto del organizador" folder="organizer" round value={s.organizer_avatar_url ?? ''} onChange={(v) => set('organizer_avatar_url', v)} />
          </div>
        </PanelCard>

        <PanelCard title="Redes sociales" className="xl:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SOCIAL_FIELDS.map(([k, label, ph]) => (
              <Field key={k} label={label} error={errors[`social_${k}`]}>
                <input
                  className="input"
                  placeholder={ph}
                  value={s.socials[k] ?? ''}
                  onChange={(e) => set('socials', { ...s.socials, [k]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <p className="mt-3 text-xs text-snow/40">Las redes vacías no se muestran en el footer.</p>
        </PanelCard>

        <PanelCard title="Datos de demostración" className="xl:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-snow/65">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              {demoCount
                ? `Hay ${demoCount} nominados de demostración (etiqueta DEMO). Eliminalos cuando cargues los participantes reales.`
                : 'No quedan datos de demostración. Todo el contenido es real.'}
            </p>
            <button type="button" className="btn-danger shrink-0" disabled={!demoCount} onClick={() => void deleteDemo()}>
              Eliminar datos de demostración
            </button>
          </div>
        </PanelCard>
      </div>
    </form>
  );
}
