// Ejecutar como proceso aislado tras node scripts/codec.mjs, sin permisos de red.
// deno run --no-config --allow-env=SUPABASE_URL,SUPABASE_PUBLISHABLE_KEYS,SUPABASE_SECRET_KEYS tests/seguridad/codec-edge.mjs
import assert from 'node:assert/strict';

Object.defineProperty(Uint8Array, 'fromBase64', { value: undefined });
Deno.env.set('SUPABASE_URL', 'https://prueba.invalid');
const publica = 'sb_publishable_prueba';
const privada = 'sb_secret_prueba';
Deno.env.set('SUPABASE_PUBLISHABLE_KEYS', JSON.stringify({ default: publica }));
Deno.env.set('SUPABASE_SECRET_KEYS', JSON.stringify({ default: privada }));
// Solo datos de prueba. La firma y los factores reales se prueban en la pila desechable.
const id = crypto.randomUUID();
const datos = {
  role: 'authenticated',
  sub: id,
  session_id: crypto.randomUUID(),
  aal: 'aal2',
  exp: Math.floor(Date.now() / 1000) + 120,
};
const simular = (obj) =>
  'e30.' +
  btoa(JSON.stringify(obj)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') +
  '.prueba';
const editor = simular(datos);
let llamadas = 0;
let estado = 'normal';
let handler;
Deno.serve = (_, fn) => {
  handler = fn;
};
const foto =
  'UklGRjgAAABXRUJQVlA4ICwAAACQAQCdASoDAAIAAUAmJaACdLoAA5gA/vLrf8b4gvavH/20P/1of/rQ/6UAAA==';
let subidas = 0;
globalThis.fetch = async (url, opciones) => {
  const ruta = new URL(url).pathname;
  llamadas++;
  const h = opciones.headers;
  if (ruta === '/auth/v1/user' || ruta === '/rest/v1/rpc/es_editor') {
    assert.equal(h.get('apikey'), publica);
    assert.equal(h.get('Authorization'), 'Bearer ' + editor);
    if (ruta === '/auth/v1/user') {
      if (estado === 'rechazo') return Response.json({}, { status: 403 });
      if (estado === 'caida') return Response.json({}, { status: 500 });
      return Response.json({ id: estado === 'identidad' ? crypto.randomUUID() : id });
    }
    return Response.json(estado !== 'sin-permiso');
  }
  assert.equal(h.get('Authorization'), null);
  if (ruta === '/rest/v1/coberturas' && opciones.method === undefined) {
    assert.equal(h.get('apikey'), publica);
    return Response.json([]);
  }
  assert.equal(h.get('apikey'), privada);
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
        apikey: 'sb_publishable_cliente',
        'content-type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }),
      },
      body: JSON.stringify({ accion: 'guardar', ficha }),
    }),
  );
  return res.status;
}
for (const credencial of [
  null,
  publica,
  privada,
  simular({ role: 'anon' }),
  simular({ ...datos, role: 'service_role' }),
  simular({ ...datos, sub: null }),
  simular({ ...datos, session_id: null }),
  simular({ ...datos, exp: 1 }),
  simular({ ...datos, is_anonymous: true }),
]) {
  assert.equal(await guardar(foto, credencial), 401);
}
assert.equal(llamadas, 0);
for (const [modo, codigo] of [
  ['rechazo', 401],
  ['identidad', 401],
  ['sin-permiso', 403],
  ['caida', 503],
]) {
  estado = modo;
  assert.equal(await guardar(foto, editor), codigo);
}
estado = 'normal';
assert.equal(subidas, 0);
const lectura = await handler(
  new Request(url + '?id=' + id + '&foto=1&v=1', {
    headers: { origin, apikey: 'sb_publishable_cliente' },
  }),
);
assert.equal(lectura.status, 404);
console.log(
  'Claves modernas separadas, API keys sin sesión rechazadas antes de Auth, identidad, permisos y caída de Auth verificados.',
);
assert.equal(await guardar(foto.slice(0, 48), editor), 422);
const alterada = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0));
new DataView(alterada.buffer).setUint16(26, 1441, true);
assert.equal(await guardar(btoa(String.fromCharCode(...alterada)), editor), 422);
assert.equal(subidas, 0);
assert.equal(await guardar(foto, editor), 200);
assert.equal(subidas, 1);
console.log(
  'POST sin sesión 401, WebP truncado y ancho excesivo 422, WebP válido 200 con servicios simulados',
);
