// Ejecutar como proceso aislado tras node scripts/codec.mjs, sin permisos de red.
// deno run --no-config --allow-env=SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY tests/seguridad/codec-edge.mjs
import assert from 'node:assert/strict';

Object.defineProperty(Uint8Array, 'fromBase64', { value: undefined });
Deno.env.set('SUPABASE_URL', 'https://prueba.invalid');
Deno.env.set('SUPABASE_ANON_KEY', 'visitante');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'servicio');
let handler;
Deno.serve = (_, fn) => {
  handler = fn;
};
const foto =
  'UklGRjgAAABXRUJQVlA4ICwAAACQAQCdASoDAAIAAUAmJaACdLoAA5gA/vLrf8b4gvavH/20P/1of/rQ/6UAAA==';
let subidas = 0;
globalThis.fetch = async (url, opciones) => {
  const ruta = new URL(url).pathname;
  if (ruta === '/auth/v1/user') return Response.json({ id: 'prueba' });
  if (ruta === '/rest/v1/rpc/es_editor') return Response.json(true);
  if (ruta.startsWith('/storage/v1/object/zh-coberturas/')) {
    assert.deepEqual(
      opciones.body,
      Uint8Array.from(atob(foto), (c) => c.charCodeAt(0)),
    );
    subidas++;
    return Response.json({});
  }
  if (ruta === '/rest/v1/coberturas') return Response.json([{}]);
  throw Error('Solicitud inesperada');
};
await import('../../supabase/functions/medios/index.ts');
const url = 'https://prueba.invalid/functions/v1/medios';
const origin = 'https://zonahidalgo.github.io';
const preflight = await handler(new Request(url, { method: 'OPTIONS', headers: { origin } }));
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
console.log('Arranque y OPTIONS 204 sin Uint8Array.fromBase64');

async function guardar(foto1, token) {
  const ficha = {
    titulo: 'Prueba',
    lugar: 'Hidalgo',
    descripcion: 'Prueba',
    fecha: '2026-12-01',
    video: 'abcdefghijk',
    publicado: false,
    foto1,
    foto2: null,
  };
  const res = await handler(
    new Request(url, {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }),
      },
      body: JSON.stringify({ accion: 'guardar', ficha }),
    }),
  );
  return res.status;
}
assert.equal(await guardar(foto), 401);
assert.equal(await guardar(foto.slice(0, 48), 'editor'), 422);
const alterada = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0));
new DataView(alterada.buffer).setUint16(26, 1441, true);
assert.equal(await guardar(btoa(String.fromCharCode(...alterada)), 'editor'), 422);
assert.equal(subidas, 0);
assert.equal(await guardar(foto, 'editor'), 200);
assert.equal(subidas, 1);
console.log(
  'POST sin sesión 401, WebP truncado y ancho excesivo 422, WebP válido 200 con servicios simulados',
);
