// Prueba de interfaz con respuestas sintéticas. Ninguna petición sale del navegador.
import { chromium, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preparar, retorno, ruta } from '../../scripts/activacion/panel.mjs';
const tmp = mkdtempSync(join(tmpdir(), 'panel-simulado-'));
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const dir = join(tmp, 'panel');
  await preparar(dir, 'sb_publishable_simulada_para_entorno_local');
  const pagina = await navegador.newPage({ serviceWorkers: 'block' });
  let permiso = false,
    estado = 503,
    cierres = 0;
  const origen = new URL(retorno).origin;
  await pagina.route('**/*', async (r) => {
    const { origin, pathname } = new URL(r.request().url());
    if (origin === origen && pathname.startsWith(ruta))
      return r.fulfill({
        path: join(dir, pathname.slice(ruta.length) + (pathname.endsWith('/') ? 'index.html' : '')),
      });
    const headers = { 'access-control-allow-origin': origen };
    if (pathname === '/rest/v1/rpc/activacion_pendiente')
      return r.fulfill({ headers, json: false });
    if (pathname === '/auth/v1/user' && r.request().method() === 'PUT')
      return r.fulfill({ headers, status: 429, json: { message: 'Límite simulado' } });
    if (pathname === '/auth/v1/user')
      return r.fulfill({
        headers,
        json: { id: 'simulada', email: 'prueba@example.invalid', factors: [] },
      });
    if (pathname === '/rest/v1/rpc/es_editor')
      return r.fulfill({
        headers,
        status: estado,
        json: estado === 200 ? permiso : { message: 'Interrupción simulada' },
      });
    if (pathname === '/auth/v1/logout') {
      cierres++;
      return r.fulfill({ headers, status: 204 });
    }
    return r.abort();
  });
  await pagina.addInitScript(() => {
    if (sessionStorage.getItem('iniciada')) return;
    sessionStorage.setItem('iniciada', '1');
    sessionStorage.setItem(
      'zh-temporal-editor-v1',
      JSON.stringify({
        user: { id: 'simulada' },
        access_token: crypto.randomUUID(),
        refresh_token: crypto.randomUUID(),
        expires_at: Math.floor(Date.now() / 1000) + 1800,
      }),
    );
  });
  await pagina.goto(retorno);
  await expect(pagina.getByText(/Recupera la conexión y recarga/)).toBeVisible();
  expect(cierres).toBe(0);
  await expect(pagina.getByText('Nueva cobertura')).toHaveCount(0);
  estado = 200;
  permiso = true;
  await pagina.evaluate(() => sessionStorage.setItem('zh-temporal-cambio-pendiente', '1'));
  await pagina.reload();
  await pagina.fill('[name=password]', crypto.randomUUID());
  await pagina.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(pagina.getByText(/Demasiados intentos/)).toBeVisible();
  await expect(pagina.locator('[name=password]')).toHaveValue('');
  await expect(pagina.getByText('Nueva cobertura')).toHaveCount(0);
  permiso = false;
  await pagina.reload();
  await expect.poll(() => cierres).toBe(1);
  await expect(pagina.getByText('Nueva cobertura')).toHaveCount(0);
  console.log('Interrupción sin apertura ni cierre indebido. Permiso denegado con cierre.');
} finally {
  await navegador.close();
  rmSync(tmp, { recursive: true, force: true });
}
