import { proteger } from './scripts/csp.mjs';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://zonahidalgo.github.io',
  base: '/zona-hidalgo/',
  trailingSlash: 'always',
  output: 'static',
  integrations: [{ name: 'csp-publica', hooks: { 'astro:build:done': proteger } }],
  vite: {
    plugins: [
      tailwindcss(),
      {
        name: 'validar-clave-publica',
        configResolved({ env }) {
          const key = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
          if (key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
            throw new Error('Se requiere una clave publicable de Supabase.');
          }
        },
      },
    ],
  },
  build: { inlineStylesheets: 'never' },
});
