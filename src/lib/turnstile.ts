/**
 * Anti-bots de la votación con Cloudflare Turnstile (casi siempre invisible).
 *
 * 1. El navegador resuelve el desafío de Turnstile.
 * 2. La función de Netlify (netlify/functions/vote-pass.mjs) lo verifica con
 *    Cloudflare y devuelve un "pase" firmado, válido 2 horas y atado al
 *    identificador anónimo de este navegador (se envía solo su hash SHA-256).
 * 3. cast_vote() verifica la firma en el servidor.
 * No se pide ni se guarda ningún dato personal.
 *
 * Se activa solo si VITE_TURNSTILE_SITE_KEY está configurada (clave pública).
 */
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? '';
export const turnstileEnabled = SITE_KEY.length > 0;

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const PASS_URL = '/.netlify/functions/vote-pass';
const STORE_KEY = 'lkq_vote_pass';
const PASS_RE = /^v1\.\d{10,12}\.[0-9a-f]{64}$/;

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_URL;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile')));
      s.onerror = () => {
        scriptPromise = null;
        s.remove();
        reject(new Error('No se pudo cargar la verificación anti-bots'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readStored(voterHash: string): string | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { pass?: string; voter?: string };
    if (!s.pass || s.voter !== voterHash || !PASS_RE.test(s.pass)) return null;
    const exp = Number(s.pass.split('.')[1]);
    return exp * 1000 > Date.now() + 2 * 60_000 ? s.pass : null;
  } catch {
    return null;
  }
}

export function clearVotePass() {
  try {
    sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

/** Muestra el desafío en `container` (solo aparece si hace falta interactuar) y devuelve el token. */
function solve(api: TurnstileApi, container: HTMLElement): Promise<string> {
  return new Promise((resolve, reject) => {
    let id = '';
    const done = (fn: () => void) => {
      window.clearTimeout(timer);
      try {
        if (id) api.remove(id);
      } catch {
        /* ignore */
      }
      fn();
    };
    const timer = window.setTimeout(() => done(() => reject(new Error('timeout'))), 90_000);
    id = api.render(container, {
      sitekey: SITE_KEY,
      action: 'vote',
      appearance: 'interaction-only',
      theme: 'dark',
      language: 'es',
      size: 'flexible',
      callback: (token: string) => done(() => resolve(token)),
      'error-callback': () => done(() => reject(new Error('turnstile'))),
      'timeout-callback': () => done(() => reject(new Error('timeout'))),
    });
  });
}

/** Devuelve un pase válido para este navegador (usa el guardado si todavía sirve). */
export async function getVotePass(container: HTMLElement, voterToken: string): Promise<string> {
  const voterHash = await sha256Hex(voterToken);
  const stored = readStored(voterHash);
  if (stored) return stored;
  const api = await loadTurnstile();
  const token = await solve(api, container);
  const res = await fetch(PASS_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, voter: voterHash }),
  });
  if (!res.ok) throw new Error(`vote-pass ${res.status}`);
  const { pass } = (await res.json()) as { pass?: string };
  if (!pass || !PASS_RE.test(pass)) throw new Error('pase inválido');
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ pass, voter: voterHash }));
  } catch {
    /* ignore */
  }
  return pass;
}
