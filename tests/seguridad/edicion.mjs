import { expect } from '@playwright/test';
import { origen, redLocal } from './red-local.mjs';
import assert from 'node:assert/strict';
export async function editar(page) {
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const input = (name) => page.locator('[name=' + name + ']');
  const dir = process.env.ZH_CAPTURAS;
  const foto = async (n) => {
    if (dir) await page.screenshot({ path: dir + '/' + n + '.png', fullPage: true });
  };
  await page.getByText(/20:00/).waitFor();
  await foto('Panel');
  await btn('Programas').click();
  await btn('Nuevo programa').click();
  await btn('Guardar borrador').click();
  await expect(input('nombre')).toBeFocused();
  await expect(page.getByText('Selecciona al menos un día de emisión.')).toBeVisible();
  await foto('Programa-invalido');
  await btn('Volver').click();
  await btn('Editar').click();
  await foto('Horario');
  await input('inicio').fill('20:15');
  await btn('Actualizar publicación').click();
  await page.getByText('Cambios publicados.').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = async (n) => {
    await btn('Menú').click();
    await btn(n).click();
  };
  await menu('Equipo');
  await btn('Añadir integrante').click();
  await btn('Guardar borrador').click();
  await expect(input('nombre')).toBeFocused();
  await expect(page.locator('form')).not.toContainText(/horario/i);
  await foto('Equipo-invalido');
  await input('nombre').fill('Ejemplo de equipo');
  await input('descripcion').fill('Ficha de prueba para la vista previa local.');
  const adjunto = page.locator('[type=file]');
  await adjunto.setInputFiles({
    name: 'prueba.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('prueba'),
  });
  await page.getByText(/Selecciona una fotografía/).waitFor();
  await adjunto.setInputFiles('src/assets/portada.jpeg');
  await page.getByText(/Imagen lista/).waitFor();
  await btn('Guardar borrador').click();
  await page.getByText('Borrador guardado.').waitFor();
  const editarPersona = () =>
    page
      .locator('.barra.cab')
      .filter({ hasText: 'Ejemplo de equipo' })
      .getByRole('button', { name: 'Editar' })
      .click();
  await editarPersona();
  await page.getByText(/Imagen lista/).waitFor();
  await btn('Publicar').click();
  await page.getByText('Cambios publicados.').waitFor();
  await menu('Patrocinadores');
  await btn('Añadir patrocinador').click();
  await input('nombre').fill('Patrocinador de prueba');
  await input('descripcion').fill('Ficha local de demostración.');
  await input('enlace').fill('http://example.org/');
  await btn('Publicar').click();
  await expect(input('enlace')).toBeFocused();
  await expect(page.locator('form')).not.toContainText(/horario/i);
  await foto('Sitio-invalido');
  await input('enlace').fill('https://example.org/');
  await btn('Publicar').click();
  await page.getByText('Cambios publicados.').waitFor();
  await menu('Contacto y redes');
  await input('whatsapp').waitFor();
  await foto('Movil');
  await input('whatsapp').fill('123');
  await btn('Guardar contacto').click();
  await expect(input('whatsapp')).toBeFocused();
  await foto('Contacto-invalido');
  await input('whatsapp').fill('52 000 000 0000');
  await input('correo').fill('prueba@example.org');
  await input('instagram').fill('');
  await input('youtube').fill('https://www.youtube.com/@EjemploLocal');
  page.once('dialog', (d) => d.accept());
  await btn('Guardar contacto').click();
  await page.getByText('Contacto actualizado.').waitFor();
  const web = await page.context().browser().newPage();
  let caida = false;
  await redLocal(web, () => caida);
  web.on('pageerror', () => console.log('Error de portada'));
  await web.goto(origen);
  await expect(web.locator('#programacion .etiqueta')).toContainText('20:15');
  await expect(web.locator('.guia')).toHaveAttribute('data-horarios', /20:15/);
  await expect(web.locator('.personas details')).toHaveCount(3);
  await expect(web.locator('.personas .nombre').last()).toContainText('Ejemplo de equipo');
  const retrato = web.locator('.personas img').last();
  await retrato.scrollIntoViewIfNeeded();
  // El observador inicia fetch solo al acercarse a la imagen. decode() sin src
  // falla aunque la descarga esté pendiente.
  await expect(retrato).toHaveAttribute('src', /^blob:/);
  await retrato.evaluate((i) => i.decode());
  expect(await retrato.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(web.locator('#patrocinadores a')).toHaveAttribute('href', 'https://example.org/');
  await expect(web.locator('.hero .boton')).toHaveAttribute(
    'href',
    'https://www.youtube.com/@EjemploLocal',
  );
  await expect(web.locator('[data-red=instagram]')).toHaveCount(0);
  await expect(web.locator('[href^="mailto:"]')).toHaveText('prueba@example.org');
  for (const destino of ['header', 'footer'])
    await expect(web.locator(destino + ' [href^="https://wa.me/"]')).toHaveAttribute(
      'href',
      'https://wa.me/520000000000',
    );
  await menu('Equipo');
  await editarPersona();
  await page.getByText(/Imagen lista/).waitFor();
  page.once('dialog', (d) => d.dismiss());
  await btn('Eliminar').click();
  await expect(btn('Eliminar')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await btn('Eliminar').click();
  await page.getByText('Ficha eliminada.').waitFor();
  await web.reload();
  await expect(web.locator('#programacion .etiqueta')).toContainText('20:15');
  await expect(web.locator('.personas details')).toHaveCount(2);
  // Retirar también un registro que se incluía antes en la compilación.
  await menu('Equipo');
  await page
    .locator('.barra.cab')
    .filter({ hasText: /Argel/i })
    .getByRole('button', { name: 'Editar' })
    .click();
  page.once('dialog', (d) => d.accept());
  await btn('Eliminar').click();
  await page.getByText('Ficha eliminada.').waitFor();
  await web.reload();
  await expect(web.locator('.personas details')).toHaveCount(1);
  caida = true;
  await web.reload();
  await expect(web.locator('#programacion [data-espera]')).toContainText('temporalmente');
  await expect(
    web.locator('.programa,.personas details,[href^="mailto:"],[href^="tel:"]'),
  ).toHaveCount(0);
  await expect(web.locator('.hero .boton')).toBeHidden();
  await expect(web.locator('.radio-fija')).toHaveAttribute('href', /radiostream123/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  caida = false;
  await web.locator('#programacion [data-espera] button').click();
  await expect(web.locator('#programacion .etiqueta')).toContainText('20:15');
  await expect(web.locator('.personas details')).toHaveCount(1);
  await web.route('**/rest/v1/contacto?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5500));
    await route.abort().catch(() => {});
  });
  await web.reload({ waitUntil: 'domcontentloaded' });
  await expect(web.locator('#programacion .etiqueta')).toContainText('20:15');
  await expect(web.locator('#contacto [data-espera]')).toContainText('temporalmente', {
    timeout: 6500,
  });
  await expect(web.locator('[href^="mailto:"]')).toHaveCount(0);
  await page.context().setOffline(true);
  await expect(page.getByText(/Servicio interrumpido/)).toBeVisible();
  await page.context().setOffline(false);
  await btn('Comprobar conexión').click();
  await expect(page.getByText(/Servicio interrumpido/)).toBeHidden();
  const limite = await page.evaluate(async () => {
    const session = JSON.parse(sessionStorage.getItem('zh-editor-v1'));
    for (let i = 0; i < 46; i++) {
      const res = await fetch('https://xqakbslqwrujbiezzvqm.supabase.co/functions/v1/medios', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ accion: 'invalida' }),
      });
      if (res.status !== 400) return res.status;
    }
    return 0;
  });
  assert.equal(limite, 429);
  console.log('Límite de operaciones del editor devuelve 429.');
  await web.close();
  console.log(
    'Edición AAL2, móvil, publicación, retirada, enlaces y caída, reintento y espera acotada correctos.',
  );
}
