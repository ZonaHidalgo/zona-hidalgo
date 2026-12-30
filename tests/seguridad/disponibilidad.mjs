// Usar solo en el servidor local de una compilación conectada de prueba.
import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { origen } from './red-local.mjs';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'es-MX' });
    const page = await context.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(e.name));
    page.on('console', (e) => {
      if (/violates.*Content Security Policy/i.test(e.text())) errores.push('CSP');
    });
    let admin = false;
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin === new URL(origen).origin) return r.continue();
      if (admin || u.origin !== 'https://xqakbslqwrujbiezzvqm.supabase.co') return r.abort();
      return r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, json: {} });
    });
    for (const modo of ['verano', 'navidad', 'acceso']) {
      admin = modo === 'acceso';
      await page.clock.setFixedTime(
        new Date(modo === 'navidad' ? '2026-12-24T12:00:00Z' : '2026-08-15T12:00:00Z'),
      );
      const tamanos = [];
      const medir = (r) => {
        if (r.url().startsWith(origen) && r.ok())
          tamanos.push(r.body().then((buffer) => buffer.length));
      };
      page.on('response', medir);
      await page.goto(origen + (admin ? 'admin/' : ''), { waitUntil: 'networkidle' });
      if (admin) await expect(page.locator('[name=email]')).toBeVisible();
      else {
        await expect(page.locator('#contacto [data-espera]')).toContainText('temporalmente');
        await expect(
          page.locator(
            '#programacion .programa,.personas details,[href^="mailto:"],[href^="https://wa.me"]',
          ),
        ).toHaveCount(0);
        await expect(page.locator('.radio-fija')).toBeVisible();
      }
      page.off('response', medir);
      const bytes = (await Promise.all(tamanos)).reduce((a, b) => a + b, 0);
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const fallos = r.violations.map((v) => [v.id, v.nodes[0].target]);
      console.log(width, modo, bytes, 'bytes locales', JSON.stringify(fallos));
      assert.deepEqual(fallos, []);
      assert.ok(bytes > 0 && bytes < 800000);
    }
    assert.deepEqual(errores, []);
    await context.close();
  }
} finally {
  await browser.close();
}
