import { id, token, otro, request, sql, jwt } from './cuentas.mjs';
import { randomUUID } from 'node:crypto';
import { pin } from './totp-local.mjs';
import assert from 'node:assert/strict';

// Solo en la pila efímera. El operador verificó por otra vía la nueva identidad.
// Retirar primero el permiso incluso si la sesión anterior sigue firmada.
const permitido = (t) => request('/rpc/es_editor', 200, 'POST', t, {});
assert.equal(await permitido(token), true);
sql("delete from zh_privado.administradores where usuario='" + id + "'");
assert.equal(await permitido(token), false);
await request('/auth/logout?scope=global', 204, 'POST', token, {});
assert.equal(sql("select count(*) from auth.sessions where user_id='" + id + "'"), '0');
const email = 'recuperacion@example.invalid',
  password = randomUUID();
const u = await request('/auth/admin/users', 200, 'POST', jwt, {
  email,
  password,
  email_confirm: true,
});
assert.match(u.id, /^[0-9a-f-]{36}$/);
const { access_token: base } = await request('/auth/token?grant_type=password', 200, 'POST', null, {
  email,
  password,
});
const f = await request('/auth/factors', 200, 'POST', base, {
  factor_type: 'totp',
  friendly_name: 'Reemplazo',
  issuer: 'Local',
});
const ruta = '/auth/factors/' + f.id;
const c = await request(ruta + '/challenge', 200, 'POST', base, {});
const { access_token: verificado } = await request(ruta + '/verify', 200, 'POST', base, {
  challenge_id: c.id,
  code: pin(f.totp.secret),
});
assert.equal(await permitido(verificado), false);
sql("insert into zh_privado.administradores(usuario,exigir_mfa) values('" + u.id + "',true)");
for (const t of [token, base, otro]) assert.equal(await permitido(t), false);
assert.equal(await permitido(verificado), true);
console.log(
  'Relevo autorizado con TOTP previo al permiso. Sesión antigua, AAL1 y tercero denegados.',
);
