import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { origen, redLocal } from './red-local.mjs';
import { email, password, sql, request, token } from './cuentas.mjs';
import { pin } from './totp-local.mjs';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const fallos = [];
  const telefono = () =>
    browser.newContext({
      locale: 'es-MX',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
  let ctx = await telefono();
  async function abrir(url = origen + 'admin/') {
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => fallos.push(e.name));
    await redLocal(p);
    await p.goto(url);
    return p;
  }
  let p = await abrir();
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const campo = (name) => p.locator('[name=' + name + ']');
  const acceso = async (clave) => {
    await campo('email').fill(email);
    await campo('password').fill(clave);
    await btn('Iniciar sesión').click();
  };
  const menu = async (op) => {
    await btn('Menú').click();
    await btn(op).click();
  };
  let ultimo;
  async function confirmar(secreto, accion = 'Verificar código') {
    await campo('codigo').waitFor();
    while (pin(secreto) === ultimo) await p.waitForTimeout(500);
    ultimo = pin(secreto);
    await campo('codigo').fill(ultimo);
    await btn(accion).click();
  }
  async function alta(etiqueta, mensaje) {
    await btn(etiqueta).click();
    const secreto = await p.locator('.secreto').textContent();
    await confirmar(secreto);
    await p.getByText(mensaje, { exact: true }).waitFor();
    await btn('Ver dispositivos').click();
    return secreto;
  }
  await acceso(password);
  await menu('Seguridad');
  await btn('Activar verificación').click();
  await btn('Cancelar').click();
  await btn('Activar verificación').waitFor();
  assert.equal(sql('select count(*) from auth.mfa_factors'), '0');
  await btn('Activar verificación').click();
  await campo('codigo').waitFor();
  await menu('Inicio');
  await menu('Seguridad');
  p.once('dialog', (d) => d.accept());
  await btn('Descartar vinculación incompleta').click();
  await btn('Activar verificación').waitFor();
  assert.equal(sql('select count(*) from auth.mfa_factors'), '0');
  await alta('Activar verificación', 'Verificación activada');
  await expect(p.getByRole('button', { name: /Retirar/ })).toHaveCount(0);
  const respaldo = await alta('Vincular otro dispositivo', 'Dispositivo vinculado');
  await btn('Retirar Principal').waitFor();
  assert.equal(sql("select count(*) from auth.mfa_factors where status='verified'"), '2');
  assert.equal(await request('/rpc/es_editor', 200, 'POST', token, {}), false);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  if (process.env.ZH_CAPTURAS)
    await p.screenshot({ path: process.env.ZH_CAPTURAS + '/Dispositivos.png', fullPage: true });
  console.log('Alta cancelada sin residuos. Dos autenticadores verificados en vista móvil.');
  const anterior = p;
  // Los dos dispositivos no comparten almacenamiento ni notificaciones de cierre.
  ctx = await telefono();
  p = await abrir();
  await acceso(password);
  await campo('autenticador').selectOption({ label: 'Respaldo' });
  await confirmar(respaldo);
  await menu('Seguridad');
  await btn('Retirar Principal').click();
  p.once('dialog', (d) => d.dismiss());
  await campo('codigo').fill('123456');
  await btn('Confirmar retirada').click();
  await expect(btn('Confirmar retirada')).toBeEnabled();
  assert.equal(sql("select count(*) from auth.mfa_factors where status='verified'"), '2');
  p.once('dialog', (d) => d.accept());
  await confirmar(respaldo, 'Confirmar retirada');
  await p.getByText(/Dispositivo retirado/).waitFor();
  await expect(p.getByRole('button', { name: /Retirar/ })).toHaveCount(0);
  assert.equal(sql("select count(*) from auth.mfa_factors where status='verified'"), '1');
  assert.equal(sql('select exigir_mfa from zh_privado.administradores'), 't');
  await anterior.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await anterior.getByRole('button', { name: 'Iniciar sesión' }).waitFor();
  console.log(
    'Entrada con respaldo, cancelación, retirada confirmada y revocación de la sesión anterior.',
  );
  await menu('Cerrar sesión');
  await btn('Olvidé mi contraseña').click();
  await campo('email').fill(email);
  await btn('Enviar enlace').click();
  await p.getByText(/Si la cuenta/).waitFor();
  const mail = async (ruta) => (await fetch('http://127.0.0.1:15433/api/v1/' + ruta)).json();
  await expect.poll(async () => (await mail('messages')).total).toBe(1);
  const correo = await mail('message/' + (await mail('messages')).messages[0].ID);
  const enlace = new URL(correo.HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
  assert.equal(enlace.origin, 'http://127.0.0.1:15432');
  const r = await fetch(enlace, { redirect: 'manual' });
  const retorno = new URL(r.headers.get('location'));
  assert.equal(retorno.origin, new URL(origen).origin);
  p = await abrir(retorno.href);
  await campo('codigo').waitFor();
  await expect(campo('password')).toHaveCount(0);
  await confirmar(respaldo);
  const nueva = randomUUID();
  await campo('password').fill(nueva);
  await btn('Guardar contraseña').click();
  await acceso(nueva);
  await confirmar(respaldo);
  await btn('Nueva cobertura').waitFor();
  assert.deepEqual(fallos, []);
  console.log(
    'Recuperación en segunda pestaña con PKCE y TOTP. Nueva contraseña aceptada con el segundo factor.',
  );
} finally {
  await browser.close();
}
