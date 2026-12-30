import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { comprobar, preparar } from '../../scripts/reversion.mjs';

const raiz = mkdtempSync(join(tmpdir(), 'zh-reversion-'));
const dir = join(raiz, 'dist');
const base = 'https://zonahidalgo.github.io/zona-hidalgo/';
try {
  preparar(dir);
  assert.throws(() => preparar(dir), { code: 'EEXIST' });
  assert(!existsSync(join(dir, 'admin')));
  const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const width of [390, 1440]) {
      const pagina = await navegador.newPage({
        viewport: { width, height: 900 },
        serviceWorkers: 'block',
      });
      const errores = [];
      pagina.on('pageerror', (e) => errores.push(e.name));
      await pagina.route('**/*', (r) => {
        const u = r.request().url();
        const ruta = u.slice(base.length).split('?')[0] || 'index.html';
        if (
          !u.startsWith(base) ||
          !/^(?:mantenimiento\/)?[\w.-]+$/.test(ruta) ||
          !existsSync(join(dir, ruta))
        ) {
          errores.push('recurso no previsto');
          return r.abort();
        }
        return r.fulfill({ path: join(dir, ruta) });
      });
      await pagina.goto(base);
      await expect(pagina.locator('#precarga')).toBeHidden({ timeout: 10000 });
      for (const [css, href] of [
        ['.canal', 'https://www.youtube.com/@ZonaHidalgoRadio'],
        ['.escuchar', 'https://zonahidalgo.radiostream123.com/'],
      ]) {
        const enlace = pagina.locator(css);
        await expect(enlace).toHaveAttribute('href', href);
        await enlace.click({ trial: true });
      }
      assert(await pagina.locator('img.marca').evaluate((img) => img.naturalWidth > 0));
      assert.deepEqual(errores, []);
      console.log(
        width,
        'px · mantenimiento utilizable, sin panel, imágenes y enlaces oficiales verificados sin salir a Internet.',
      );
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
  writeFileSync(join(dir, 'index.html'), 'alterado');
  assert.throws(() => comprobar(dir), /alterado/);
  writeFileSync(join(dir, '.env'), 'prueba');
  assert.throws(() => comprobar(dir), /strictly equal/);
  console.log('Rechazados un destino preexistente, un cambio de contenido y un archivo extra.');
} finally {
  rmSync(raiz, { recursive: true, force: true });
}
