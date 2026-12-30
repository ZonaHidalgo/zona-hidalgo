// Prueba del panel compilado y servicios efímeros. El navegador solo puede usar el bucle local.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium, expect } from '@playwright/test';
import { verificarRetorno } from './retorno-pages.mjs';
import { pin } from './totp-local.mjs';

assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^zh_prueba_\d+$/);
assert.equal(process.env.ZH_FOTOS, '1');
assert.equal(process.env.ZH_INTEGRACION, '1');
assert(!process.env.ZH_COPIA_LOCAL);
const { server } = await import('./vista.mjs');
if (!server.listening) await once(server, 'listening');
const { request, sql, token, email } = await import('./cuentas.mjs');
const origen = 'http://127.0.0.1:4322';
const sitio = origen + '/zona-hidalgo/';
const medios = origen + '/functions/v1/medios';
const anon = process.env.ZH_ANON;
const fotos = () =>
  Number(sql("select count(*) from storage.objects where bucket_id='zh-coberturas'"));
async function estado(jwt, ruta, codigo, origin = origen) {
  const r = await fetch(medios + ruta, {
    headers: {
      origin,
      apikey: 'sb_publishable_local',
      ...(jwt ? { authorization: 'Bearer ' + jwt } : {}),
    },
    redirect: 'error',
  });
  await r.body?.cancel();
  assert.equal(r.status, codigo);
  assert.match(r.headers.get('cache-control'), /no-store/);
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  assert.equal(sql("select public from storage.buckets where id='zh-coberturas'"), 'f');
  assert.equal(sql('select exigir_mfa from zh_privado.administradores'), 't');
  assert.equal(fotos(), 0);
  const factor = await request('/auth/factors', 200, 'POST', token, {
    factor_type: 'totp',
    friendly_name: 'Ensayo',
    issuer: 'Local',
  });
  const ruta = '/auth/factors/' + factor.id;
  const reto = await request(ruta + '/challenge', 200, 'POST', token, {});
  const sesion = await request(ruta + '/verify', 200, 'POST', token, {
    challenge_id: reto.id,
    code: pin(factor.totp.secret),
  });
  assert.equal(await request('/rpc/es_editor', 200, 'POST', sesion.access_token, {}), true);
  const bloqueadas = [];
  const abrir = async (width) => {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      serviceWorkers: 'block',
      locale: 'es-MX',
    });
    p.setDefaultTimeout(7000);
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin === origen) return r.continue();
      bloqueadas.push(u.origin);
      return r.abort();
    });
    return p;
  };
  const p = await abrir(1440);
  await p.goto(sitio + 'admin/');
  await p.evaluate((s) => sessionStorage.setItem('zh-editor-v1', JSON.stringify(s)), sesion);
  await p.reload();
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const input = (name) => p.locator('[name=' + name + ']');
  await btn('Nueva cobertura').click();
  for (const [campo, valor] of Object.entries({
    titulo: 'Ensayo de fotos',
    fecha: '2026-01-01',
    lugar: 'Hidalgo',
    descripcion: 'Registro desechable',
    video: 'https://youtu.be/abcdefghijk',
  }))
    await input(campo).fill(valor);
  const adjuntar = p.locator('input[type=file]');
  await adjuntar.setInputFiles(['src/assets/portada.jpeg', 'src/assets/img1.jpeg']);
  await p.getByText('Fotos listas para guardar.').waitFor();
  await btn('Guardar borrador').click();
  await p.getByText('Borrador guardado.').waitFor();
  assert.equal(fotos(), 2);
  const id = sql('select id from public.coberturas');
  const foto = '?id=' + id + '&foto=1&v=';
  await estado(null, foto + 1, 401);
  await estado(anon + 'x', foto + 1, 401);
  await estado(anon, foto + 1, 403, 'https://example.invalid');
  await estado(anon, foto + 1, 404);
  await estado(sesion.access_token, foto + 1, 200);
  console.log(
    'Borrador con dos WebP privados. Ausencia de JWT, firma inválida, otro origen y lectura anónima rechazados.',
  );
  const editar = () => p.getByTitle('Editar').click();
  await editar();
  await expect(p.locator('.pieza img')).toHaveCount(2);
  await btn('Publicar').click();
  await p.getByText('Cobertura publicada.').waitFor();
  const visitante = await abrir(390);
  const peticiones = [];
  visitante.on('request', (r) => {
    if (r.url().startsWith(medios))
      peticiones.push(r.headers().authorization === 'Bearer ' + anon && !r.headers().cookie);
  });
  const detalle = sitio + '?cobertura=' + id;
  const visibles = () =>
    visitante
      .locator('#galeria .individual img')
      .evaluateAll(
        (imgs) => imgs.filter((i) => i.src.startsWith('blob:') && i.naturalWidth > 0).length,
      );
  await visitante.goto(detalle);
  await expect.poll(visibles).toBe(2);
  assert.deepEqual(peticiones, [true, true]);
  await editar();
  await btn('Quitar 1').click();
  await adjuntar.setInputFiles('src/assets/Argel.jpg');
  await p.getByText('Fotos listas para guardar.').waitFor();
  await btn('Actualizar publicación').click();
  await p.getByText('Cobertura publicada.').waitFor();
  assert.equal(fotos(), 2);
  await estado(anon, foto + 2, 404);
  await estado(anon, foto + 3, 200);
  await visitante.reload();
  await expect.poll(visibles).toBe(2);
  await editar();
  await btn('Quitar 2').click();
  await btn('Actualizar publicación').click();
  await p.getByText('Cobertura publicada.').waitFor();
  assert.equal(fotos(), 1);
  await visitante.reload();
  await expect.poll(visibles).toBe(1);
  await editar();
  p.once('dialog', (d) => d.accept());
  await btn('Pasar a borrador').click();
  await p.getByText('Borrador guardado.').waitFor();
  await estado(anon, foto + 4, 404);
  await estado(anon, foto + 5, 404);
  await visitante.reload();
  await expect(visitante.locator('#galeria')).toContainText('no está disponible');
  assert(peticiones.every(Boolean));
  await editar();
  p.once('dialog', (d) => d.accept());
  await btn('Eliminar').click();
  await p.getByText('Cobertura eliminada.').waitFor();
  assert.equal(fotos(), 0);
  console.log(
    'Publicación local, sustitución, versión caducada, retirada parcial y total. Vista pública móvil sin sesión del editor.',
  );
  await btn('Equipo').click();
  await btn('Añadir integrante').click();
  await input('nombre').fill('Ensayo de retrato');
  await input('descripcion').fill('Perfil desechable.');
  await adjuntar.setInputFiles('src/assets/portada.jpeg');
  await p.getByText(/Imagen lista/).waitFor();
  await btn('Guardar borrador').click();
  await p.getByText('Borrador guardado.').waitFor();
  assert.equal(fotos(), 1);
  await p
    .locator('.barra.cab')
    .filter({ hasText: 'Ensayo de retrato' })
    .getByRole('button', { name: 'Editar' })
    .click();
  await p.getByText(/Imagen lista/).waitFor();
  p.once('dialog', (d) => d.accept());
  await btn('Eliminar').click();
  await p.getByText('Ficha eliminada.').waitFor();
  assert.equal(fotos(), 0);
  assert.deepEqual(bloqueadas, []);
  console.log('Directorio con MFA y Storage privado. Sin residuos ni peticiones externas.');
  await verificarRetorno(browser, email, process.env.ZH_DIRECTORIO_ENSAYO);
} finally {
  await browser.close();
  server.close();
}
