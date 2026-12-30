// Vista temporal para el escritorio Cloud con GoTrue y Storage locales.
// Nunca utilizar el proxy con un despliegue ni exponer estos puertos.
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join, extname } from 'node:path';

const host = '127.0.0.1:4322',
  origen = 'http://' + host;
const dominio = 'https://xqakbslqwrujbiezzvqm.supabase.co';
const base = '/zona-hidalgo/';
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
assert(/^zh_prueba_\d+$/.test(process.env.COMPOSE_PROJECT_NAME) && process.env.ZH_VISTA === '1');
const carpeta = process.env.ZH_FOTOS === '1' ? process.env.ZH_DIRECTORIO_ENSAYO : 'dist';
const archivos = new Map();
for (const ruta of readdirSync(carpeta, { recursive: true })) {
  if (!tipos[extname(ruta)] || !/^(_astro\/[\w.-]+|(?:admin\/)?index\.html)$/.test(ruta)) continue;
  let bytes = readFileSync(join(carpeta, ruta));
  if (/\.(js|html)$/.test(ruta)) {
    const s = bytes.toString().replaceAll(dominio, origen);
    assert(!/sb_publishable_(?!local\b)[a-z\d_-]{20,}/i.test(s));
    bytes = Buffer.from(s);
  }
  archivos.set(base + ruta.replace(/index\.html$/, ''), { bytes, tipo: tipos[extname(ruta)] });
}
assert([...archivos.values()].some((a) => a.bytes.includes('sb_publishable_local')));
const { email } = await import('./cuentas.mjs');
// El emulador no acepta credenciales del proyecto alojado. Solo la firma
// efímera del ensayo local, sin omitir la autorización propia de medios.
function jwtLocal(authorization) {
  const partes = /^Bearer ([\w-]+\.[\w-]+)\.([\w-]+)$/.exec(authorization ?? '');
  if (!partes || !process.env.ZH_JWT) return false;
  const firma = createHmac('sha256', process.env.ZH_JWT).update(partes[1]).digest('base64url');
  if (firma !== partes[2]) return false;
  const datos = JSON.parse(Buffer.from(partes[1].split('.')[1], 'base64url').toString());
  return ['anon', 'authenticated'].includes(datos.role) && datos.exp > Date.now() / 1000;
}
export const server = createServer(async (req, res) => {
  const fin = (status) => {
    res.writeHead(status, { 'Cache-Control': 'no-store' });
    res.end();
  };
  try {
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origen))
      return fin(403);
    const u = new URL(req.url, origen);
    if (u.origin !== origen) return fin(403);
    const a = archivos.get(u.pathname);
    if (a && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': a.tipo,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(a.bytes);
      return;
    }
    const auth =
      /^\/auth\/v1\/(?:recover|token|logout|user|factors(?:\/[a-f0-9-]+(?:\/(?:challenge|verify))?)?)$/.test(
        u.pathname,
      );
    const rest =
      /^\/rest\/v1\/(?:directorio|contacto|coberturas|cartelera|rpc\/(?:es_editor|exigir_segundo_factor|activacion_pendiente|uso_fotos))$/.test(
        u.pathname,
      );
    const medios = u.pathname === '/functions/v1/medios';
    if (!auth && !rest && !medios) return fin(404);
    if (medios && process.env.ZH_FOTOS === '1') {
      if (req.headers.apikey !== 'sb_publishable_local' || !jwtLocal(req.headers.authorization))
        return fin(401);
      if (req.method === 'POST' && req.headers.origin !== origen) return fin(403);
    }
    const destino =
      'http://127.0.0.1:' +
      (auth ? 15432 : rest ? 15431 : 15435) +
      (medios ? '/' : u.pathname.slice(8)) +
      u.search;
    let peso = 0;
    const partes = [];
    for await (const p of req) {
      peso += p.length;
      if (peso > 520000) return fin(413);
      partes.push(p);
    }
    const headers = {};
    for (const k of [
      'content-type',
      'authorization',
      'prefer',
      'range',
      'range-unit',
      'accept',
      'origin',
      'if-none-match',
      'x-supabase-api-version',
    ])
      if (req.headers[k]) headers[k] = req.headers[k];
    const respuesta = await fetch(destino, {
      method: req.method,
      headers,
      body: peso ? Buffer.concat(partes) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    const h = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    for (const k of ['content-type', 'content-range', 'etag', 'cache-control'])
      if (respuesta.headers.has(k)) h[k] = respuesta.headers.get(k);
    res.writeHead(respuesta.status, h);
    res.end(Buffer.from(await respuesta.arrayBuffer()));
  } catch {
    if (!res.headersSent) fin(502);
    else res.end();
  }
});
server.listen(4322, '127.0.0.1', () =>
  console.log('Vista aislada lista', origen + base + 'admin/', email),
);
const cierre = setTimeout(() => server.close(), 3600000);
server.once('close', () => clearTimeout(cierre));
