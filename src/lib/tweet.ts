/** Links de tweets (x.com o twitter.com): validación, formato y visor oficial embebido. */
const TWEET_RE = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,25})/i;

export function parseTweet(url: string | null | undefined): { user: string; id: string } | null {
  const m = url?.trim().match(TWEET_RE);
  return m ? { user: m[1], id: m[2] } : null;
}

/** Deja el link limpio (sin ?s=20 y demás), siempre como https://x.com/… */
export function normalizeTweetUrl(url: string): string | null {
  const t = parseTweet(url);
  return t ? `https://x.com/${t.user}/status/${t.id}` : null;
}

export function validateTweetUrl(url: string): string | null {
  if (!url.trim()) return null;
  return parseTweet(url) ? null : 'Pegá el link de un tweet, por ejemplo https://x.com/usuario/status/1234567890';
}

/** Visor oficial de X (tema oscuro, sin seguimiento para personalización). */
export function tweetEmbedUrl(id: string, embedId: string) {
  return `https://platform.twitter.com/embed/Tweet.html?id=${id}&theme=dark&dnt=true&lang=es&embedId=${encodeURIComponent(embedId)}`;
}
