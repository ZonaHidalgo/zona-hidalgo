import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function retenerPortada(page: Page) {
  let liberar!: () => void;
  const espera = new Promise<void>((resolver) => { liberar = resolver; });
  await page.route('**/portada.*.webp', async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#precarga')).toBeVisible();
  return liberar;
}

test('una carga rápida omite el dibujo y navegar entre secciones no lo reinicia', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  // Sin avanzar el reloj, ni siquiera debe activarse el temporizador del umbral.
  await page.goto('./');
  await expect(page.locator('#precarga')).toHaveCount(0);
  await page.clock.resume();
  await page.locator('nav a').first().click();
  await expect(page).toHaveURL(/#videos$/);
  await expect(page.locator('#precarga')).toHaveCount(0);
});

test('el trazado se repite y termina al cargar la portada en Navidad', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T18:00:00Z'));
  const liberar = await retenerPortada(page);
  const panel = page.locator('#precarga');
  await expect(panel).toHaveCSS('opacity', '1');
  await expect(panel).toHaveRole('status');
  await expect(panel).toContainText('Cargando...');
  await expect(page.locator('.navidad')).toBeVisible();
  const trazo = panel.locator('path').first();
  await expect.poll(() => trazo.evaluate(el => parseFloat(getComputedStyle(el).strokeDashoffset)))
    .toBeLessThan(0.9);
  await expect.poll(
    () => panel.locator('img').evaluate(el => getComputedStyle(el).opacity),
    { intervals: [100], timeout: 5000 },
  ).toBe('1');
  await expect.poll(() => trazo.evaluate(el =>
    el.getAnimations()[0].effect?.getComputedTiming().currentIteration)).toBe(1);
  liberar();
  await expect(panel).toHaveCount(0, { timeout: 2000 });
  await expect(page.locator('.radio-portada')).toBeVisible();
  await expect(page.locator('#nieve')).toBeVisible();
});

test('en móvil sin movimiento muestra la marca estática y admite teclado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const liberar = await retenerPortada(page);
  const panel = page.locator('#precarga');
  await expect(panel.locator('img')).toBeVisible();
  expect(await panel.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  const auditoria = await new AxeBuilder({ page }).include('#precarga')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(auditoria.violations.map(v => v.id)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.saltar')).toBeFocused();
  liberar();
});

test('un error del logotipo no deja bloqueada la página', async ({ page }) => {
  await page.route('**/logo-radio.*', route => route.abort());
  const liberar = await retenerPortada(page);
  await expect(page.locator('#precarga img')).toBeHidden();
  liberar();
  await expect(page.locator('#precarga')).toHaveCount(0, { timeout: 2000 });
});

test('el límite de seguridad libera la página aunque la portada no responda', async ({ page }) => {
  await page.clock.install();
  const liberar = await retenerPortada(page);
  await page.clock.fastForward(8000);
  await expect(page.locator('#precarga')).toHaveCount(0, { timeout: 1500 });
  liberar();
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('la página sigue disponible desde el primer momento', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#precarga')).toBeHidden();
    await expect(page.locator('.acciones .boton')).toBeVisible();
    await expect(page.locator('.radio-portada')).toBeVisible();
  });
});
