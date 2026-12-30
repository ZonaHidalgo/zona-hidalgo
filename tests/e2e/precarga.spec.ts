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
  // En renderizado por software se pueden omitir fotogramas completos durante
  // la pausa del proceso. Medir las fases de las animaciones CSS originales.
  await expect(panel).toHaveRole('status');
  await expect(panel).toContainText('Cargando...');
  await expect(page.locator('.navidad')).toBeVisible();
  await expect.poll(() => panel.locator('img').evaluate(el => el instanceof HTMLImageElement ? el.naturalWidth : 0)).toBeGreaterThan(0);
  const fases = await panel.evaluate(async capa => {
    const trazo = capa.querySelector('path')!;
    const logo = capa.querySelector('img')!;
    const dibujo = trazo.getAnimations()[0];
    const color = logo.getAnimations()[0];
    await Promise.all([dibujo.ready, color.ready]);
    const inicio = Number(dibujo.currentTime);
    const entrada = capa.getAnimations().filter(a => a instanceof CSSTransition);
    await Promise.all(entrada.map(a => a.finished));
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const avanza = Number(dibujo.currentTime) > inicio;
    const opacidad = getComputedStyle(capa).opacity;
    const duracion = Number(dibujo.effect!.getTiming().duration);
    dibujo.pause();
    color.pause();
    dibujo.currentTime = duracion * 0.5;
    const linea = parseFloat(getComputedStyle(trazo).strokeDashoffset);
    color.currentTime = duracion * 0.8;
    const marca = getComputedStyle(logo).opacity;
    // El navegador debe cruzar el límite por sí mismo y empezar otro ciclo.
    dibujo.currentTime = duracion * 0.9;
    const vuelta = dibujo.effect!.getComputedTiming().currentIteration;
    dibujo.play();
    color.play();
    return { avanza, opacidad, linea, marca, vuelta };
  });
  expect(fases).toMatchObject({ avanza: true, opacidad: '1', marca: '1', vuelta: 0 });
  expect(fases.linea).toBeLessThan(0.9);
  await expect.poll(() => panel.locator('path').first().evaluate(el =>
    el.getAnimations()[0].effect!.getComputedTiming().currentIteration)).toBe(1);
  await expect(panel).toHaveCSS('opacity', '1');
  await panel.evaluate(capa => {
    const observer = new MutationObserver(() => {
      if (!capa.classList.contains('saliendo')) return;
      document.body.dataset.punteroSalida = getComputedStyle(capa).pointerEvents;
      observer.disconnect();
    });
    observer.observe(capa, { attributes: true, attributeFilter: ['class'] });
  });
  liberar();
  await expect(panel).toHaveCount(0, { timeout: 2000 });
  await expect(page.locator('body')).toHaveAttribute('data-puntero-salida', 'none');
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
    const canal = page.locator('.acciones .boton:visible');
    await expect(canal).toHaveCount(1);
    await expect(canal).toHaveAttribute('href', 'https://www.youtube.com/@ZonaHidalgoRadio');
    await expect(page.locator('.radio-portada')).toBeVisible();
  });
});

if (process.env.ZH_CI_PANEL === '1') {
  test('el panel conectado libera el formulario después de la recuperación simulada', async ({ page, baseURL }) => {
    let liberar!: () => void;
    let envios = 0;
    const espera = new Promise<void>(resolve => { liberar = resolve; });
    await page.route('**/*', async ruta => {
      const req = ruta.request();
      const url = new URL(req.url());
      if (url.origin === new URL(baseURL!).origin) return ruta.continue();
      if (url.pathname !== '/auth/v1/recover' || req.method() !== 'POST') return ruta.abort();
      envios++;
      await espera;
      return ruta.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': new URL(baseURL!).origin } });
    });
    await page.goto('./admin/');
    await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click();
    const correo = page.locator('input[type=email]');
    await correo.fill('prueba@example.invalid');
    const boton = page.getByRole('button', { name: 'Enviar enlace' });
    await boton.click();
    const capa = page.locator('#precarga[data-variante=blanca]');
    try {
      await expect(capa).toBeVisible();
      await expect(boton).toBeDisabled();
      expect(envios).toBe(1);
    } finally {
      liberar();
    }
    await expect(capa).toBeHidden();
    await expect(page.getByText(/Si la cuenta/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    await page.locator('input[type=email]').click();
    await expect(page.locator('input[type=email]')).toBeFocused();
  });
}
