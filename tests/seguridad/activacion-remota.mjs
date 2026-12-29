import { preparar, retorno } from '../../scripts/activacion/panel.mjs';
import { mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { pin } from './totp-local.mjs';

export async function recursoTemporal() {
  const origen = new URL(retorno).origin;
  mkdirSync('dist-privada', { recursive: true });
  const tmp = mkdtempSync('dist-privada/remoto-');
  const dir = join(tmp, 'dist');
  await assert.rejects(preparar(dir, 'clave-invalida'));
  await preparar(dir, 'sb_publishable_simulada_para_entorno_local');
  const archivos = new Map();
  for (const nombre of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (nombre.isDirectory()) continue;
    const prefijo = nombre.parentPath === dir ? '' : nombre.parentPath.split('/').at(-1) + '/';
    archivos.set(
      new URL('../' + prefijo + nombre.name, retorno).href.replace(/index.html$/, ''),
      join(nombre.parentPath, nombre.name),
    );
  }
  assert.equal(archivos.size, 8);
  assert(!archivos.has(origen + '/zh-validacion/'));
  const edge = 'http://127.0.0.1:15435/';
  const pre = await fetch(edge, { method: 'OPTIONS', headers: { origin: origen } });
  assert.equal(pre.headers.get('access-control-allow-origin'), origen);
  for (const [origin, status] of [
    [origen, 401],
    ['https://otro.invalid', 403],
  ]) {
    const r = await fetch(edge, { method: 'POST', headers: { origin } });
    assert.equal(r.status, status);
  }
  return {
    async red(p) {
      await p.route(origen + '/**', (route) => {
        const u = new URL(route.request().url());
        const path = archivos.get(u.origin + u.pathname);
        return path
          ? route.fulfill({ path, contentType: path.endsWith('.html') ? 'text/html' : undefined })
          : route.abort();
      });
      await p.route('**/functions/v1/medios**', async (route) => {
        const r = route.request();
        const headers = r.headers();
        assert.equal(headers.origin, origen);
        assert.match(headers.authorization, /^Bearer eyJ/);
        assert.equal(headers.apikey, 'sb_publishable_simulada_para_entorno_local');
        const respuesta = await fetch(edge + new URL(r.url()).search, {
          method: r.method(),
          headers,
          body: r.postDataBuffer() ?? undefined,
          redirect: 'error',
        });
        assert.equal(respuesta.headers.get('access-control-allow-origin'), origen);
        await route.fulfill({
          status: respuesta.status,
          headers: Object.fromEntries(respuesta.headers),
          body: Buffer.from(await respuesta.arrayBuffer()),
        });
      });
    },
    cerrar() {
      rmSync(tmp, { recursive: true, force: true });
    },
  };
}

export async function fotosPrivadas(p, email, password, factor, sql) {
  const boton = (name) => p.getByRole('button', { name, exact: true });
  await p.fill('[name=email]', email);
  await p.fill('[name=password]', password);
  await boton('Iniciar sesión').click();
  await p.locator('[name=codigo]').waitFor();
  await expect(boton('Nueva cobertura')).toHaveCount(0);
  await p.waitForTimeout(30100 - (Date.now() % 30000));
  await p.fill('[name=codigo]', pin(factor));
  await boton('Verificar código').click();
  await boton('Nueva cobertura').click();
  for (const [campo, valor] of Object.entries({
    titulo: 'Ensayo de fotos',
    fecha: '2026-01-01',
    lugar: 'Hidalgo',
    descripcion: 'Registro desechable',
    video: 'https://youtu.be/abcdefghijk',
  }))
    await p.fill('[name=' + campo + ']', valor);
  await p
    .locator('input[type=file]')
    .setInputFiles(['src/assets/portada.jpeg', 'src/assets/img1.jpeg']);
  await p.getByText('Fotos listas para guardar.').waitFor();
  await boton('Guardar borrador').click();
  await p.getByText('Borrador guardado.').waitFor();
  const objetos = () => sql("select count(*) from storage.objects where bucket_id='zh-coberturas'");
  assert.equal(objetos(), '2');
  assert.equal(sql('select count(*) from public.coberturas where publicado'), '0');
  await p.getByTitle('Editar').click();
  await expect(p.locator('.pieza img')).toHaveCount(2);
  await expect
    .poll(() =>
      p.locator('.pieza img').evaluateAll((imgs) => imgs.filter((i) => i.naturalWidth > 0).length),
    )
    .toBe(2);
  p.once('dialog', (d) => d.accept());
  await boton('Eliminar').click();
  await p.getByText('Cobertura eliminada.').waitFor();
  assert.equal(objetos(), '0');
  if (await boton('Menú').isVisible()) await boton('Menú').click();
  await boton('Cerrar sesión').click();
  await boton('Iniciar sesión').waitFor();
  assert.equal(sql('select count(*) from auth.sessions'), '0');
  console.log(
    'Activación móvil, reingreso con MFA, dos WebP en borrador, lectura, limpieza y cierre verificados.',
  );
}
