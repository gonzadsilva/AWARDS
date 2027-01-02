import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Link, Route, Routes } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Database, Eye, EyeOff, KeyRound, Lock, RotateCcw, ShieldAlert, WifiOff } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Trophy from '../components/fx/Trophy';
import BrandLogo, { LOGO_URL } from '../components/BrandLogo';
import Spinner from '../components/ui/Spinner';
import { ConfirmProvider, ToastProvider } from './ui';
import AdminShell from './AdminShell';
import { DataProvider } from '../context/DataContext';

// Modo presentación: solo para el admin (se carga aparte, al abrirlo).
const Presentation = lazy(() => import('../pages/Presentation'));

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(81,154,94,.14),transparent_60%)]" />
      <div className="absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="relative w-full max-w-md">{children}</div>
    </div>
  );
}

function SetupRequired() {
  return (
    <Frame>
      <div className="card p-7">
        <Database className="h-8 w-8 text-amber-300" />
        <h1 className="mt-4 font-display text-xl font-extrabold uppercase">Panel pendiente de configuración</h1>
        <p className="mt-3 text-sm text-snow/65">
          El panel de administración necesita Supabase para funcionar (autenticación, base de datos, votos y archivos). Todavía no
          se configuraron las variables de entorno.
        </p>
        <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-snow/70">
          <li>Creá un proyecto en supabase.com.</li>
          <li>
            Ejecutá <code className="text-neon">supabase/01_schema.sql</code> y <code className="text-neon">02_seed.sql</code> en el SQL Editor.
          </li>
          <li>Creá tu usuario y ejecutá <code className="text-neon">03_make_admin.sql</code>.</li>
          <li>
            Copiá <code className="text-neon">.env.example</code> como <code className="text-neon">.env</code> y completá URL y clave pública.
          </li>
          <li>Reiniciá el servidor de desarrollo.</li>
        </ol>
        <p className="mt-4 text-xs text-snow/40">Instrucciones completas en README.md.</p>
        <Link to="/" className="btn-subtle mt-6 w-full">
          <ArrowLeft className="h-4 w-4" /> Volver al sitio
        </Link>
      </div>
    </Frame>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Ingresá un email válido.');
    if (password.length < 6) return setError('La contraseña es demasiado corta.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(
        /invalid login/i.test(error.message)
          ? 'Email o contraseña incorrectos.'
          : /rate|too many/i.test(error.message)
            ? 'Demasiados intentos. Esperá unos minutos.'
            : error.message,
      );
    }
  };

  return (
    <Frame>
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-7 shadow-[0_0_80px_rgba(81,154,94,.08)] sm:p-8"
        noValidate
      >
        <div className="flex flex-col items-center text-center">
          {LOGO_URL ? <BrandLogo className="h-20" framed={false} /> : <Trophy className="h-20 w-16" />}
          <p className="eyebrow mt-5">Acceso privado</p>
          <h1 className="mt-2 font-display text-2xl font-black uppercase tracking-tight">
            Panel <span className="text-neon">LuKaQuu</span>
          </h1>
          <p className="mt-2 text-xs text-snow/45">Solo el organizador puede ingresar.</p>
        </div>
        <div className="mt-8 space-y-4">
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input id="email" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                className="input pr-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-snow/40 hover:text-snow"
                aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}
          <button type="submit" className="btn-neon w-full" disabled={busy}>
            {busy ? 'Ingresando…' : (
              <>
                <KeyRound className="h-4 w-4" /> Ingresar
              </>
            )}
          </button>
        </div>
        <Link to="/" className="mt-6 flex items-center justify-center gap-1.5 text-xs text-snow/40 hover:text-snow">
          <ArrowLeft className="h-3.5 w-3.5" /> Volver al sitio
        </Link>
      </motion.form>
    </Frame>
  );
}

function NotAdmin({ email }: { email?: string }) {
  return (
    <Frame>
      <div className="card p-7 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
        <h1 className="mt-4 font-display text-xl font-extrabold uppercase">Acceso denegado</h1>
        <p className="mt-3 text-sm text-snow/60">
          La cuenta <strong className="text-snow">{email}</strong> no tiene permisos de administrador.
        </p>
        <p className="mt-2 text-xs text-snow/40">Si sos el organizador, ejecutá supabase/03_make_admin.sql con tu email.</p>
        <button className="btn-subtle mt-6 w-full" onClick={() => void supabase?.auth.signOut()}>
          <Lock className="h-4 w-4" /> Cerrar sesión
        </button>
      </div>
    </Frame>
  );
}

/** No se pudo comprobar el rol (corte de conexión, sesión vencida…): no es lo mismo que "no sos admin". */
function CheckFailed({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  return (
    <Frame>
      <div className="card p-7 text-center">
        <WifiOff className="mx-auto h-10 w-10 text-amber-300" />
        <h1 className="mt-4 font-display text-xl font-extrabold uppercase">No se pudo verificar el acceso</h1>
        <p className="mt-3 text-sm text-snow/60">Hubo un problema al comunicarse con el servidor. Revisá tu conexión e intentá de nuevo.</p>
        {detail && (
          <p className="mx-auto mt-3 select-text break-words rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-[10px] leading-relaxed text-snow/50">
            Detalle: {detail}
          </p>
        )}
        <button className="btn-neon mt-6 w-full" onClick={onRetry}>
          <RotateCcw className="h-4 w-4" /> Reintentar
        </button>
        <button className="btn-subtle mt-2 w-full" onClick={() => void supabase?.auth.signOut()}>
          <Lock className="h-4 w-4" /> Cerrar sesión
        </button>
      </div>
    </Frame>
  );
}

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkError, setCheckError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    document.title = 'Panel · LUKAQUU AWARDS';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = 'LUKAQUU AWARDS';
      meta.remove();
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Verificación de rol EN EL SERVIDOR (tabla public.admins).
  useEffect(() => {
    if (!supabase || !session) {
      setIsAdmin(null);
      return;
    }
    const sb = supabase;
    let cancel = false;
    setIsAdmin(null);
    setCheckError('');
    // Un error al consultar NO significa "no es admin": se reintenta (renovando la sesión
    // por si estaba vencida) y, si sigue fallando, se avisa que no se pudo verificar.
    void (async () => {
      let last = '';
      for (let i = 0; i < 3 && !cancel; i++) {
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 1200 * i));
          await sb.auth.refreshSession().catch(() => undefined);
        }
        const { data, error } = await sb.rpc('is_admin');
        if (cancel) return;
        if (!error) {
          setIsAdmin(data === true);
          return;
        }
        last = [error.code, error.message].filter(Boolean).join(' · ').slice(0, 200) || 'sin respuesta';
      }
      if (!cancel) setCheckError(last);
    })();
    return () => {
      cancel = true;
    };
  }, [session?.user.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isSupabaseConfigured) return <SetupRequired />;
  if (session && isAdmin === null && checkError) return <CheckFailed detail={checkError} onRetry={() => setAttempt((a) => a + 1)} />;
  if (session === undefined || (session && isAdmin === null))
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="Verificando acceso…" />
      </div>
    );
  if (!session) return <Login />;
  if (!isAdmin) return <NotAdmin email={session.user.email} />;

  return (
    <Routes>
      {/* Pantalla completa, sin la barra del panel. Recibe también los ganadores sin publicar:
          los publica a medida que se revelan (ver Presentation.tsx). */}
      <Route
        path="presentacion"
        element={
          <DataProvider includeUnpublished>
            <Suspense
              fallback={
                <div className="grid min-h-dvh place-items-center">
                  <Spinner label="Cargando presentación…" />
                </div>
              }
            >
              <Presentation />
            </Suspense>
          </DataProvider>
        }
      />
      <Route
        path="*"
        element={
          <ToastProvider>
            <ConfirmProvider>
              <AdminShell email={session.user.email ?? ''} />
            </ConfirmProvider>
          </ToastProvider>
        }
      />
    </Routes>
  );
}
