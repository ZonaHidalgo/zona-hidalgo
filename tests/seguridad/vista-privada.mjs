import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
const carpeta = resolve(process.argv[2] || 'dist-privada');
const { crearVista } = await import(pathToFileURL(carpeta + '/scripts/previa/servidor.mjs'));
const api = 'https://xqakbslqwrujbiezzvqm.supabase.co';
const local = 'http://127.0.0.1:3000';
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY;
const apikey = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const id = '44444444-4444-4444-8444-444444444444';
const respuestas = [];
const servidor = crearVista(async (url, op) => {
  respuestas.push(
    url.startsWith(api + '/functions/v1/medios?') &&
      op.redirect === 'error' &&
      Object.keys(op.headers).length === 2 &&
      op.headers.apikey === apikey &&
      op.headers.authorization === 'Bearer ' + anon,
  );
  return new Response(readFileSync('logo-radio.webp'), {
    headers: { 'content-type': 'image/webp' },
  });
});
servidor.listen(3000, '127.0.0.1');
await once(servidor, 'listening');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const ruta = local + '/functions/v1/medios?id=' + id + '&foto=1&v=1';
  const headers = { apikey, authorization: 'Bearer ' + anon };
  for (const [url, op, estado] of [
    [ruta, {}, 401],
    [ruta, { method: 'POST', headers }, 405],
    [ruta + '&url=a', { headers }, 400],
    [ruta, { headers: { ...headers, origin: 'https://otro.example' } }, 403],
    [local + '/scripts/anon-publica.mjs', {}, 404],
  ]) {
    assert.equal((await fetch(url, op)).status, estado);
  }
  assert.equal(respuestas.length, 0);
  for (const inicio of ['http://127.0.0.1:4799/', local + '/']) {
    const archivo = inicio !== local + '/';
    const p = await browser.newPage({ viewport: { width: archivo ? 390 : 1440, height: 844 } });
    p.setDefaultTimeout(4500);
    const errores = [];
    p.on('pageerror', (e) => errores.push(e.message.slice(0, 120)));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 135));
    });
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin === local) return r.continue();
      if (archivo && u.origin === new URL(inicio).origin)
        return r.fulfill({ path: carpeta + '/Zona-Hidalgo-Privada.html' });
      if (
        u.origin !== api ||
        r.request().method() !== 'GET' ||
        r.request().headers().apikey !== apikey
      )
        return r.abort();
      const dato = {
        telefono: '521234567890',
        whatsapp: '521234567890',
        correo: 'prueba@example.org',
        youtube: 'https://youtube.com/@prueba',
        instagram: null,
        tiktok: null,
        facebook: null,
        twitch: null,
      };
      const dir = {
        id,
        clase: 'patrocinador',
        nombre: 'Prueba aislada',
        foto1: archivo ? null : 'imagen',
        version: 1,
        descripcion: 'Prueba',
      };
      return r.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: u.pathname.endsWith('contacto')
          ? [dato]
          : u.pathname.endsWith('directorio')
            ? [dir]
            : [],
      });
    });
    try {
      await p.goto(inicio);
      await p.locator('#demo').click();
      await expect(p.locator('h1')).toContainText('Panel editorial');
      await p.goto(inicio);
      await p.locator('#publica').fill('sb_secret_simulada');
      await p.locator('#conectar').click();
      await expect(p.locator('[role=status]')).toContainText('Revisa');
      await p.locator('#publica').fill(apikey);
      if (!archivo) await p.locator('#anon').fill(anon);
      await p.locator('#conectar').click();
      await p.locator('#sitio').click();
      await expect(p.locator('#patrocinadores h3')).toHaveText('Prueba aislada');
      await expect(p.locator('[data-correo]').first()).toHaveText('prueba@example.org');
      if (!archivo) {
        const img = p.locator('#patrocinadores img');
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((n) => n.naturalWidth)).toBeGreaterThan(0);
        assert.deepEqual(respuestas, [true]);
        await p.goto(inicio);
        await p.locator('#panel').click();
        await expect(p.locator('h1')).toHaveText('Iniciar sesión');
      }
      await p.goto(inicio);
      await p.locator('#cerrar').click();
      assert(
        await p.evaluate(
          () => !sessionStorage.getItem('zh-publica') && !sessionStorage.getItem('zh-anon'),
        ),
      );
      assert.deepEqual(errores, []);
      console.log(archivo ? 'HTML móvil OK' : 'Servidor, puente y acceso en escritorio OK');
    } finally {
      if (errores.length) console.log(errores.slice(0, 3));
      await p.close();
    }
  }
} finally {
  await browser.close();
  servidor.close();
}
