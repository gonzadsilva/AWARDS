/**
 * Build para Cloudflare Pages (comando de build: `npm run build:cf`, carpeta de salida: `dist`).
 *
 * netlify.toml sigue siendo la única fuente de la configuración pública:
 *  - Toma de [build.environment] las variables VITE_* (URL y clave publishable de
 *    Supabase, clave pública de Turnstile). Si la misma variable está cargada en
 *    Cloudflare, gana la de Cloudflare (así se puede poner VITE_SITE_URL ahí).
 *  - Convierte los [[headers]] (CSP, HSTS, caché...) en dist/_headers, que es el
 *    formato de Cloudflare Pages.
 *  - Saca de dist/_redirects la regla "todo → index.html": Cloudflare Pages ya sirve
 *    index.html en cualquier ruta de la app (y esa regla la marcaría como bucle).
 *
 * Las claves SECRETAS (TURNSTILE_SECRET_KEY, VOTE_PASS_SECRET) no pasan por acá: van
 * como "Secret" en el panel de Cloudflare y las lee la función functions/api/vote-pass.js.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const toml = readFileSync(new URL('netlify.toml', root), 'utf8');

/** Lector mínimo del TOML de este proyecto: secciones, [[tablas]] y claves = "texto". */
function parseToml(text) {
  const env = {};
  const headers = [];
  let section = '';
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const table = line.match(/^\[\[\s*([\w.]+)\s*\]\]$/);
    if (table) {
      section = `[[${table[1]}]]`;
      current = section === '[[headers]]' ? { for: '', values: {} } : null;
      if (current) headers.push(current);
      continue;
    }
    const sec = line.match(/^\[\s*([\w.]+)\s*\]$/);
    if (sec) {
      section = sec[1];
      continue;
    }
    const kv = line.match(/^([\w-]+)\s*=\s*"((?:[^"\\]|\\.)*)"\s*(#.*)?$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (section === 'build.environment') env[key] = value;
    else if (section === '[[headers]]' && current && key === 'for') current.for = value;
    else if (section === 'headers.values' && current) current.values[key] = value;
  }
  return { env, headers };
}

const { env: tomlEnv, headers } = parseToml(toml);

const buildEnv = { ...process.env };
for (const [key, value] of Object.entries(tomlEnv)) {
  if (key.startsWith('VITE_') && !buildEnv[key]?.trim()) buildEnv[key] = value;
}
for (const key of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']) {
  if (!buildEnv[key]?.trim()) {
    console.error(`Falta ${key} (en netlify.toml o en las variables de Cloudflare).`);
    process.exit(1);
  }
}

for (const args of [['tsc', '--noEmit'], ['vite', 'build']]) {
  const r = spawnSync('npx', args, { cwd: root, env: buildEnv, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// dist/_headers (formato de Cloudflare Pages: la ruta y debajo "  Nombre: valor")
if (!headers.length) {
  console.error('netlify.toml no tiene [[headers]]: no se genera _headers.');
  process.exit(1);
}
const lines = [];
for (const h of headers) {
  if (!h.for || !Object.keys(h.values).length) continue;
  lines.push(h.for);
  for (const [k, v] of Object.entries(h.values)) lines.push(`  ${k}: ${v}`);
  lines.push('');
}
writeFileSync(new URL('dist/_headers', root), lines.join('\n'));

// dist/_redirects: Cloudflare ya resuelve las rutas de la app sin esta regla
const redirectsUrl = new URL('dist/_redirects', root);
if (existsSync(redirectsUrl)) {
  const kept = readFileSync(redirectsUrl, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !/^\/\*\s+\/index\.html\s+200\b/.test(l.trim()));
  if (kept.length) writeFileSync(redirectsUrl, kept.join('\n') + '\n');
  else rmSync(redirectsUrl);
}

console.log(`Cloudflare Pages: dist/_headers con ${headers.length} reglas; sitio ${buildEnv.VITE_SITE_URL || '(dirección por defecto)'}.`);
