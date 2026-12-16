import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
const sql = (command) =>
  execFileSync(
    'docker',
    [
      'compose',
      '-f',
      'tests/seguridad/compose.yaml',
      'exec',
      '-T',
      'db',
      'psql',
      '-U',
      'postgres',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      command,
    ],
    { encoding: 'utf8' },
  ).trim();
const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const payload = [
  enc({ alg: 'HS256', typ: 'JWT' }),
  enc({ role: 'service_role', exp: Math.floor(Date.now() / 1000) + 300 }),
].join('.');
const jwt =
  payload + '.' + createHmac('sha256', process.env.ZH_JWT).update(payload).digest('base64url');
let pruebas = 0;
async function request(path, status, method = 'GET', token, body) {
  const auth = path.startsWith('/auth');
  const res = await fetch('http://127.0.0.1:' + (auth ? '15432' + path.slice(5) : '15431' + path), {
    method,
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  assert.equal(
    res.status,
    status,
    method + ' ' + path + ' ' + res.status + ' ' + (data?.code ?? ''),
  );
  pruebas++;
  return data;
}
const password = randomUUID(),
  email = 'editor@example.invalid';
await request('/auth/signup', 422, 'POST', null, { email, password });
async function cuenta(email) {
  const { id } = await request('/auth/admin/users', 200, 'POST', jwt, {
    email,
    password,
    email_confirm: true,
  });
  assert.match(id, /^[0-9a-f-]{36}$/);
  const login = await request('/auth/token?grant_type=password', 200, 'POST', null, {
    email,
    password,
  });
  return { id, token: login.access_token };
}
const { id, token } = await cuenta(email),
  otro = (await cuenta('otro@example.invalid')).token;
sql("insert into zh_privado.administradores(usuario) values('" + id + "')");
const ficha = {
  titulo: 'Prueba',
  fecha: '2026-01-01',
  lugar: 'Tepeapulco',
  descripcion: '<img src=x onerror=alert(1)>',
  video: 'abcdefghijk',
  foto1: (await sharp('src/assets/portada.jpeg').resize(320).webp().toBuffer()).toString('base64'),
};
const ruta = '/coberturas';
assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), true);
assert.equal(await request('/rpc/es_editor', 200, 'POST', otro, {}), false);
await request('/administradores', 404, 'GET', otro);
await request(ruta, 401, 'POST', null, ficha);
await request(ruta, 403, 'POST', otro, ficha);
await request(ruta, 403, 'POST', token, { ...ficha, cupo: 1 });
for (const bad of [
  { foto1: 'abcd' },
  { foto1: null, foto2: ficha.foto1 },
  { foto1: 'A'.repeat(245764) },
  { video: 'javascript:alert(1)' },
  { titulo: ' ' },
  { descripcion: 'x'.repeat(3001) },
  { fecha: '2026-02-30' },
])
  await request(ruta, 400, 'POST', token, { ...ficha, ...bad });
await request(ruta, 400, 'POST', token, { ...ficha, foto3: ficha.foto1 });
const [row] = await request(ruta, 201, 'POST', token, {
  ...ficha,
  foto2: ficha.foto1,
});
assert.equal(row.fotos, 2);
const filtro = ruta + '?id=eq.' + row.id;
for (const rol of [undefined, otro])
  assert.deepEqual(await request(filtro + '&select=foto1', 200, 'GET', rol), []);
const actualizar = (rol, campos) => request(filtro + '&version=eq.1', 200, 'PATCH', rol, campos);
assert.deepEqual(await actualizar(otro, { publicado: true }), []);
assert.equal((await actualizar(token, { publicado: true }))[0].version, 2);
assert.deepEqual(await actualizar(token, { titulo: 'Edición obsoleta' }), []);
assert.equal((await request(filtro, 200))[0].titulo, 'Prueba');
assert.deepEqual(await request(filtro, 200, 'DELETE', otro), []);
sql('update zh_privado.administradores set exigir_mfa=true');
assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
await request(ruta, 403, 'POST', token, ficha);
sql('update zh_privado.administradores set exigir_mfa=false');
assert.equal((await request(filtro, 200, 'DELETE', token)).length, 1);
assert.equal(sql("select has_table_privilege('authenticated','coberturas','TRUNCATE')"), 'f');
await request('/chat_messages', 401);
await request('/chat_settings', 403, 'GET', otro);
await request('/chat_messages', 403, 'POST', token, { message: 'prueba' });
sql(
  "insert into public.coberturas(titulo,fecha,lugar,descripcion,video) select 'x',date '2026-01-01','H','d','abcdefghijk' from generate_series(1,300)",
);
assert.equal(sql('select count(*) from public.coberturas'), '300');
await request(ruta, 400, 'POST', token, ficha);
sql('delete from public.coberturas');
console.log(pruebas + ' solicitudes HTTP verificadas');
if (process.env.ZH_UI) await (await import('./panel.mjs')).probar(email, password);
