// Ejecutar con una compilación sintética de Pages. Todo el tráfico queda interceptado.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarAnon } from '../../scripts/anon-publica.mjs';
const api = 'https://xqakbslqwrujbiezzvqm.supabase.co';
const pages = 'https://zonahidalgo.github.io';
const base = pages + '/zona-hidalgo/';
const id = '44444444-4444-4444-8444-444444444444';
const publica = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY;
const moderno = process.argv.includes('--moderno');
const dir = moderno ? process.argv[3] : 'dist';
assert(publica && (moderno ? !anon && dir : anon));
validarAnon(anon);
for (const cambio of [
  { role: 'service_role' },
  { ref: 'otro' },
  { sub: id },
  { session_id: id },
  { exp: 1 },
]) {
  const p = { role: 'anon', ref: 'xqakbslqwrujbiezzvqm', exp: 1999999999, ...cambio };
  assert.throws(() =>
    validarAnon('abc.' + Buffer.from(JSON.stringify(p)).toString('base64url') + '.test'),
  );
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [390, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 844 } });
    let modo = 'webp';
    const fotos = [];
    await p.addInitScript(() => {
      window.liberadas = 0;
      const revocar = URL.revokeObjectURL;
      URL.revokeObjectURL = (url) => {
        window.liberadas++;
        revocar(url);
      };
      sessionStorage.setItem('zh-editor-v1', 'sesion-simulada');
    });
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin === pages && u.pathname.startsWith('/zona-hidalgo/')) {
        const archivo = u.pathname.slice(14) || 'index.html';
        return r.fulfill({ path: dir + '/' + archivo });
      }
      if (u.origin !== api) return r.abort();
      const headers = { 'access-control-allow-origin': pages };
      if (u.pathname === '/functions/v1/medios') {
        const h = r.request().headers();
        fotos.push(
          h.apikey === publica && h.authorization === (moderno ? undefined : 'Bearer ' + anon) && !h.cookie && !h.referer,
        );
        if (modo === '404') return r.fulfill({ headers, status: 404, body: '' });
        if (modo === 'tipo') return r.fulfill({ headers, contentType: 'text/html', body: 'error' });
        return r.fulfill({
          headers,
          contentType: 'image/webp',
          body: modo === 'grande' ? Buffer.alloc(184321) : readFileSync('logo-radio.webp'),
        });
      }
      const fila = {
        id,
        fecha: '2026-12-01',
        titulo: 'Prueba',
        lugar: 'Hidalgo',
        descripcion: 'Prueba',
        version: 1,
        fotos: 2,
      };
      const directorio = {
        id,
        clase: 'patrocinador',
        nombre: 'Prueba',
        foto1: 'prueba',
        version: 1,
      };
      return r.fulfill({
        headers,
        json: u.pathname.endsWith('/coberturas')
          ? [fila]
          : u.pathname.endsWith('/directorio')
            ? [directorio]
            : [],
      });
    });
    await p.goto(base, { waitUntil: 'networkidle' });
    assert.equal(fotos.length, 0);
    for (const zona of ['#galeria', '#patrocinadores']) {
      const img = p.locator(zona + ' .coberturas img');
      await p.locator(zona).scrollIntoViewIfNeeded();
      await expect(img).toHaveCount(1);
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((n) => n.naturalWidth)).toBeGreaterThan(0);
    }
    assert.equal(fotos.length, 2);
    await expect.poll(() => p.evaluate(() => window.liberadas)).toBe(2);
    const detalle = base + '?cobertura=' + id;
    await p.goto(detalle);
    await expect.poll(() => p.evaluate(() => window.liberadas)).toBe(2);
    assert.equal(fotos.length, 4);
    assert.equal(
      await p
        .locator('#galeria .individual img')
        .evaluateAll((a) => a.filter((n) => n.src.startsWith('blob:') && n.naturalWidth).length),
      2,
    );
    if (width === 390)
      for (modo of ['404', 'tipo', 'grande']) {
        await p.goto(detalle);
        await expect(p.locator('#galeria .individual')).toContainText('Imagen no disponible.');
        await expect(p.locator('#galeria .individual img')).toHaveCount(0);
        assert.equal(await p.evaluate(() => window.liberadas), 0);
      }
    assert(fotos.every(Boolean));
    await p.close();
    console.log(
      width,
      'px · carga diferida, directorio, detalle, Blob y liberación OK',
      moderno ? 'solo apikey' : 'JWT público',
    );
  }
} finally {
  await browser.close();
}
