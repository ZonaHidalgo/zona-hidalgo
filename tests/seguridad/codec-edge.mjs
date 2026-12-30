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

// En un alta, cero objetos al final también puede significar compensación de subidas.
// Reproducir los 400 sin registrar cabeceras, datos de la cuenta ni contenido binario.
const fichaQA = {
  titulo: 'QA-F6',
  lugar: 'Tepeapulco, Hidalgo',
  fecha: '2026-12-29',
  descripcion: 'Prueba interna de almacenamiento y recuperación de fotografías.',
  video: 'abcdefghijk',
  foto1: foto,
  foto2: foto,
  publicado: false,
};
const servicio = globalThis.fetch;
const rechazo = ['foto1', 'foto2', 'insertar', 'limpiar'];
for (const [fallo, esperadas, codigo, mensaje, motivo] of [
  ['auth', []],
  ['permiso', []],
  ['contrato', []],
  ['foto1', ['foto1'], null, null, 'almacenamiento'],
  ['foto2', ['foto1', 'foto2', 'limpiar'], null, null, 'almacenamiento'],
  ['revalidar', ['foto1', 'foto2', 'limpiar']],
  ['insertar', rechazo, 'P0001', 'QA: ventana cerrada', 'ventana'],
  ['insertar', rechazo, 'P0001', 'QA: solo borrador QA-F6', 'proteccion'],
  ['insertar', rechazo, 'P0001', 'Límite de coberturas alcanzado', 'cupo'],
  ['insertar', rechazo, '23514', 'detalle interno', 'restriccion'],
  ['insertar', rechazo, 'PGRST204', 'detalle interno', 'insercion'],
  ['insertar', rechazo, null, null, 'insercion'],
  ['ninguno', ['foto1', 'foto2', 'insertar']],
]) {
  const etapas = [];
  const objetos = new Set();
  globalThis.fetch = async (destino, opciones) => {
    const ruta = new URL(destino).pathname;
    if (
      (ruta === '/auth/v1/user' && fallo === 'auth') ||
      (ruta === '/rest/v1/rpc/es_editor' &&
        (fallo === 'permiso' || (fallo === 'revalidar' && objetos.size === 2)))
    )
      return Response.json({}, { status: 400 });
    if (ruta === '/storage/v1/object/zh-coberturas' && opciones.method === 'DELETE') {
      etapas.push('limpiar');
      for (const nombre of JSON.parse(opciones.body).prefixes) objetos.delete(nombre);
      return Response.json([]);
    }
    const nombre = ruta.split('/storage/v1/object/zh-coberturas/')[1];
    const etapa = nombre
      ? nombre.endsWith('/1.webp')
        ? 'foto1'
        : 'foto2'
      : ruta === '/rest/v1/coberturas'
        ? 'insertar'
        : null;
    if (etapa) {
      etapas.push(etapa);
      if (etapa === fallo)
        return Response.json(
          { code: codigo, message: mensaje, details: 'fila privada' },
          { status: 400 },
        );
      if (nombre) objetos.add(nombre);
    }
    return servicio(destino, opciones);
  };
  const ficha = fallo === 'contrato' ? { ...fichaQA, extra: true } : fichaQA;
  const respuesta = await handler(
    new Request(url, {
      method: 'POST',
      headers: {
        origin,
        authorization: 'Bearer ' + editor,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ accion: 'guardar', conservar: false, ficha }),
    }),
  );
  assert.deepEqual(etapas, esperadas);
  assert.equal(respuesta.status, fallo === 'ninguno' ? 200 : 400);
  if (fallo !== 'ninguno') assert.deepEqual(await respuesta.json(), motivo ? { motivo } : {});
  assert.equal(objetos.size, fallo === 'ninguno' ? 2 : 0);
}
globalThis.fetch = servicio;
console.log(
  'Alta QA con dos WebP y 400 en Auth, RPC, contrato, Storage 1/2 y PostgREST comprobados.',
);
