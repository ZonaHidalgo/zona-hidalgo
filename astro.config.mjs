import { validarAnon } from './scripts/anon-publica.mjs';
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
          validarAnon(env.PUBLIC_SUPABASE_ANON_KEY);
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
