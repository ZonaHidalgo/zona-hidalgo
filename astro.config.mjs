import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://zonahidalgo.github.io',
  base: '/zona-hidalgo/',
  trailingSlash: 'always',
  output: 'static',
  vite: { plugins: [tailwindcss()] },
  build: { inlineStylesheets: 'never' },
});
