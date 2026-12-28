import { Component, type ErrorInfo, type ReactNode } from 'react';

const RELOAD_KEY = 'lkq_chunk_reload';

/** ¿Falló la descarga de una parte del sitio? (pasa si se publicó una versión nueva mientras la página estaba abierta) */
export function isChunkError(e: unknown) {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|error loading dynamically/i.test(msg);
}

/** Recarga una sola vez por minuto (evita bucles si el problema es la conexión). */
export function reloadOnceForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Red de seguridad: si algo falla al mostrar la página (un celular raro, una
 * extensión, un dato inesperado), en vez de una pantalla en blanco aparece un
 * aviso con un botón para recargar.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(error, info.componentStack);
    if (isChunkError(error)) reloadOnceForNewVersion();
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk = isChunkError(this.state.error);
    return (
      <div className="grid min-h-dvh place-items-center bg-abyss px-5 text-center text-snow">
        <div className="max-w-md">
          <p className="font-display text-5xl">🏆</p>
          <h1 className="mt-5 font-display text-2xl font-black uppercase tracking-tight">
            {chunk ? 'Hay una versión nueva' : 'Algo salió mal'}
          </h1>
          <p className="mt-3 text-sm text-snow/60">
            {chunk
              ? 'La web se actualizó mientras la tenías abierta. Recargá para ver la última versión.'
              : 'No pudimos mostrar esta página. Recargá para intentarlo de nuevo; tus votos ya registrados no se pierden.'}
          </p>
          <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button className="btn-neon" onClick={() => window.location.reload()}>
              Recargar la página
            </button>
            <a className="btn-subtle" href="/">
              Ir al inicio
            </a>
          </div>
        </div>
      </div>
    );
  }
}
