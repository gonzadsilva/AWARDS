/**
 * Anti-bots de la votación en Cloudflare Pages (se publica en /api/vote-pass).
 * La lógica está en server/votePass.mjs (compartida con Netlify).
 *
 * Variables SECRETAS (Cloudflare → Workers & Pages → el proyecto → Settings →
 * Variables and Secrets, tipo "Secret"): TURNSTILE_SECRET_KEY y VOTE_PASS_SECRET.
 */
import { handle } from '../../server/votePass.mjs';

export const onRequest = ({ request, env }) => handle(request, env);
