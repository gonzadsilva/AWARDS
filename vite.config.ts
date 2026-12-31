import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Dirección pública del sitio si no se define VITE_SITE_URL (la usan la vista previa al compartir y el link canónico). */
const DEFAULT_SITE_URL = 'https://lukaquuawards.netlify.app';

/** Reemplaza __SITE_URL__ en index.html por la dirección del sitio (sin barra final). */
function siteUrl(url: string): Plugin {
  if (!/^https:\/\/[^\s"'<>]+$/.test(url)) throw new Error(`VITE_SITE_URL inválida: ${url}`);
  return { name: 'site-url', transformIndexHtml: (html) => html.replace(/__SITE_URL__/g, url) };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const url = (env.VITE_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return {
    plugins: [react(), siteUrl(url)],
    build: {
      target: 'es2020',
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            motion: ['framer-motion'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
  };
});
