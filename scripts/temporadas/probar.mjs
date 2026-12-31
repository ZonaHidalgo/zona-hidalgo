import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const html = readFileSync('dist-privada/Temporadas.html', 'utf8');
assert(!readFileSync('dist/index.html', 'utf8').includes('id="elegir"'));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const dir = 'dist-privada/escenas';
mkdirSync(dir, { recursive: true });
const errores = [];
try {
  for (const width of [390, 1366]) {
    const page = await b.newPage({
      viewport: { width, height: 920 },
      offline: true,
      hasTouch: width === 390,
    });
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errores.push('Solicitud remota');
    });
    await page.setContent(html);
    page.setDefaultTimeout(4000);
    await page.evaluate(() => document.fonts.ready);
    const ids = await page
      .locator('#elegir option')
      .evaluateAll((lista) => lista.slice(2).map((o) => o.value));
    assert.equal(ids.length, 13);
    const firma = () =>
      page.evaluate(() => {
        const c = document.querySelector('.panorama') ?? document.querySelector('#nieve');
        const v = document.createElement('canvas');
        v.width = 100;
        v.height = 55;
        v.getContext('2d').drawImage(c, 0, 0, 100, 55);
        return v.toDataURL();
      });
    const unicas = new Set();
    for (const id of ids) {
      await page.selectOption('#elegir', id);
      assert.equal(await page.locator('.hero').getAttribute('data-fiesta'), id);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const inicial = await firma();
      unicas.add(createHash('sha256').update(inicial).digest('hex'));
      if (width === 390) await page.touchscreen.tap(160, 328);
      else await page.mouse.move(650, 315);
      await page.waitForTimeout(240);
      assert.notEqual((await firma()) === inicial, true, id + ' sin movimiento');
      if (['navidad', 'reyes'].includes(id))
        await page.evaluate(() => {
          const vuelo = document
            .querySelector('.trineo')
            .getAnimations()
            .find((a) => a.animationName === 'vuelo');
          vuelo.pause();
          vuelo.currentTime = innerWidth < 760 ? 13000 : 15000;
        });
      await page.screenshot({ path: dir + '/' + id + '-' + width + '.jpg', quality: 93 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForTimeout(60);
      const quieto = await firma();
      await page.waitForTimeout(95);
      if (id !== 'nuevo')
        assert.equal(quieto === (await firma()), true, id + ' con movimiento reducido');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    assert.equal(unicas.size, 13);
    await page.selectOption('#elegir', 'feria');
    await page.selectOption('#luz', 'dia');
    const dia = await firma();
    await page.selectOption('#luz', 'noche');
    assert.notEqual(dia === (await firma()), true);
    await page.click('#reiniciar');
    await page.click('#temporada');
    assert.equal(await page.locator('.panorama').count(), 0);
    await page.click('#temporada');
    assert.equal(await page.locator('.panorama').count(), 1);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const pausa = await firma();
    await page.waitForTimeout(180);
    assert.equal(pausa === (await firma()), true, width + ' px: pausa sin cambios de lienzo');
    // Una notificación de redimensionado pendiente tampoco debe borrar el cuadro oculto.
    await page.setViewportSize({ width: width + 24, height: 920 });
    await page.waitForTimeout(180);
    assert.equal(pausa === (await firma()), true, width + ' px: pausa al redimensionar');
    await page.setViewportSize({ width, height: 920 });
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(240);
    assert.notEqual(pausa === (await firma()), true, width + ' px: movimiento reanudado');
    await page.selectOption('#elegir', 'original');
    assert.equal(await page.locator('[data-fiesta=""]').count(), 1);
    await page.click('summary');
    await page.fill('#fecha', '2028-06-12T11:00');
    await page.locator('#fecha').dispatchEvent('change');
    assert.equal(await page.locator('.hero').getAttribute('data-fiesta'), 'padres');
    await page.click('#medianoche');
    await page.waitForSelector('.hero[data-fiesta="reyes"] .panorama', { timeout: 7500 });
    await page.click('#reloj');
    await page.selectOption('#elegir', 'feria');
    await page.evaluate(readFileSync('node_modules/axe-core/axe.min.js', 'utf8'));
    const fallos = await page.evaluate(async () =>
      (
        await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })
      ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
    console.log(
      width,
      '13 escenas, medianoche, pausa, modos y calendario correctos. axe',
      JSON.stringify(fallos),
    );
    errores.push(...fallos);
    await page.close();
  }
  assert.deepEqual(errores, []);
} finally {
  await b.close();
}
