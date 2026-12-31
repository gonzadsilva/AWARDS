/**
 * Anti-bots de la votación (Cloudflare Turnstile): la lógica compartida por
 * Netlify (netlify/functions/vote-pass.mjs) y Cloudflare Pages (functions/api/vote-pass.js).
 * Las dos la publican en /api/vote-pass.
 *
 * Recibe el token de Turnstile y el hash SHA-256 del identificador anónimo del
 * votante. Verifica el token con Cloudflare y devuelve un "pase" firmado
 * (HMAC-SHA256), válido 2 horas y atado a ese identificador. La base de datos
 * (cast_vote) verifica la firma con el mismo secreto.
 *
 * No recibe ni guarda datos personales: no se envía la IP a Cloudflare y no se
 * escribe nada en los logs.
 *
 * Variables de entorno SECRETAS (en el panel de Netlify o de Cloudflare, nunca en el repo):
 *   TURNSTILE_SECRET_KEY  clave SECRETA del sitio en Cloudflare Turnstile
 *   VOTE_PASS_SECRET      el valor que muestra supabase/10_antibots.sql
 *
 * Solo usa Web Crypto y fetch, así corre igual en Node (Netlify) y en Workers (Cloudflare).
 */

const PASS_TTL_S = 2 * 60 * 60;
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/** Pase "v1.<exp>.<hmac_sha256_hex(secret, '<exp>.<voterHash>')>". */
export async function signPass(secret, voterHash, exp) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${exp}.${voterHash}`)));
  const sig = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  return `v1.${exp}.${sig}`;
}

export async function handle(req, env, fetchImpl = fetch) {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  // Tolera espacios, saltos de línea o comillas que se cuelan al pegar el valor en el panel del hosting.
  const clean = (v) => (typeof v === 'string' ? v.trim().replace(/^(["'])(.*)\1$/s, '$2').trim() : '');
  const turnstileSecret = clean(env?.TURNSTILE_SECRET_KEY);
  const passSecret = clean(env?.VOTE_PASS_SECRET);
  if (!turnstileSecret || !passSecret) return json(503, { error: 'not_configured' });

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json(413, { error: 'too_large' });
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'bad_request' });
  }
  const token = typeof body?.token === 'string' ? body.token : '';
  const voter = typeof body?.voter === 'string' ? body.voter : '';
  if (!token || token.length > 2048 || !/^[0-9a-f]{64}$/.test(voter)) return json(400, { error: 'bad_request' });

  let result;
  try {
    const r = await fetchImpl(VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: turnstileSecret, response: token }),
    });
    result = await r.json();
  } catch {
    return json(502, { error: 'verify_unavailable' });
  }
  if (!result?.success || (result.action && result.action !== 'vote')) return json(403, { error: 'challenge_failed' });

  const exp = Math.floor(Date.now() / 1000) + PASS_TTL_S;
  return json(200, { pass: await signPass(passSecret, voter, exp) });
}
