import { build } from 'esbuild';
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
const data = (file) => readFileSync(file).toString('base64');
const webp = async (width) =>
  (await sharp('src/assets/portada.jpeg').resize(width).webp().toBuffer()).toString('base64');
const css =
  readFileSync('src/styles/panel.css', 'utf8').replace(
    '../../mantenimiento/archivo-latin.woff2',
    'data:font/woff2;base64,' + data('mantenimiento/archivo-latin.woff2'),
  ) +
  'main{--foto:url(data:image/webp;base64,' +
  (await webp(1440)) +
  ')}';
const js = await build({
  entryPoints: ['tests/demo/demo.ts'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  define: { 'import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY': 'undefined' },
});
const html = `<!doctype html><html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'"><title>Demo local · Zona Hidalgo Radio</title><style>${css}</style></head><body><img hidden id="marca" alt="Zona Hidalgo Radio" src="data:image/webp;base64,${data('logo-radio.webp')}"><img hidden id="ejemplo" alt="" src="data:image/webp;base64,${await webp(640)}"><main></main><script>${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`;
writeFileSync(process.argv[2] ?? '/tmp/Zona-Hidalgo-Panel.html', html);
