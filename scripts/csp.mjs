import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

// Pages no permite cabeceras arbitrarias. Calcular sobre el HTML final para no
// habilitar scripts inline genéricos ni retrasar la precarga.
export async function proteger({ dir }) {
  const ruta = new URL('index.html', dir);
  const html = await readFile(ruta, 'utf8');
  const hashes = [];
  for (const [, atributos, contenido] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc=/.test(atributos)) continue;
    hashes.push(
      "'sha256-" +
        createHash('sha256').update(contenido.replaceAll('\r\n', '\n')).digest('base64') +
        "'",
    );
  }
  const dominio = 'https://xqakbslqwrujbiezzvqm.supabase.co';
  const politica = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "script-src 'self' " + hashes.join(' '),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: " + dominio + '/functions/v1/medios',
    "connect-src 'self' " + dominio + ' https://api.counterapi.dev',
  ].join('; ');
  if (!html.includes('<head>')) throw Error('No se pudo agregar CSP');
  await writeFile(
    ruta,
    html.replace(
      '<head>',
      '<head><meta http-equiv="Content-Security-Policy" content="' + politica + '">',
    ),
  );
}
