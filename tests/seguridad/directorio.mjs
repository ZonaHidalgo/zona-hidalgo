import { permisos } from './perfiles.mjs';
import { editar } from './edicion.mjs';
import { request, sql, email, password, token } from './cuentas.mjs';
import { origen, redLocal } from './red-local.mjs';
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// Simula la aplicación del usuario exclusivamente para la cuenta desechable de GoTrue local.
function pin(clave) {
  const bits = Array.from(clave.replaceAll('=', ''), (c) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'),
  ).join('');
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const firma = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))))
    .update(contador)
    .digest();
  return String((firma.readUInt32BE(firma[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
await permisos();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ locale: 'es-MX', viewport: { width: 1440, height: 1000 } });
  const fallos = [];
  page.on('pageerror', (e) => fallos.push(e.name));
  page.setDefaultTimeout(7000);
  await redLocal(page);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const input = (name) => page.locator('[name=' + name + ']');
  const login = async () => {
    await input('email').fill(email);
    await input('password').fill(password);
    await btn('Iniciar sesión').click();
  };
  await page.goto(origen + 'admin/');
  await login();
  await btn('Seguridad').click();
  await btn('Activar verificación').click();
  await input('codigo').waitFor();
  assert(
    await page
      .locator('img.miniatura')
      .evaluate((img) => img.decode().then(() => img.naturalWidth > 0)),
  );
  const clave = await page.locator('code.secreto').textContent();
  await input('codigo').fill(pin(clave));
  await btn('Verificar código').click();
  await page.getByText('Verificación activada').waitFor();
  assert.equal(sql('select exigir_mfa from zh_privado.administradores'), 't');
  assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
  await btn('Cerrar sesión').click();
  await login();
  await input('codigo').waitFor();
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  const anterior = pin(clave);
  await input('codigo').fill(anterior === '000000' ? '000001' : '000000');
  await btn('Verificar código').click();
  await page.getByText(/No pudimos verificar el acceso/).waitFor();
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  while (pin(clave) === anterior) await page.waitForTimeout(600);
  await input('codigo').fill(pin(clave));
  await btn('Verificar código').click();
  await btn('Nueva cobertura').waitFor();
  console.log(
    'TOTP verificado, contraseña anterior sin acceso, código incorrecto rechazado y nueva sesión AAL2.',
  );
  await editar(page);
  assert.deepEqual(fallos, []);
} finally {
  await browser.close();
}
