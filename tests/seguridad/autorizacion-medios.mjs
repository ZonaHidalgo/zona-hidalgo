// Exclusivo de la pila local con MFA obligatorio. No se imprimen tokens, códigos ni cabeceras.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { pin } from './totp-local.mjs';

assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^zh_prueba_\d+$/);
assert.equal(process.env.ZH_INTEGRACION, '1');
const { request, sql, token, otro, jwt } = await import('./cuentas.mjs');
assert.equal(
  sql(
    "select count(*) from pg_constraint where conrelid='zh_privado.administradores'::regclass and conname='segundo_factor_obligatorio' and convalidated",
  ),
  '1',
);
async function verificar(t) {
  const f = await request('/auth/factors', 200, 'POST', t, {
    factor_type: 'totp',
    friendly_name: 'Prueba',
    issuer: 'Local',
  });
  const ruta = '/auth/factors/' + f.id;
  const c = await request(ruta + '/challenge', 200, 'POST', t, {});
  const { access_token } = await request(ruta + '/verify', 200, 'POST', t, {
    challenge_id: c.id,
    code: pin(f.totp.secret),
  });
  return access_token;
}
const url = 'http://127.0.0.1:15435/';
const foto1 = (await sharp('src/assets/portada.jpeg').resize(96).webp().toBuffer()).toString(
  'base64',
);
const ficha = {
  titulo: 'Ensayo de acceso',
  fecha: '2026-01-01',
  lugar: 'Hidalgo',
  descripcion: 'Prueba',
  video: 'abcdefghijk',
  publicado: false,
  foto1,
  foto2: null,
};
const alta = { accion: 'guardar', ficha };
let pruebas = 0;
async function medios(credencial, esperado, operacion = alta) {
  const foto = typeof operacion === 'string';
  const r = await fetch(url + (foto ? operacion : ''), {
    method: foto ? 'GET' : 'POST',
    redirect: 'error',
    headers: {
      origin: 'http://127.0.0.1:4322',
      'Content-Type': 'application/json',
      apikey: 'sb_publishable_local',
      ...(credencial ? { Authorization: 'Bearer ' + credencial } : {}),
    },
    body: foto ? undefined : JSON.stringify(operacion),
  });
  pruebas++;
  assert.ok(
    [esperado].flat().includes(r.status),
    'Caso ' + pruebas + ': HTTP ' + r.status + ' esperado ' + esperado,
  );
  if (!r.ok) {
    assert.deepEqual(await r.json(), {});
    return;
  }
  if (foto) {
    assert.equal(Buffer.from(await r.arrayBuffer()).toString('base64'), foto1);
    return;
  }
  return (await r.json()).registro;
}
const anonAlternativo = execFileSync(process.execPath, ['tests/seguridad/firma.mjs', 'anon'], {
  encoding: 'utf8',
});
assert.ok(anonAlternativo !== process.env.ZH_ANON);
for (const t of [
  null,
  process.env.ZH_ANON,
  anonAlternativo,
  jwt,
  'sb_publishable_local',
  'sb_secret_simulada',
  'malformado',
])
  await medios(t, 401);
await medios(token, 403);
await medios(otro, 403);
const ajeno = await verificar(otro);
await medios(ajeno, 403);
assert.equal(sql('select count(*) from storage.objects'), '0');
assert.equal(sql('select count(*) from public.coberturas'), '0');
console.log(
  'Sin sesión, claves API y credenciales inválidas rechazadas. AAL1 y AAL2 sin permiso no escriben.',
);
const editor = await verificar(token);
await medios(token, 403);
const r = await medios(editor, 200);
const ruta = '?id=' + r.id + '&foto=1&v=';
for (const t of [null, process.env.ZH_ANON, token, ajeno]) await medios(t, 404, ruta + r.version);
await medios(editor, 200, ruta + r.version);
const publicar = {
  accion: 'guardar',
  id: r.id,
  version: r.version,
  conservar: true,
  ficha: { ...ficha, publicado: true, foto1: null },
};
const publicado = await medios(editor, 200, publicar);
for (const t of [null, process.env.ZH_ANON]) await medios(t, 200, ruta + publicado.version);
console.log('AAL2 del titular válido. Borrador privado y lectura pública controlada por RLS.');
const borrar = { accion: 'eliminar', id: r.id, version: publicado.version };
await medios(ajeno, 403, borrar);
await medios(token, 403, { accion: 'limpiar' });
await request('/auth/logout?scope=local', 204, 'POST', editor, {});
await medios(editor, [401, 403], borrar);
assert.equal(sql('select count(*) from storage.objects'), '1');
assert.equal(sql('select count(*) from public.coberturas'), '1');
console.log('Sesión revocada rechazada y datos conservados. Solicitudes a medios:', pruebas);
