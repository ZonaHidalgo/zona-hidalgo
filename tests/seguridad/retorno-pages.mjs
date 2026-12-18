// Ejercita la URL canónica sin resolver el dominio de Pages ni contactar al proyecto.
// Solo se sirve el HTML compilado y se aceptan tres rutas de Auth de la pila efímera.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';
const pages = 'https://zonahidalgo.github.io';
const panel = pages + '/zona-hidalgo/admin/';
const auth = 'http://127.0.0.1:15432';
const buzón = async (ruta) =>
  (await fetch('http://127.0.0.1:15433/api/v1/' + ruta, { redirect: 'error' })).json();

export async function verificarRetorno(browser, email, carpeta) {
  assert.equal(email, 'editor@example.invalid');
  const contexto = await browser.newContext({ serviceWorkers: 'block' });
  const rechazos = [];
  let solicitudes = 0;
  try {
    await contexto.route('**/*', async (route) => {
      const r = route.request(),
        u = new URL(r.url());
      if (u.origin === pages && r.method() === 'GET') {
        if (u.pathname === new URL(panel).pathname)
          return route.fulfill({ path: join(carpeta, 'admin/index.html') });
        if (/^\/zona-hidalgo\/_astro\/[\w.-]+$/.test(u.pathname))
          return route.fulfill({ path: join(carpeta, u.pathname.slice(14)) });
      }
      if (
        u.origin !== 'https://xqakbslqwrujbiezzvqm.supabase.co' ||
        !['POST /auth/v1/recover', 'POST /auth/v1/token', 'GET /auth/v1/user'].includes(
          r.method() + ' ' + u.pathname,
        )
      ) {
        rechazos.push(u.pathname);
        return route.abort();
      }
      if (u.pathname.endsWith('/recover')) {
        solicitudes++;
        assert.equal(u.searchParams.get('redirect_to'), panel);
      }
      const local = await fetch(auth + u.pathname.slice(8) + u.search, {
        method: r.method(),
        headers: r.headers(),
        body: r.postDataBuffer() ?? undefined,
        redirect: 'error',
      });
      return route.fulfill({
        status: local.status,
        headers: { 'access-control-allow-origin': pages, 'content-type': 'application/json' },
        body: Buffer.from(await local.arrayBuffer()),
      });
    });
    assert.equal((await buzón('messages')).total, 0);
    const p = await contexto.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(panel);
    await p.getByRole('button', { name: 'Olvidé mi contraseña' }).click();
    await p.fill('[name=email]', email);
    await p.getByRole('button', { name: 'Enviar enlace' }).click();
    await p.getByText(/Si la cuenta/).waitFor();
    await expect.poll(async () => (await buzón('messages')).total).toBe(1);
    const mensaje = await buzón('message/' + (await buzón('messages')).messages[0].ID);
    const enlace = new URL(mensaje.HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
    assert.equal(enlace.origin, auth);
    const salto = await fetch(enlace, { redirect: 'manual' });
    const destino = new URL(salto.headers.get('location'));
    assert(destino.origin + destino.pathname === panel && destino.searchParams.has('code'));
    const otra = await contexto.newPage();
    await otra.goto(destino.href);
    await otra.getByRole('heading', { name: 'Verifica tu identidad' }).waitFor({ timeout: 8000 });
    assert(otra.url() === panel);
    await expect(otra.locator('[name=password]')).toHaveCount(0);
    assert.equal(solicitudes, 1);
    assert.equal(rechazos.length, 0);
    console.log(
      'Ruta final simulada de Pages y Auth local. Un solo correo capturado, retorno PKCE limpio, MFA obligatorio.',
    );
  } finally {
    await contexto.close();
  }
}
