// Ejecutar contra la vista aislada. Intercepta todas las consultas de datos.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { origen } from './red-local.mjs';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const id = '44444444-4444-4444-8444-444444444444';
  let lecturas = 0;
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== new URL(origen).origin) return r.abort();
    if (u.pathname === '/rest/v1/directorio')
      return r.fulfill({
        json: [
          {
            id,
            foto1: 'imagen',
            version: 1,
            nombre: 'Patrocinio local',
            clase: 'patrocinador',
            descripcion: 'Prueba',
          },
        ],
      });
    if (u.pathname === '/rest/v1/coberturas')
      return r.fulfill({
        json: [
          {
            id,
            titulo: 'Prueba',
            fecha: '2026-12-01',
            lugar: 'Hidalgo',
            descripcion: 'Prueba',
            fotos: 2,
            version: 1,
          },
        ],
      });
    if (u.pathname === '/functions/v1/medios') {
      lecturas++;
      return r.fulfill({ contentType: 'image/webp', body: readFileSync('logo-radio.webp') });
    }
    return r.continue();
  });
  await p.goto(origen, { waitUntil: 'networkidle' });
  await expect(p.locator('#patrocinadores img')).toHaveCount(1);
  assert.equal(lecturas, 0);
  for (const zona of ['#galeria', '#patrocinadores']) {
    const img = p.locator(zona + ' .coberturas img');
    await p.locator(zona).scrollIntoViewIfNeeded();
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((n) => n.naturalWidth)).toBeGreaterThan(0);
  }
  assert.equal(lecturas, 2);
  console.log(
    'Sin solicitudes de fotos dinámicas al inicio. Una por tarjeta al desplazarse. Segunda foto reservada para el detalle.',
  );
} finally {
  await browser.close();
}
