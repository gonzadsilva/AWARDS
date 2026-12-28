/**
 * Tarjetas para compartir (formato historia 1080×1920), dibujadas en el navegador
 * con un <canvas>: no se sube nada a ningún servidor.
 *   · "Ya voté": sin decir a quién (el voto es secreto).
 *   · Ganador de un premio: solo cuando ese premio ya se publicó.
 */
import copaUrl from '../assets/copa.webp';

const W = 1080;
const H = 1920;
const DISPLAY = '"Unbounded Variable", Unbounded, system-ui, sans-serif';
const SANS = '"Manrope Variable", Manrope, system-ui, sans-serif';
const GREEN = '#519A5E';
const GREEN_DARK = '#2A783A';

export const SITE_HOST = typeof window !== 'undefined' ? window.location.host : 'lukaquuawards.netlify.app';
export const SITE_URL = typeof window !== 'undefined' ? window.location.origin : 'https://lukaquuawards.netlify.app';

function loadImage(src: string, cors = false): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`900 80px ${DISPLAY}`),
      document.fonts.load(`700 40px ${SANS}`),
    ]);
  } catch {
    /* se usa la fuente del sistema */
  }
}

function background(x: CanvasRenderingContext2D) {
  x.fillStyle = '#0b0c0b';
  x.fillRect(0, 0, W, H);
  let g = x.createRadialGradient(W / 2, 0, 40, W / 2, 0, 1300);
  g.addColorStop(0, 'rgba(42,120,58,.65)');
  g.addColorStop(0.55, 'rgba(42,120,58,.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(W / 2, H, 40, W / 2, H, 900);
  g.addColorStop(0, 'rgba(81,154,94,.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  // cuadrícula sutil
  x.strokeStyle = 'rgba(255,255,255,.035)';
  x.lineWidth = 2;
  for (let i = 0; i <= W; i += 72) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, H);
    x.stroke();
  }
  for (let j = 0; j <= H; j += 72) {
    x.beginPath();
    x.moveTo(0, j);
    x.lineTo(W, j);
    x.stroke();
  }
  // marco
  x.strokeStyle = 'rgba(81,154,94,.45)';
  x.lineWidth = 4;
  roundRect(x, 36, 36, W - 72, H - 72, 48);
  x.stroke();
}

function roundRect(x: CanvasRenderingContext2D, rx: number, ry: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(rx + r, ry);
  x.arcTo(rx + w, ry, rx + w, ry + h, r);
  x.arcTo(rx + w, ry + h, rx, ry + h, r);
  x.arcTo(rx, ry + h, rx, ry, r);
  x.arcTo(rx, ry, rx + w, ry, r);
  x.closePath();
}

/** Parte el texto en líneas que entren en `maxW`, achicando la letra si hace falta. */
function fitLines(x: CanvasRenderingContext2D, text: string, font: (size: number) => string, maxW: number, start: number, min: number, maxLines: number) {
  const words = text.trim().split(/\s+/);
  for (let size = start; size >= min; size -= 4) {
    x.font = font(size);
    const lines: string[] = [];
    let cur = '';
    let tooWide = false;
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (x.measureText(test).width <= maxW) cur = test;
      else {
        if (cur) lines.push(cur);
        cur = w;
        if (x.measureText(w).width > maxW) tooWide = true;
      }
    }
    if (cur) lines.push(cur);
    if (!tooWide && lines.length <= maxLines) return { size, lines };
  }
  x.font = font(min);
  return { size: min, lines: [text] };
}

function header(x: CanvasRenderingContext2D, eventName: string, year: number) {
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#ffffff';
  const { size, lines } = fitLines(x, eventName.toUpperCase(), (s) => `900 ${s}px ${DISPLAY}`, W - 220, 64, 36, 1);
  x.font = `900 ${size}px ${DISPLAY}`;
  x.fillText(lines[0], W / 2, 190);
  x.fillStyle = GREEN;
  x.font = `800 34px ${DISPLAY}`;
  x.fillText(String(year), W / 2, 250);
}

function footer(x: CanvasRenderingContext2D, cta: string) {
  x.textAlign = 'center';
  x.fillStyle = 'rgba(255,255,255,.7)';
  x.font = `700 38px ${SANS}`;
  x.fillText(cta, W / 2, H - 250);
  // pastilla con la dirección de la web
  x.font = `800 36px ${DISPLAY}`;
  const label = SITE_HOST;
  const w = Math.min(W - 160, x.measureText(label).width + 100);
  roundRect(x, (W - w) / 2, H - 205, w, 92, 46);
  x.fillStyle = GREEN_DARK;
  x.fill();
  x.fillStyle = '#ffffff';
  x.fillText(label, W / 2, H - 145, W - 200);
}

function glowText(x: CanvasRenderingContext2D, text: string, cx: number, y: number, fill: string | CanvasGradient, glow: string) {
  x.save();
  x.shadowColor = glow;
  x.shadowBlur = 40;
  x.fillStyle = fill;
  x.fillText(text, cx, y);
  x.restore();
  x.fillStyle = fill;
  x.fillText(text, cx, y);
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), 'image/png'));
}

function canvas() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  if (!x) throw new Error('Canvas no disponible');
  return { c, x };
}

export async function votedCard(opts: { eventName: string; year: number; count: number }): Promise<Blob> {
  await fontsReady();
  const copa = await loadImage(copaUrl);
  const { c, x } = canvas();
  background(x);
  header(x, opts.eventName, opts.year);

  if (copa) {
    const cw = 780;
    const ch = (copa.height / copa.width) * cw;
    x.save();
    x.shadowColor = 'rgba(81,154,94,.55)';
    x.shadowBlur = 70;
    x.drawImage(copa, (W - cw) / 2, 330, cw, ch);
    x.restore();
  }

  x.textAlign = 'center';
  const big = fitLines(x, 'YA VOTÉ', (s) => `900 ${s}px ${DISPLAY}`, W - 220, 180, 80, 1);
  x.font = `900 ${big.size}px ${DISPLAY}`;
  const g = x.createLinearGradient(0, 1080, 0, 1300);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#9fd3a9');
  glowText(x, 'YA VOTÉ', W / 2, 1270, g, 'rgba(81,154,94,.8)');

  x.fillStyle = 'rgba(255,255,255,.85)';
  x.font = `800 46px ${DISPLAY}`;
  x.fillText(opts.count > 1 ? `EN ${opts.count} CATEGORÍAS` : 'MI VOTO YA CUENTA', W / 2, 1370);
  x.fillStyle = 'rgba(255,255,255,.55)';
  x.font = `600 38px ${SANS}`;
  x.fillText('Voto anónimo · el resultado se conoce en la gala', W / 2, 1450, W - 160);

  footer(x, '¿Y vos? Votá en');
  return toBlob(c);
}

export async function winnerCard(opts: {
  eventName: string;
  year: number;
  categoryName: string;
  winnerName: string;
  avatarUrl: string | null;
}): Promise<Blob> {
  await fontsReady();
  const [copa, avatar] = await Promise.all([loadImage(copaUrl), opts.avatarUrl ? loadImage(opts.avatarUrl, true) : Promise.resolve(null)]);
  const { c, x } = canvas();
  background(x);
  header(x, opts.eventName, opts.year);

  x.textAlign = 'center';
  x.fillStyle = GREEN;
  x.font = `800 34px ${DISPLAY}`;
  x.fillText('★  GANADOR  ★', W / 2, 390);
  const cat = fitLines(x, opts.categoryName.toUpperCase(), (s) => `900 ${s}px ${DISPLAY}`, W - 200, 62, 34, 3);
  x.font = `900 ${cat.size}px ${DISPLAY}`;
  x.fillStyle = '#ffffff';
  cat.lines.forEach((l, i) => x.fillText(l, W / 2, 480 + i * (cat.size * 1.15)));
  const afterCat = 480 + (cat.lines.length - 1) * cat.size * 1.15;

  // avatar (o iniciales) con aro
  const r = 230;
  const cy = afterCat + 90 + r;
  x.save();
  x.shadowColor = 'rgba(81,154,94,.7)';
  x.shadowBlur = 80;
  x.beginPath();
  x.arc(W / 2, cy, r + 14, 0, Math.PI * 2);
  const ring = x.createLinearGradient(W / 2 - r, cy - r, W / 2 + r, cy + r);
  ring.addColorStop(0, '#ffffff');
  ring.addColorStop(0.5, '#878787');
  ring.addColorStop(1, '#ffffff');
  x.fillStyle = ring;
  x.fill();
  x.restore();
  x.save();
  x.beginPath();
  x.arc(W / 2, cy, r, 0, Math.PI * 2);
  x.clip();
  x.fillStyle = '#1b2a1e';
  x.fillRect(W / 2 - r, cy - r, r * 2, r * 2);
  let drewAvatar = false;
  if (avatar) {
    try {
      const s = Math.max((r * 2) / avatar.width, (r * 2) / avatar.height);
      const aw = avatar.width * s;
      const ah = avatar.height * s;
      x.drawImage(avatar, W / 2 - aw / 2, cy - ah / 2, aw, ah);
      x.getImageData(W / 2, cy, 1, 1); // falla si la imagen no permite usarse (CORS)
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }
  x.restore();
  if (avatar && !drewAvatar) {
    // La imagen del avatar no se puede usar (el servidor no lo permite): se rehace con las iniciales.
    return winnerCard({ ...opts, avatarUrl: null });
  }
  if (!avatar) {
    x.fillStyle = '#ffffff';
    x.font = `900 170px ${DISPLAY}`;
    x.textBaseline = 'middle';
    const initials = opts.winnerName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
    x.fillText(initials || '★', W / 2, cy + 8);
    x.textBaseline = 'alphabetic';
  }

  const name = fitLines(x, opts.winnerName.toUpperCase(), (s) => `900 ${s}px ${DISPLAY}`, W - 180, 110, 44, 2);
  x.font = `900 ${name.size}px ${DISPLAY}`;
  const top = cy + r + 70 + name.size;
  const g = x.createLinearGradient(0, top - name.size, 0, top + name.size * name.lines.length);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#b9c2ba');
  name.lines.forEach((l, i) => glowText(x, l, W / 2, top + i * name.size * 1.1, g, 'rgba(81,154,94,.75)'));
  const afterName = top + (name.lines.length - 1) * name.size * 1.1;

  if (copa) {
    const space = H - 300 - (afterName + 40);
    if (space > 160) {
      const ch = Math.min(space, 360);
      const cw = (copa.width / copa.height) * ch;
      x.drawImage(copa, (W - cw) / 2, afterName + 40 + (space - ch) / 2, cw, ch);
    }
  }

  footer(x, 'Mirá todos los ganadores en');
  return toBlob(c);
}

/** ¿El navegador puede compartir archivos (menú nativo de compartir del celular)? */
export function canShareFiles(file: File) {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function xIntentUrl(text: string, url = SITE_URL) {
  return `https://x.com/intent/post?${new URLSearchParams({ text, url }).toString()}`;
}
