import { request, pruebas, id, email, password, token, otro, sql, jwt } from './cuentas.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
let adicionales = 0;
await request('/auth/signup', 422, 'POST', null, { email: 'alta@example.invalid', password });
const ficha = {
  titulo: 'Prueba',
  fecha: '2026-01-01',
  lugar: 'Tepeapulco',
  descripcion: 'Cobertura de prueba',
  publicado: false,
  foto2: null,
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
const edge = 'http://127.0.0.1:15435/';
const guardar = (campos = {}, orig) => ({
  accion: 'guardar',
  ficha: { ...ficha, ...campos },
  id: orig?.id,
  version: orig?.version,
});
async function medios(credencial, body, code = 200, query = '') {
  const res = await fetch(edge + query, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(credencial ? { Authorization: 'Bearer ' + credencial } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(
    res.status,
    code,
    'medios ' + (body?.accion ?? 'foto') + ' ' + res.status + ' esperado ' + code,
  );
  adicionales++;
  return body ? res.json() : res;
}
await (await import('./recuperacion.mjs')).ensayo(medios, guardar, edge);
const total = () =>
  Number(sql("select count(*) from storage.objects where bucket_id='zh-coberturas'"));
await medios(null, guardar(), 401);
await medios(otro, guardar(), 403);
assert.equal(await request('/rpc/uso_fotos', 200, 'POST', otro, {}), null);
for (const [k, v] of Object.entries({
  titulo: '<script>texto</script>',
  lugar: ' ',
  descripcion: 'x'.repeat(3001),
  video: 'javascript:prueba',
  fecha: '2026-02-30',
  foto3: ficha.foto1,
}))
  await medios(token, guardar({ [k]: v }), 400);
const alterada = Buffer.from(ficha.foto1, 'base64');
alterada.writeUInt16LE(4000, 26);
for (const val of [
  'AAAA',
  'A'.repeat(245764),
  Buffer.from('<svg/>').toString('base64'),
  alterada.toString('base64'),
])
  await medios(token, guardar({ foto1: val }), 422);
await medios(token, guardar({ foto1: null, foto2: ficha.foto1 }), 400);
assert.equal(total(), 0);
const { registro: row } = await medios(token, guardar({ foto2: ficha.foto1 }));
assert.equal(row.fotos, 2);
assert.equal(total(), 2);
assert.equal(
  await request('/rpc/uso_fotos', 200, 'POST', token, {}),
  2 * Buffer.from(ficha.foto1, 'base64').length,
);
const filtro = ruta + '?id=eq.' + row.id;
const foto = '?id=' + row.id + '&foto=1&v=';
const storage = 'http://127.0.0.1:15434/object/zh-coberturas/';
for (const rol of [undefined, otro, token]) {
  if (rol !== token) {
    assert.deepEqual(await request(filtro, 200, 'GET', rol), []);
    await medios(rol, null, 404, foto + '1');
  }
  for (const method of ['PATCH', 'DELETE'])
    await request(
      filtro,
      rol ? 403 : 401,
      method,
      rol,
      method === 'PATCH' ? { publicado: true } : undefined,
    );
  for (const method of ['GET', 'POST', 'DELETE']) {
    const res = await fetch(
      storage +
        (method === 'POST'
          ? row.id + '/' + randomUUID().replaceAll('-', '') + '/1.webp'
          : row.foto1),
      {
        method,
        headers: {
          Authorization: 'Bearer ' + (rol ?? process.env.ZH_ANON),
          'Content-Type': 'image/webp',
        },
        body: method === 'POST' ? Buffer.from(ficha.foto1, 'base64') : undefined,
      },
    );
    assert.ok([400, 401, 403, 404].includes(res.status), 'Storage ' + method + ' ' + res.status);
    adicionales++;
    await res.body.cancel();
  }
}
assert.equal(total(), 2);
const temporal = row.id + '/' + randomUUID().replaceAll('-', '') + '/1.webp';
const carga = await fetch(storage + temporal, {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'image/webp' },
  body: Buffer.from(ficha.foto1, 'base64'),
});
assert.ok(carga.ok);
adicionales++;
assert.equal((await medios(token, { accion: 'limpiar' })).retiradas, 0);
// Solo en el contenedor desechable se simula el paso de 25 horas.
sql("update storage.objects set created_at=now()-interval '25 hours'");
assert.equal((await medios(token, { accion: 'limpiar' })).retiradas, 1);
assert.equal(total(), 2);
const recibida = await medios(token, null, 200, foto + '1');
assert.match(recibida.headers.get('cache-control'), /no-store/);
assert.equal(recibida.headers.has('etag'), false);
assert.deepEqual(Buffer.from(await recibida.arrayBuffer()), Buffer.from(ficha.foto1, 'base64'));
await medios(token, guardar(), 409);
assert.equal(total(), 2);
const { registro: publicada } = await medios(token, guardar({ publicado: true }, row));
assert.equal(publicada.version, 2);
assert.equal(total(), 1);
assert.equal((await request(filtro, 200))[0].id, row.id);
await medios(token, guardar({}, row), 409);
assert.equal(total(), 1);
const fotoPublica = await medios(null, null, 200, foto + '2');
const etiqueta = fotoPublica.headers.get('etag');
assert.match(etiqueta, /^"[a-f0-9]{64}"$/);
assert.match(fotoPublica.headers.get('cache-control'), /private, no-cache.*must-revalidate/);
await fotoPublica.body.cancel();
const validar = () => fetch(edge + foto + '2', { headers: { 'If-None-Match': etiqueta } });
const sinCambios = await validar();
assert.equal(sinCambios.status, 304);
assert.equal((await sinCambios.arrayBuffer()).byteLength, 0);
const { registro: oculta } = await medios(token, guardar({}, publicada));
const retirada = await validar();
assert.equal(retirada.status, 404);
assert.match(retirada.headers.get('cache-control'), /no-store/);
console.log('Foto autorizada 200, revalidación 304 sin cuerpo, retirada 404, borrador sin caché.');
await medios(null, null, 404, foto + '2');
await medios(null, null, 404, foto + '3');
await medios(otro, { accion: 'eliminar', id: row.id, version: 3 }, 403);
assert.equal(total(), 1);
sql('update zh_privado.administradores set exigir_mfa=true');
assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
await medios(token, guardar(), 403);
sql('update zh_privado.administradores set exigir_mfa=false');
await medios(token, { accion: 'eliminar', id: row.id, version: oculta.version });
assert.equal(total(), 0);
assert.equal(sql("select has_table_privilege('authenticated','coberturas','TRUNCATE')"), 'f');
await request('/chat_messages', 401);
await request('/chat_settings', 403, 'GET', otro);
await request('/chat_messages', 403, 'POST', token, { message: 'prueba' });
sql(
  "insert into public.coberturas(titulo,fecha,lugar,descripcion,video) select 'x'||i,date '2026-01-01','H','d','abcdefghijk' from generate_series(1,300) i",
);
assert.equal(sql('select count(*) from public.coberturas'), '300');
await medios(token, guardar(), 400);
sql('delete from public.coberturas');
sql("update auth.sessions set not_after=now()-interval '1 minute' where user_id='" + id + "'");
assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
sql("update auth.sessions set not_after=null where user_id='" + id + "'");
await request('/auth/logout?scope=local', 204, 'POST', token, {});
assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
console.log(pruebas + adicionales + ' solicitudes HTTP verificadas');
if (process.env.ZH_UI) await (await import('./panel.mjs')).probar(email, password);
