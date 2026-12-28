/**
 * Navegadores internos de las apps (Instagram, TikTok, Facebook…). Ahí la web
 * funciona, pero con límites: no siempre guardan datos entre visitas, no permiten
 * descargar imágenes y a veces cortan los videos. Se sugiere abrir el navegador.
 */
const APPS: Array<[RegExp, string]> = [
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, 'Facebook'],
  [/musical_ly|Bytedance|TikTok/i, 'TikTok'],
  [/Snapchat/i, 'Snapchat'],
  [/\bLine\//i, 'LINE'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Twitter/i, 'X'],
];

export function inAppBrowser(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): string | null {
  for (const [re, name] of APPS) if (re.test(ua)) return name;
  return null;
}

export const isAndroid = (ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') => /Android/i.test(ua);
export const isIOS = (ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') =>
  /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);

/** En Android, este link abre la misma página en Chrome (o el navegador por defecto). */
export function androidOpenInBrowserUrl(href = typeof location !== 'undefined' ? location.href : '') {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}
