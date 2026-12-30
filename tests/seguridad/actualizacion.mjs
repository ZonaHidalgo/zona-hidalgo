import { request, pruebas, email, password, token, otro } from './cuentas.mjs';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { origen, redLocal } from './red-local.mjs';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const inicio = pruebas;
const eventos = '/cartelera';
const evento = {
  tipo: 'agenda',
  inicio: '2099-12-01T22:30',
  lugar: 'Hidalgo',
  titulo: 'Ejemplo',
  video: null,
  publicado: false,
};
const video = {
  tipo: 'video',
  inicio: null,
  lugar: null,
  titulo: 'Ejemplo',
  video: 'abcdefghijk',
  publicado: true,
};
await request(eventos, 401, 'POST', null, evento);
await request(eventos, 403, 'POST', otro, evento);
await request(eventos, 403, 'POST', token, { ...evento, espacio: 1 });
for (const bad of [
  { ...video, video: 'javascript:prueba' },
  { ...evento, titulo: '<script>texto</script>' },
  { ...evento, inicio: null },
  { ...evento, video: 'abcdefghijk' },
]) {
  await request(eventos, 400, 'POST', token, bad);
}
const [row] = await request(eventos, 201, 'POST', token, evento);
const filtro = eventos + '?id=eq.' + row.id;
for (const rol of [undefined, otro]) assert.deepEqual(await request(filtro, 200, 'GET', rol), []);
await request(filtro, 401, 'PATCH', null, { publicado: true });
await request(filtro, 401, 'DELETE');
assert.deepEqual(await request(filtro, 200, 'PATCH', otro, { publicado: true }), []);
const [pub] = await request(filtro, 200, 'PATCH', token, { publicado: true });
assert.equal(pub.version, 2);
assert.equal((await request(eventos, 200)).length, 1);
assert.deepEqual(await request(filtro, 200, 'DELETE', otro), []);
assert.deepEqual(
  await request(filtro + '&version=eq.1', 200, 'PATCH', token, { titulo: 'Antigua' }),
  [],
);
await request(filtro, 200, 'PATCH', token, { inicio: '2001-01-01T12:00' });
assert.deepEqual(await request(eventos, 200), []);
await request(filtro, 200, 'DELETE', token);
const [clip] = await request(eventos, 201, 'POST', token, { ...video, publicado: false });
const item = eventos + '?id=eq.' + clip.id;
assert.deepEqual(await request(item, 200), []);
await request(eventos, 409, 'POST', token, video);
await request(item, 200, 'PATCH', token, { publicado: true, titulo: 'Video editado' });
assert.equal((await request(item, 200))[0].titulo, 'Video editado');
await request(item, 200, 'DELETE', token);
for (let i = 0; i < 3; i++)
  await request(eventos, 201, 'POST', token, { ...video, video: 'abcdefghij' + i });
await request(eventos, 400, 'POST', token, video);
await request(eventos + '?tipo=eq.video', 200, 'DELETE', token);
console.log(pruebas - inicio, 'solicitudes de agenda y videos superadas');
if (!process.env.ZH_UI) process.exit(0);

const dir = process.env.ZH_CAPTURAS;
if (dir) mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({
    locale: 'es-MX',
    viewport: { width: 1440, height: 960 },
    recordVideo: dir ? { dir, size: { width: 1440, height: 960 } } : undefined,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.name));
  page.setDefaultTimeout(6500);
  await redLocal(page);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const input = (name) => page.locator('[name=' + name + ']');
  const pausa = async (ms = 1200) => {
    if (dir) await page.waitForTimeout(ms);
  };
  const foto = async (nombre) => {
    if (dir) await page.screenshot({ path: dir + '/' + nombre + '.png', fullPage: true });
  };
  await page.goto(origen + 'admin/');
  await input('email').waitFor();
  await pausa();
  await input('email').fill(email);
  await input('password').fill(password);
  await btn('Iniciar sesión').click();
  await btn('Nueva cobertura').waitFor();
  await pausa(1750);
  await btn('Nueva cobertura').click();
  await btn('Guardar borrador').click();
  await expect(input('titulo')).toBeFocused();
  await expect(page.locator('form [aria-invalid=true]')).toHaveCount(5);
  if (process.env.ZH_EVIDENCIA)
    await page.screenshot({ path: process.env.ZH_EVIDENCIA + '/Cobertura.png', fullPage: true });
  const escribir = async (campo, valor) => {
    if (dir) await input(campo).pressSequentially(valor, { delay: 36 });
    else await input(campo).fill(valor);
  };
  await escribir('titulo', 'Prueba de cobertura en Tepeapulco');
  await input('fecha').fill('2026-12-16');
  await escribir('lugar', 'Tepeapulco, Hidalgo');
  await escribir(
    'descripcion',
    'Ejercicio local para comprobar la publicación de fotografías y el acceso al video.',
  );
  await escribir('video', 'https://youtu.be/abcdefghijk');
  const jpeg = await sharp('src/assets/portada.jpeg')
    .withExif({ IFD0: { Artist: 'TEST-EXIF' } })
    .jpeg()
    .toBuffer();
  const imagen = Buffer.concat([jpeg, Buffer.alloc(5_000_000 - jpeg.length)]);
  const segunda = await sharp('src/assets/portada.jpeg')
    .extract({ left: 855, top: 50, width: 660, height: 700 })
    .png()
    .toBuffer();
  await page.locator('input[type=file]').setInputFiles([
    { name: 'prueba.jpg', mimeType: 'image/jpeg', buffer: imagen },
    { name: 'detalle.png', mimeType: 'image/png', buffer: segunda },
  ]);
  await page.getByText('Fotos listas para guardar.').waitFor();
  for (const src of await page
    .locator('.pieza img')
    .evaluateAll((fotos) => fotos.map((i) => i.src))) {
    const bytes = Buffer.from(src.split(',')[1], 'base64');
    const meta = await sharp(bytes).metadata();
    assert.ok(
      bytes.length <= 184320 &&
        !meta.exif &&
        meta.format === 'webp' &&
        Math.max(meta.width, meta.height) <= 1440,
    );
    console.log('WebP sin EXIF', bytes.length, meta.width, meta.height);
  }
  await pausa();
  await foto('Editor');
  await btn('Vista previa').click();
  await expect(page.locator('dialog img')).toHaveCount(2);
  await pausa(1800);
  await btn('Cerrar').click();
  await btn('Guardar borrador').click();
  await page.getByText('Borrador guardado.').waitFor();
  await pausa(1500);
  await page.getByTitle('Editar').click();
  const escritura = page.waitForRequest(
    (r) => r.method() === 'POST' && r.url().endsWith('/functions/v1/medios'),
  );
  await btn('Publicar').waitFor();
  await pausa();
  await btn('Publicar').click();
  await page.getByText('Cobertura publicada.').waitFor();
  const op = (await escritura).postDataJSON();
  assert.equal(op.conservar, true);
  assert.equal(op.ficha.foto1, null);
  assert.equal(op.ficha.foto2, null);
  console.log('Publicación sin retransmitir las dos fotografías.');
  await pausa();
  await page.getByTitle('Compartir').click();
  const url = await input('enlace').inputValue();
  await pausa();
  await page.goto(url);
  await page.locator('.coberturas article').waitFor();
  await page.locator('.coberturas article').scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page.locator('.coberturas img').evaluateAll((f) => f.filter((i) => i.naturalWidth).length),
    )
    .toBe(2);
  await pausa(1500);
  await btn('Compartir cobertura').scrollIntoViewIfNeeded();
  await pausa(1400);
  await page.goto(origen + 'admin/');
  await page.getByText('1 de 300 espacios').waitFor();
  await page.getByText(/MiB medidos/).waitFor();
  await pausa();
  await foto('Escritorio');
  await page.setViewportSize({ width: 390, height: 844 });
  await foto('Movil');
  await pausa();
  const menu = async (name) => {
    await btn('Menú').click();
    await btn(name).click();
  };
  await menu('Coberturas');
  await page.getByTitle('Editar').click();
  page.once('dialog', (d) => d.accept());
  await btn('Pasar a borrador').click();
  await page.getByText('Borrador guardado.').waitFor();
  await page.goto(url);
  await expect(page.locator('#galeria')).toContainText('no está disponible');
  console.log('Móvil: retirada y enlace anterior verificados');
  await page.goto(origen + 'admin/');
  await menu('Agenda');
  await btn('Nuevo evento').click();
  await input('titulo').fill('Prueba local de agenda');
  await input('lugar').fill('Tepeapulco');
  await input('inicio').fill('2005-01-01T12:00');
  await expect(page.getByText(/Este evento ya pasó/)).toBeVisible();
  await input('inicio').fill('2099-12-01T12:35');
  await expect(page.getByText(/Este evento ya pasó/)).toHaveCount(0);
  await page.route(
    '**/rest/v1/cartelera*',
    (r) =>
      r.fulfill({
        status: 400,
        json: { code: 'P0001', message: 'QA: edición bloqueada', details: 'oculto' },
      }),
    { times: 1 },
  );
  await btn('Publicar').click();
  await expect(page.getByText(/restringida durante las pruebas/)).toBeVisible();
  await expect(input('titulo')).toHaveValue('Prueba local de agenda');
  await expect(page.locator('form')).not.toContainText('oculto');
  await btn('Publicar').click();
  await page.getByText('Cambios publicados.').waitFor();
  await menu('Videos');
  await btn('Añadir video').click();
  await input('titulo').fill('Video de prueba');
  await input('video').fill('https://youtube.com.example.org/watch?v=abcdefghijk');
  await btn('Publicar').click();
  await expect(input('video')).toBeFocused();
  if (process.env.ZH_EVIDENCIA)
    await page.screenshot({ path: process.env.ZH_EVIDENCIA + '/Video.png', fullPage: true });
  await input('video').fill('https://youtu.be/abcdefghijk?si=link');
  await btn('Publicar').click();
  await page.getByText('Cambios publicados.').waitFor();
  await page.goto(origen);
  await expect(page.locator('#agenda')).toContainText('12:35');
  await expect(page.locator('#destacados a')).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=abcdefghijk',
  );
  await page.goto(origen + 'admin/');
  await menu('Coberturas');
  await page.getByTitle('Editar').click();
  page.once('dialog', (d) => d.accept());
  await btn('Eliminar').click();
  await page.getByText('Cobertura eliminada.').waitFor();
  assert.deepEqual(errors, []);
  console.log('Agenda y destacados verificados en el panel móvil y la portada');
  await page.close();
} finally {
  await browser.close();
}
