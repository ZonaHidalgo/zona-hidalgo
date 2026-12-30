import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { origen, redLocal } from './red-local.mjs';
import { email, sql, token, otro, request } from './cuentas.mjs';
import { pin } from './totp-local.mjs';

const rpc = (nombre, t) => request('/rpc/' + nombre, 200, 'POST', t, {});
assert.equal(await rpc('es_editor', token), false);
assert.equal(await rpc('activacion_pendiente', token), true);
assert.equal(await rpc('activacion_pendiente', otro), false);
await request('/rpc/activacion_pendiente', 401, 'POST', null, {});
assert.equal(sql('select exigir_mfa from zh_privado.administradores'), 't');
assert.equal(
  sql(
    "select count(*) from pg_constraint where conname='segundo_factor_obligatorio' and convalidated",
  ),
  '1',
);
assert.deepEqual(
  await request('/contacto?id=eq.true', 200, 'PATCH', token, { correo: 'prueba@example.invalid' }),
  [],
);
assert.equal(
  (
    await fetch('http://127.0.0.1:15435/', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{}',
    })
  ).status,
  403,
);
console.log('AAL1 sin acceso editorial. Activación exclusiva del titular pendiente.');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-MX' });
  const abrir = async (url) => {
    const p = await ctx.newPage();
    await redLocal(p);
    p.setDefaultTimeout(9000);
    await p.goto(url);
    return p;
  };
  let p = await abrir(origen + 'admin/');
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const campo = (n) => p.locator('[name=' + n + ']');
  await btn('Olvidé mi contraseña').click();
  await campo('email').fill(email);
  await btn('Enviar enlace').click();
  await p.getByText(/Si la cuenta/).waitFor();
  const mail = async (ruta) => (await fetch('http://127.0.0.1:15433/api/v1/' + ruta)).json();
  await expect.poll(async () => (await mail('messages')).total).toBeGreaterThan(0);
  const m = await mail('message/' + (await mail('messages')).messages[0].ID);
  const link = new URL(m.HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
  assert.equal(link.origin, 'http://127.0.0.1:15432');
  const r = await fetch(link, { redirect: 'manual' });
  const url = new URL(r.headers.get('location'));
  assert.equal(url.origin, new URL(origen).origin);
  p = await abrir(url.href);
  await btn('Activar verificación').click();
  const secret = await p.locator('.secreto').textContent();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  const primer = pin(secret);
  await campo('codigo').fill(primer);
  await btn('Verificar código').click();
  const nueva = randomUUID();
  await campo('password').fill(nueva);
  await btn('Guardar contraseña').click();
  await btn('Iniciar sesión').waitFor();
  assert.equal(await rpc('es_editor', token), false);
  await campo('email').fill(email);
  await campo('password').fill(nueva);
  await btn('Iniciar sesión').click();
  await campo('codigo').waitFor();
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  while (pin(secret) === primer) await p.waitForTimeout(400);
  await campo('codigo').fill(pin(secret));
  await btn('Verificar código').click();
  await btn('Nueva cobertura').waitFor();
  await btn('Menú').click();
  await btn('Cerrar sesión').click();
  await btn('Iniciar sesión').waitFor();
  console.log(
    'Activación móvil por PKCE, TOTP antes de la primera contraseña, entrada AAL2 y cierre verificados.',
  );
} finally {
  await browser.close();
}
