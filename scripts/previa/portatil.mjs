// Empaqueta el sitio público y la demo, sin credenciales de usuario ni acceso a Auth.
// Solamente se incluyen estilos, scripts y recursos locales de la compilación.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { createHash } from 'node:crypto';

export async function empaquetar(dir) {
  const leer = (ruta) => readFileSync(join(dir, ruta), 'utf8');
  const recurso = (ruta) => join(dir, 'dist/_astro', basename(ruta));
  function uri(ruta) {
    const mime = {
      '.woff2': 'font/woff2',
      '.webp': 'image/webp',
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
    }[extname(ruta)];
    if (!mime) throw Error('Formato desconocido: ' + ruta);
    return 'data:' + mime + ';base64,' + readFileSync(recurso(ruta)).toString('base64');
  }
  const plantillas = [];
  const scripts = [];
  for (const [clave, ruta] of Object.entries({
    inicio: 'scripts/previa/inicio.html',
    sitio: 'dist/index.html',
    demo: 'dist/demo.html',
  })) {
    const html = leer(ruta);
    let estilo = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
    for (const [, href] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
      estilo += readFileSync(recurso(href), 'utf8').replace(
        /url\(([^)]+)\)/g,
        (_, src) => 'url(' + uri(src) + ')',
      );
    }
    const cuerpo = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
    for (const [, attrs, inline] of cuerpo.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      const src = attrs.match(/src="([^"]+)"/)?.[1];
      let js = inline;
      if (src === '/inicio.js') js = leer('scripts/previa/inicio.js');
      else if (src) {
        const b = await build({
          entryPoints: [recurso(src)],
          bundle: true,
          write: false,
          format: 'esm',
          minify: true,
          plugins: [
            {
              name: 'sin-precarga-remota',
              setup(ctx) {
                ctx.onLoad({ filter: /\.js$/ }, ({ path }) => ({
                  contents: readFileSync(path, 'utf8').replace(
                    /__vite__mapDeps\(\[[\d,]*\]\)/g,
                    '[]',
                  ),
                }));
              },
            },
          ],
        });
        js = b.outputFiles[0].text;
      }
      scripts.push(
        "if(document.body.dataset.vista==='" +
          clave +
          "'){\n" +
          js.replace(/<\/script/gi, '<\\/script') +
          '\n}',
      );
    }
    const cuerpoLocal = cuerpo
      .replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
      .replace(/ srcset="[^"]+"/g, '')
      .replace(
        /(src|href|data-fondo)="(\/zona-hidalgo\/_astro\/[^"]+)"/g,
        (_, attr, url) => attr + '="' + uri(url) + '"',
      );
    plantillas.push(
      '<template id="v-' + clave + '"><style>' + estilo + '</style>' + cuerpoLocal + '</template>',
    );
  }
  scripts.unshift(`const q=new URLSearchParams(location.search);
  const vista=q.get('vista')==='demo'?'demo':(q.get('vista')==='sitio'||q.has('cobertura'))&&sessionStorage.getItem('zh-publica')?'sitio':'inicio';
  document.body.dataset.vista=vista;
  if(vista==='sitio')document.body.id='inicio';
  const contenido=document.getElementById('v-'+vista).content;
  document.body.replaceChildren(contenido);`);
  const hashes = scripts.map(
    (js) =>
      "'sha256-" + createHash('sha256').update(js.replaceAll('\r\n', '\n')).digest('base64') + "'",
  );
  const csp =
    "default-src 'none'; script-src " +
    hashes.join(' ') +
    "; connect-src https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
  const pagina =
    '<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="' +
    csp +
    '"><title>Zona Hidalgo Radio · Revisión privada</title></head><body>' +
    plantillas.join('') +
    scripts.map((js) => '<script type="module">' + js + '</script>').join('') +
    '</body></html>';
  writeFileSync(
    join(dir, 'Zona-Hidalgo-Privada.html'),
    pagina + '\n<!-- ' + leer('dist/archivo-OFL.txt').replaceAll('--', '- -') + ' -->',
  );
}
