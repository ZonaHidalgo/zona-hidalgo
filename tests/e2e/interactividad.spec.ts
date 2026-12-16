import { expect, test } from '@playwright/test';

const coral = 'rgb(255, 160, 151)';
const tinta = 'rgb(186, 35, 22)';

for (const mes of ['09', '12']) {
  test('enlaces, teclado y sección activa en el mes ' + mes, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`2026-${mes}-04T18:00:00Z`));
    await page.goto('./');
    await expect(page.locator('.navidad')).toHaveCount(mes === '12' ? 1 : 0);

    const primero = page.locator('#menu a').first();
    await page.locator('header .marca').focus();
    await page.keyboard.press('Tab');
    await expect(primero).toBeFocused();
    await expect(primero).toHaveCSS('outline-color', coral);
    await expect(primero).toHaveCSS('outline-style', 'solid');
    await expect(primero).toHaveCSS('color', coral);
    await page.keyboard.press('Enter');
    await expect(primero).toHaveAttribute('aria-current', 'location');
    await expect(primero).toHaveCSS('text-decoration-line', 'underline');

    for (const selector of [
      '#menu a[href="#equipo"]', '.whatsapp', '.radio-fija', '.radio-portada',
      '.guia .enlace', '.programa .enlace', '.programa .redondo',
      'a[href^="tel:"]', 'a[href^="mailto:"]', 'footer a[href*="wa.me"]',
      '.redes a', '.final a:last-child',
    ]) {
      const enlace = page.locator(selector).first();
      const antes = await enlace.boundingBox();
      await enlace.hover();
      await expect(enlace).toHaveCSS('transition-duration', /^0\.24s/);
      await expect(enlace).toHaveCSS('color', selector.startsWith('.programa') ? tinta : coral);
      const despues = await enlace.boundingBox();
      expect(despues!.width).toBe(antes!.width);
      expect(despues!.height).toBe(antes!.height);
      if (selector.startsWith('#menu')) {
        await expect(enlace).toHaveCSS('text-decoration-line', 'none');
        await expect(primero).toHaveCSS('text-decoration-line', 'underline');
      }
      if (selector === '.redes a') await expect(enlace.locator('svg')).toHaveCSS('color', coral);
    }
    const youtube = page.locator('.acciones .boton');
    await youtube.hover();
    await expect(youtube).toHaveCSS('background-color', 'rgb(148, 27, 14)');
    await expect(youtube).toHaveCSS('color', 'rgb(255, 255, 255)');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(primero).toHaveCSS('transition-duration', '0s');
  });
}

test.describe('pantalla táctil', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tocar WhatsApp no deja el color de hover', async ({ page }) => {
    await page.goto('./');
    const enlace = page.locator('.whatsapp');
    const inicial = await enlace.evaluate((a) => {
      a.addEventListener('click', (e) => e.preventDefault(), { once: true });
      return getComputedStyle(a).color;
    });
    await enlace.tap();
    await page.waitForTimeout(300);
    await expect(enlace).toHaveCSS('color', inicial);
  });
});
