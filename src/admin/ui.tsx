import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, ImageUp, Loader2, X, XCircle } from 'lucide-react';
import Modal from '../components/ui/Modal';
import { validateFile, uploadMedia } from './storage';

/* ---------------- Toasts ---------------- */
type Toast = { id: number; kind: 'ok' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[120] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${
                t.kind === 'ok' ? 'border-neon/40 bg-[#0d1f10]/95 text-snow' : 'border-red-500/40 bg-red-950/95 text-red-100'
              }`}
            >
              {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neon" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />}
              <span className="flex-1">{t.text}</span>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Cerrar">
                <X className="h-4 w-4 opacity-50" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------------- Confirmación ---------------- */
interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  /** Si se define, el usuario debe escribir esta palabra para confirmar. */
  typeToConfirm?: string;
}
const ConfirmCtx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [typed, setTyped] = useState('');
  const resolver = useRef<(v: boolean) => void>();
  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o);
    setTyped('');
    return new Promise<boolean>((res) => {
      resolver.current = res;
    });
  }, []);
  const close = (v: boolean) => {
    resolver.current?.(v);
    setOpts(null);
  };
  const blocked = !!opts?.typeToConfirm && typed.trim().toUpperCase() !== opts.typeToConfirm.toUpperCase();
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!opts} onClose={() => close(false)} title={opts?.title} size="sm">
        {opts && (
          <div className="p-6">
            <div className="flex gap-3">
              {opts.danger && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />}
              <div className="text-sm leading-relaxed text-snow/75">{opts.message}</div>
            </div>
            {opts.typeToConfirm && (
              <div className="mt-5">
                <label className="label">
                  Escribí <span className="text-red-300">{opts.typeToConfirm}</span> para confirmar
                </label>
                <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
              </div>
            )}
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button className="btn-subtle" onClick={() => close(false)}>
                Cancelar
              </button>
              <button className={opts.danger ? 'btn-danger' : 'btn-neon'} disabled={blocked} onClick={() => close(true)}>
                {opts.confirmLabel ?? 'Confirmar'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

/* ---------------- Controles ---------------- */
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : hint ? <p className="mt-1.5 text-xs text-snow/40">{hint}</p> : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition disabled:opacity-40 ${
        checked ? 'border-neon bg-neon/80 shadow-neon' : 'border-white/15 bg-white/10'
      }`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

/** Campo para una imagen: subir archivo o pegar URL, con vista previa. */
export function ImageInput({
  value,
  onChange,
  folder,
  label,
  round,
}: {
  value: string;
  onChange: (v: string) => void;
  folder: 'avatars' | 'thumbnails' | 'organizer';
  label: string;
  round?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onFile = async (f?: File) => {
    if (!f) return;
    const v = validateFile(f, 'image');
    if (v) return setErr(v);
    setErr(null);
    setBusy(true);
    try {
      onChange(await uploadMedia(f, folder));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };
  return (
    <Field label={label} error={err} hint="Subí una imagen (máx. 5 MB) o pegá una URL.">
      <div className="flex items-center gap-3">
        <div className={`grid h-16 w-16 shrink-0 place-items-center overflow-hidden border border-white/10 bg-abyss ${round ? 'rounded-full' : 'rounded-xl'}`}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImageUp className="h-5 w-5 text-snow/30" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input className="input !py-2" placeholder="https://…" value={value} onChange={(e) => onChange(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className="btn-subtle !px-3 !py-1.5 !text-[10px]" disabled={busy} onClick={() => inputRef.current?.click()}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageUp className="h-3.5 w-3.5" />} {busy ? 'Subiendo…' : 'Subir archivo'}
            </button>
            {value && (
              <button type="button" className="btn-subtle !px-3 !py-1.5 !text-[10px]" onClick={() => onChange('')}>
                Quitar
              </button>
            )}
          </div>
        </div>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      </div>
    </Field>
  );
}

export function PanelCard({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`card min-w-0 p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-sm font-bold uppercase tracking-[0.12em]">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-black uppercase tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-snow/50">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/duplicate key.*slug/i.test(m)) return 'Ya existe una categoría con ese identificador (slug).';
  if (/row-level security|permission denied|No autorizado/i.test(m)) return 'No tenés permisos para esta acción. Volvé a iniciar sesión.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Error de conexión. Revisá tu internet.';
  return m;
}
