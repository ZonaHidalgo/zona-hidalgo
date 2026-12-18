// Solo para la revisión privada. Pages usa el origen admitido por medios directamente.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { validarAnon } from '../anon-publica.mjs';

const host = process.env.CODEX_PREVIEW_HOST;
if (host && !/^[a-z0-9-]+\.chatgpt\.site$/.test(host))
  throw Error('Host de vista privada inválido');
const origen = host ? 'https://' + host : 'http://127.0.0.1:3000';
const permitidos = new Set(host ? [host, 'localhost:3000', '127.0.0.1:3000'] : ['127.0.0.1:3000']);
const destino = 'https://xqakbslqwrujbiezzvqm.supabase.co/functions/v1/medios';
const tipos = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
};
const archivos = new Map([
  ['/', './inicio.html'],
  ['/inicio.js', './inicio.js'],
  ['/demo/', '../../dist/demo.html'],
  ['/zona-hidalgo/', '../../dist/index.html'],
  ['/zona-hidalgo/admin/', '../../dist/admin/index.html'],
]);

async function foto(q, req, res, solicitar) {
  const { apikey, authorization } = req.headers;
  const token = authorization?.match(/^Bearer ([\w.-]+)$/)?.[1];
  if (!token || !/^sb_publishable_[\w-]{20,150}$/.test(apikey ?? ''))
    return res.writeHead(401).end();
  try {
    validarAnon(token);
  } catch {
    return res.writeHead(401).end();
  }
  const dir = q.has('tabla');
  if (
    q.size !== (dir ? 4 : 3) ||
    (dir && q.get('tabla') !== 'directorio') ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(q.get('id') ?? '') ||
    !/^[12]$/.test(q.get('foto') ?? '') ||
    !/^[1-9]\d{0,9}$/.test(q.get('v') ?? '')
  )
    return res.writeHead(400).end();

  // No se reenvían cookies, datos del panel, cabeceras arbitrarias ni redirecciones.
  const r = await solicitar(destino + '?' + q, {
    headers: { apikey, authorization },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (r.status !== 200 || r.headers.get('content-type')?.split(';')[0] !== 'image/webp') {
    await r.body?.cancel();
    return res.writeHead([401, 403, 404, 429].includes(r.status) ? r.status : 502).end();
  }
  const partes = [];
  let longitud = 0;
  for await (const parte of r.body) {
    longitud += parte.length;
    if (longitud > 184320) return res.writeHead(413).end();
    partes.push(parte);
  }
  res.writeHead(200, { 'Content-Type': 'image/webp' }).end(Buffer.concat(partes));
}

export function crearVista(solicitar = fetch) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!permitidos.has(req.headers.host)) return res.writeHead(403).end();
    if (req.method !== 'GET') return res.writeHead(405).end();
    try {
      const u = new URL(req.url, origen);
      if (u.origin !== origen) return res.writeHead(403).end();
      const ruta = u.pathname;
      // Cloud y los enlaces de recuperación llegan desde otro origen.
      // Solo admitir navegaciones de primer nivel hacia las dos páginas de entrada.
      const entrada =
        host &&
        (ruta === '/' || ruta === '/zona-hidalgo/admin/') &&
        req.headers['sec-fetch-mode'] === 'navigate' &&
        req.headers['sec-fetch-dest'] === 'document';
      if (
        !entrada &&
        ((req.headers.origin && req.headers.origin !== origen) ||
          !['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site']))
      )
        return res.writeHead(403).end();
      if (ruta === '/functions/v1/medios') return await foto(u.searchParams, req, res, solicitar);
      const archivo =
        archivos.get(ruta) ??
        (/^\/zona-hidalgo\/_astro\/[\w.-]+$/.test(ruta) ? '../../dist/' + ruta.slice(14) : null);
      if (!archivo || !tipos[extname(archivo)]) return res.writeHead(404).end();
      const datos = await readFile(new URL(archivo, import.meta.url));
      res.writeHead(200, { 'Content-Type': tipos[extname(archivo)] }).end(datos);
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 502).end();
    }
  });
}
if (import.meta.main)
  crearVista().listen(3000, host ? '0.0.0.0' : '127.0.0.1', () =>
    console.log('Vista privada en ' + origen),
  );
