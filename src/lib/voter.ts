/**
 * Identificador ANÓNIMO del votante.
 *
 * Es un valor aleatorio generado en el navegador: no contiene ni deriva de
 * ningún dato personal. Se guarda en localStorage y en una cookie propia del
 * sitio como respaldo. El servidor nunca lo almacena en claro: guarda
 * sha256(token + secreto del servidor) y aplica una restricción única por
 * categoría. Por eso borrar el almacenamiento NO alcanza por sí solo para
 * votar de nuevo sin límite: el servidor además aplica rate limiting por
 * conexión (ver supabase/01_schema.sql).
 */
const KEY = 'lkq_voter_token';
const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function writeCookie(value: string) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${KEY}=${encodeURIComponent(value)}; Max-Age=${60 * 60 * 24 * 400}; Path=/; SameSite=Strict${secure}`;
}

export function getVoterToken(): string {
  let token: string | null = null;
  try {
    token = localStorage.getItem(KEY);
  } catch {
    /* modo privado estricto */
  }
  if (!token || !TOKEN_RE.test(token)) token = readCookie();
  if (!token || !TOKEN_RE.test(token)) token = randomToken();
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* ignorar */
  }
  writeCookie(token);
  return token;
}
