import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const url = process.env.SITIO_LOCAL || 'https://zonahidalgo.github.io/zona-hidalgo/';
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const ancho of [1440, 390]) {
    const pagina = await navegador.newPage({
      viewport: { width: ancho, height: ancho === 390 ? 844 : 900 },
      hasTouch: ancho === 390,
    });
    const errores = [];
    pagina.on('pageerror', e => errores.push(e.message));
    pagina.on('response', r => { if (r.status() >= 400) errores.push(r.url()); });
    await pagina.route('**/*', ruta => {
      if (ruta.request().url().startsWith(url)) return ruta.continue();
      return ruta.abort();
    });

    // La primera navegación usa las respuestas reales sin retrasarlas.
    const html = await pagina.goto(url, { waitUntil: 'load' });
    assert.equal(html.status(), 200);
    const huella = createHash('sha256').update(await html.body()).digest('hex');
    console.log(ancho, 'HTML SHA-256', huella);
    if (process.env.HTML_ESPERADO) assert.equal(huella, process.env.HTML_ESPERADO);
    await pagina.locator('#precarga').waitFor({ state: 'hidden', timeout: 2500 });
    assert.equal(await pagina.locator('a').count(), 10);
    for (const href of ['https://www.youtube.com/@ZonaHidalgoRadio', 'https://zonahidalgo.radiostream123.com/']) {
      assert(await pagina.locator('main a[href="' + href + '"]').first().isVisible());
    }
    assert.equal(await pagina.locator('header .marca').evaluate(i => i.naturalWidth), 512);
    assert(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Retener solo la entrega de la fuente, sin sustituir HTML, CSS, imagen ni JS.
    let liberar;
    const espera = new Promise(resolve => { liberar = resolve; });
    await pagina.route('**/archivo-latin.woff2', async ruta => {
      const fuente = await ruta.fetch();
      await espera;
      await ruta.fulfill({ response: fuente });
    });
    await pagina.clock.setFixedTime(new Date('2026-12-24T18:00:00Z'));
    await pagina.reload({ waitUntil: 'domcontentloaded' });
    const panel = pagina.locator('#precarga');
    await panel.waitFor({ state: 'visible', timeout: 3500 });
    assert.equal(await panel.locator('path').count(), 26);
    assert.equal((await panel.innerText()).trim().toLowerCase(), 'cargando...');
    await pagina.waitForFunction(() => {
      const trazo = document.querySelector('#precarga path');
      const avance = parseFloat(getComputedStyle(trazo).strokeDashoffset);
      return avance > 0 && avance < 1;
    }, null, { timeout: 2000 });
    await pagina.waitForFunction(() => {
      const logo = document.querySelector('#precarga img');
      return logo.naturalWidth === 512 && getComputedStyle(logo).opacity === '1';
    }, null, { timeout: 4500 });
    liberar();
    await panel.waitFor({ state: 'detached', timeout: 2000 });
    await pagina.mouse.move(160, 250);
    for (const elemento of ['#nieve', '.trineo', '.bombilla']) {
      assert(await pagina.locator(elemento).first().isVisible(), elemento);
    }
    await pagina.locator('#temporada').click();
    assert(await pagina.locator('#nieve').isHidden());
    assert.deepEqual(errores, []);
    console.log(ancho, 'Carga normal, trazado, color, salida, enlaces y Navidad OK');
    await pagina.close();
  }
} finally {
  await navegador.close();
}
