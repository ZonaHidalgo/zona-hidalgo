import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
export async function probar(email, password) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4500);
    const origen = 'http://127.0.0.1:4322/zona-hidalgo/';
    const api = 'https://xqakbslqwrujbiezzvqm.supabase.co';
    let caida = false;
    await page.route('**/*', async (route) => {
      const r = route.request(),
        u = new URL(r.url());
      if (u.origin === new URL(origen).origin) return route.continue();
      if (u.origin !== api || caida) return route.abort();
      const auth = u.pathname.startsWith('/auth/v1/');
      if (!auth && !u.pathname.startsWith('/rest/v1/')) return route.abort();
      const headers = r.headers();
      delete headers.host;
      const destino =
        'http://127.0.0.1:' +
        (auth ? '15432' : '15431') +
        u.pathname.replace(/^\/(auth|rest)\/v1/, '') +
        u.search;
      const response = await fetch(destino, {
        headers,
        method: r.method(),
        body: r.postDataBuffer() ?? undefined,
        redirect: 'manual',
      });
      console.log(r.method(), u.pathname, response.status);
      await route.fulfill({
        status: response.status,
        headers: {
          'access-control-allow-origin': '*',
          'content-type': response.headers.get('content-type') || 'application/json',
        },
        body: Buffer.from(await response.arrayBuffer()),
      });
    });
    const btn = (name) => page.getByRole('button', { name, exact: true });
    const input = (name) => page.locator('[name=' + name + ']');
    page.on('pageerror', (err) => console.log('Error navegador', err.name));
    try {
      await page.goto(origen + 'admin/');
      await input('email').waitFor();
      await page.evaluate(async () => {
        const img = new Image();
        img.src = document.querySelector('main').dataset.fondo;
        await img.decode();
        await document.fonts.ready;
      });
      await page.screenshot({ path: '/tmp/zh-inicio.png' });
      const login = async (pass) => {
        await input('email').fill(email);
        await input('password').fill(pass);
        await btn('Iniciar sesión').click();
        await btn('Nueva cobertura').waitFor();
      };
      await login(password);
      await btn('Nueva cobertura').click();
      await input('titulo').fill('Prueba <script>texto</script>');
      await input('fecha').fill('2026-12-16');
      await input('lugar').fill('Hidalgo');
      await input('descripcion').fill('<img src=x onerror=alert(1)>');
      await input('video').fill('https://youtu.be/abcdefghijk');
      const file = page.locator('input[type=file]');
      await file.setInputFiles(['src/assets/portada.jpeg', 'src/assets/Argel.jpg']);
      await page.getByText('Fotos listas para guardar.').waitFor();
      console.log('Imágenes', await page.locator('.pieza span').allTextContents());
      await btn('Guardar borrador').click();
      await page.getByText('Borrador guardado.').waitFor();
      await page.getByTitle('Editar').click();
      await btn('Publicar').click();
      await page.getByText('Cobertura publicada.').waitFor();
      await page.getByTitle('Compartir').click();
      const url = await input('enlace').inputValue();
      assert(url.startsWith(origen + '?cobertura='));
      await page.goto(url);
      await expect(page.locator('.coberturas article h3')).toHaveText(
        'Prueba <script>texto</script>',
      );
      await expect(page.locator('.coberturas img')).toHaveCount(2);
      await expect(page.locator('.coberturas a')).toHaveAttribute(
        'href',
        'https://www.youtube.com/watch?v=abcdefghijk',
      );
      caida = true;
      await page.reload();
      await expect(page.locator('#galeria')).toContainText('no está disponible');
      await expect(page.locator('.radio-fija')).toBeVisible();
      caida = false;
      await page.goto(origen + 'admin/');
      await page.getByTitle('Editar').click();
      page.once('dialog', (d) => d.accept());
      await btn('Eliminar').click();
      await page.getByText('Cobertura eliminada.').waitFor();
      await btn('Cerrar sesión').click();
      await btn('Olvidé mi contraseña').click();
      await input('email').fill(email);
      await btn('Enviar enlace').click();
      await page.getByText(/Si la cuenta/).waitFor();
      const correo = async (ruta) => (await fetch('http://127.0.0.1:15433/api/v1/' + ruta)).json();
      await expect.poll(async () => (await correo('messages')).total).toBe(1);
      const msg = await correo('message/' + (await correo('messages')).messages[0].ID);
      const link = new URL(msg.HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
      assert.equal(link.origin, 'http://127.0.0.1:15432');
      const res = await fetch(link, { redirect: 'manual' });
      const destino = new URL(res.headers.get('location'));
      assert.equal(destino.origin, new URL(origen).origin);
      await page.goto(destino.href);
      await input('password').fill(password + 'Nuevo');
      await btn('Guardar contraseña').click();
      await btn('Iniciar sesión').waitFor();
      await login(password + 'Nuevo');
      console.log('Flujo Auth, CRUD, galería, caída y recuperación verificados.');
    } catch (e) {
      console.log(
        (await page.locator('body').innerText()).slice(0, 490).replaceAll(email, 'cuenta'),
      );
      throw new Error('Falló el navegador: ' + e.message.split('\n')[0].split('http')[0]);
    }
  } finally {
    await browser.close();
  }
}
