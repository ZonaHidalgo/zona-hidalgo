import { chromium, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const html = readFileSync(process.argv[2] ?? '/tmp/Zona-Hidalgo-Panel.html', 'utf8');
const url = 'http://127.0.0.1:4799/demo/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({
      locale: 'es-MX',
      viewport: { width, height: width === 1440 ? 1000 : 844 },
      hasTouch: width < 400,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(3000);
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errores.push('Solicitud externa');
    });
    const btn = (name) => page.getByRole('button', { name, exact: true });
    const input = (name) => page.locator('[name=' + name + ']');
    const check = async (tipo) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: '/tmp/zh-' + tipo + width + '.png', fullPage: true });
      const resultado = await page.evaluate(async () => ({
        ancho: document.documentElement.scrollWidth,
        axe: (
          await window.axe.run({
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          })
        ).violations.map((v) => [v.id, v.nodes[0].target]),
      }));
      console.log(width, tipo, resultado.ancho, JSON.stringify(resultado.axe));
      assert.equal(resultado.ancho, width);
      assert.deepEqual(resultado.axe, []);
    };
    await page
      .context()
      .route('**/*', (r) =>
        r.request().url().startsWith(url)
          ? r.fulfill({ contentType: 'text/html', body: html })
          : r.abort(),
      );
    await page.goto(url);
    await page.evaluate(readFileSync('node_modules/axe-core/axe.min.js', 'utf8'));
    await check('Portada');
    await btn('Explorar el panel').click();
    await page.getByText('Coberturas recientes').waitFor();
    await check('Panel');
    if (width < 400) {
      await btn('Menú').click();
      await btn('Programas').click();
      await page.getByText(/20:00/).waitFor();
      await btn('Menú').click();
      await btn('Coberturas').click();
    }
    await btn('Nueva cobertura').click();
    await check('Editor');
    await btn('Guardar borrador').click();
    await expect(input('titulo')).toBeFocused();
    await expect(page.locator('form [aria-invalid=true]')).toHaveCount(5);
    await check('Validacion');
    await input('titulo').fill('Revisión de prueba');
    await input('fecha').fill('2026-12-12');
    await input('lugar').fill('Hidalgo');
    await input('descripcion').fill('<img src=x onerror=alert(1)>');
    await input('video').fill('https://youtube.com.ejemplo.invalid/watch?v=abcdefghijk');
    await btn('Vista previa').click();
    await expect(page.locator('dialog')).toHaveCount(0);
    await input('video').fill('https://youtu.be/abcdefghijk');
    const file = page.locator('[type=file]');
    await file.setInputFiles({
      name: 'falsa.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('texto'),
    });
    await page.getByText(/Selecciona una fotografía/).waitFor();
    await file.setInputFiles([
      'src/assets/portada.jpeg',
      'src/assets/Argel.jpg',
      'src/assets/Argel.jpg',
    ]);
    await page.getByText(/Solo se admiten/).waitFor();
    await file.setInputFiles(['src/assets/portada.jpeg', 'src/assets/Argel.jpg']);
    await page.getByText(/Fotos listas/).waitFor();
    await input('descripcion').fill('Cobertura local de prueba.');
    await btn('Vista previa').click();
    await expect(page.locator('dialog img')).toHaveCount(2);
    await btn('Cerrar').click();
    await btn('Guardar borrador').click();
    await page.getByText('Borrador guardado.').waitFor();
    await page.getByRole('button', { name: /Editar · Revisión/ }).click();
    await btn('Quitar 2').click();
    await btn('Publicar').click();
    await page.getByRole('button', { name: /Compartir · Revisión/ }).click();
    const link = await input('enlace').inputValue();
    await btn('Cerrar').click();
    const tab = await page.context().newPage();
    await tab.goto(link);
    await expect(tab.locator('dialog img')).toHaveCount(1, { timeout: 2000 });
    await tab.close();
    await page.getByRole('button', { name: /Editar · Revisión/ }).click();
    page.once('dialog', (d) => d.accept());
    await btn('Eliminar').click();
    await page.getByText('Cobertura eliminada.').waitFor();
    for (const [menu, nuevo] of [
      ['Agenda', 'Nuevo evento'],
      ['Videos', 'Añadir video'],
    ]) {
      if (width < 400) await btn('Menú').click();
      await btn(menu).click();
      await btn(nuevo).click();
      await check(menu);
      await input('titulo').fill('Prueba local ' + menu);
      if (menu === 'Agenda') {
        await input('inicio').fill('2099-12-01T18:15');
        await input('lugar').fill('Hidalgo');
      } else await input('video').fill('https://youtu.be/abcdefghijk');
      await btn('Publicar').click();
      await page.getByText('Cambios publicados.').waitFor();
      await btn('Editar').click();
      page.once('dialog', (d) => d.accept());
      await btn('Eliminar').click();
      await page.getByText('Elemento eliminado.').waitFor();
    }
    const ir = async (nombre) => {
      if (width < 400) await btn('Menú').click();
      await btn(nombre).click();
    };
    for (const [menu, nueva] of [
      ['Programas', 'Nuevo programa'],
      ['Equipo', 'Añadir integrante'],
      ['Patrocinadores', 'Añadir patrocinador'],
    ]) {
      await ir(menu);
      await btn(nueva).click();
      await check(menu);
      const nombre = 'Ejemplo local ' + menu;
      await input('nombre').fill(nombre);
      await input('descripcion').fill('Ejercicio de prueba.');
      if (menu === 'Programas') {
        await page.getByLabel('Sábado').check();
        await input('inicio').fill('20:30');
        await input('fin').fill('22:00');
        await btn('Publicar').click();
        await page.getByText(/Este horario coincide/).waitFor();
        await input('inicio').fill('21:30');
      }
      if (menu === 'Patrocinadores') {
        await input('enlace').fill('https://example.org');
        await file.setInputFiles('src/assets/Argel.jpg');
        await page.getByText('Imagen lista para guardar.').waitFor();
      }
      await btn('Publicar').click();
      await page.getByText('Cambios publicados.').waitFor();
      const editar = () =>
        page
          .locator('.barra.cab')
          .filter({ hasText: nombre })
          .getByRole('button', { name: 'Editar' })
          .click();
      await editar();
      page.once('dialog', (d) => d.accept());
      await btn('Pasar a borrador').click();
      await page.getByText('Borrador guardado.').waitFor();
      await editar();
      page.once('dialog', (d) => d.accept());
      await btn('Eliminar').click();
      await page.getByText('Ficha eliminada.').waitFor();
    }
    await ir('Contacto y redes');
    await input('correo').waitFor();
    await check('Contacto');
    await input('whatsapp').fill('123');
    await btn('Guardar contacto').click();
    await page.getByText(/8 a 15 dígitos/).waitFor();
    await input('whatsapp').fill('527751641031');
    await input('youtube').fill('https://youtube.com.invalid/@prueba');
    await btn('Guardar contacto').click();
    await page.getByText(/perfil oficial/).waitFor();
    await input('youtube').fill('https://www.youtube.com/@ZonaHidalgoRadio');
    page.once('dialog', (d) => d.accept());
    await btn('Guardar contacto').click();
    await page.getByText('Contacto actualizado.').waitFor();
    await ir('Seguridad');
    await check('Seguridad');
    assert.deepEqual(errores, []);
    await page.close();
  }
} finally {
  await browser.close();
}
