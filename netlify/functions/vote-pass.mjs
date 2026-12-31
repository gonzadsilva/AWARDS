/**
 * Anti-bots de la votación en Netlify. La lógica está en server/votePass.mjs
 * (compartida con Cloudflare Pages: functions/api/vote-pass.js).
 *
 * Variables de entorno (Netlify → Project configuration → Environment variables):
 *   TURNSTILE_SECRET_KEY y VOTE_PASS_SECRET. Ver README.
 */
import { handle } from '../../server/votePass.mjs';

export default (req) => handle(req, process.env);

// Misma dirección que en Cloudflare Pages.
export const config = { path: '/api/vote-pass' };
