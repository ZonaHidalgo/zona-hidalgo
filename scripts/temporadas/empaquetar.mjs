import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const leer = (path) => readFileSync(path, 'utf8');
const html = leer('dist/index.html');
const ruta = (url) => 'dist/_astro/' + basename(url);
const uri = (url) =>
  'data:' +
  (url.endsWith('woff2') ? 'font/woff2' : 'image/webp') +
  ';base64,' +
  readFileSync(ruta(url)).toString('base64');
const estilo = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map((m) => leer(ruta(m[1])))
  .join('\n')
  .replace(/url\(([^)]+)\)/g, (_, url) => 'url(' + uri(url) + ')');
const hero = html
  .match(/<section class="hero"[\s\S]*?<\/canvas>/)[0]
  .replace(/ srcset="[^"]+"/g, '')
  .replace(/src="(\/zona-hidalgo\/_astro\/[^"]+)"/g, (_, url) => 'src="' + uri(url) + '"');
const js = (
  await build({
    entryPoints: ['scripts/temporadas/control.ts'],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
  })
).outputFiles[0].text;
const doc = leer('scripts/temporadas/demo.html')
  .replace('HUELLA', createHash('sha256').update(js).digest('base64'))
  .replace('ESTILOS', () => estilo)
  .replace('PORTADA', () => hero)
  .replace('CONTROL', () => js);
assert(
  !/supabase\.co|sb_secret_|sb_publishable_|\/zona-hidalgo\/_astro\/|<script src|@gmail\.com/.test(
    doc,
  ),
);
assert(
  hero.includes('youtube.com') && hero.includes('radiostream123.com') && hero.includes('trineo'),
);
mkdirSync('dist-privada', { recursive: true });
writeFileSync('dist-privada/Temporadas.html', doc);
