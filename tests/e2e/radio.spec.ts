import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

test('peso inicial con el reloj real del navegador', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  const peso = await page.evaluate(() => {
    const entradas = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ];
    return entradas.reduce(
      (total, entrada) => total + (entrada as PerformanceResourceTiming).decodedBodySize,
      0,
    );
  });
  console.log('Carga local sin comprimir (bytes)', peso);
  expect(peso).toBeGreaterThan(0);
  expect(peso).toBeLessThan(800000);
});

test('programación de fin de semana en hora del centro de México', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T19:59:59-06:00'));
  await page.goto('./');
  await expect(page.locator('#cotorreando-y-anime .etiqueta')).toHaveText(
    'Sábado / Domingo · 20:00 – 21:30',
  );
  await expect(page.locator('#actual')).toBeHidden();
  await expect(page.locator('.cita')).toContainText('Hoy · 20:00');
  for (const [fecha, enVivo, siguiente] of [
    ['2026-12-05T20:00:00', true, 'Mañana'],
    ['2026-12-05T21:30:00', false, 'Mañana'],
    ['2026-12-06T21:29:59', true, 'Sábado'],
    ['2026-12-06T21:30:00', false, 'Sábado'],
  ] as const) {
    await page.clock.setFixedTime(new Date(fecha + '-06:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    if (enVivo) {
      await expect(page.locator('#actual')).toBeVisible();
      await expect(page.locator('#actual strong')).toHaveText('Cotorreando y Anime');
    } else {
      await expect(page.locator('#actual')).toBeHidden();
    }
    await expect(page.locator('.cita')).toContainText(siguiente + ' · 20:00');
  }
});

test('sitio estático, enlaces y contenido de producción', async ({ page, baseURL }) => {
  const errores: string[] = [];
  page.on('pageerror', (err) => errores.push(err.message));
  page.on('response', (r) => {
    if (!r.ok() || !r.url().startsWith(baseURL!)) errores.push(r.url());
  });
  await page.goto('./');
  const html = await page.content();
  expect(html).not.toMatch(/Salvador|forja del metal|en concierto con|programa3\.jpg|ECN\.jpg/i);
  await expect(page.locator('#equipo summary')).toHaveText([
    'Argel Jovanny Zamora Lozano',
    'Jonatan Espinoza Fernández',
  ]);
  await expect(page.locator('#equipo')).not.toContainText(/Mariana|Norma|Medrano/i);
  await expect(page.locator('#cotorreando-y-anime')).toContainText('Argel, Mariana y Darmer');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.acciones a').first()).toHaveAttribute(
    'href',
    'https://www.youtube.com/@ZonaHidalgoRadio',
  );
  await expect(page.locator('#videos a')).toHaveAttribute(
    'href',
    'https://www.youtube.com/@ZonaHidalgoRadio',
  );
  await expect(page.locator('#menu a').first()).toHaveAttribute('href', '#videos');
  await expect(page.locator('.radio-fija')).toHaveAttribute(
    'href',
    'https://zonahidalgo.radiostream123.com/',
  );
  await expect(page.locator('.radio-portada')).toHaveAttribute(
    'href',
    'https://zonahidalgo.radiostream123.com/',
  );
  await expect(page.locator('.redes a')).toHaveCount(5);
  await expect(page.locator('a.whatsapp')).toHaveAttribute('href', 'https://wa.me/527751641031');
  await expect(page.locator('#visitas')).toBeHidden();
  await expect(page.locator('audio, iframe, [autoplay]')).toHaveCount(0);
  if (!(await page.locator('[data-foto]').count())) {
    await expect(page.locator('#galeria')).toContainText('primeras fotos');
  }
  expect(
    await page.evaluate(() =>
      Array.from(document.links)
        .filter((l) => l.hash && l.origin === location.origin)
        .every((l) => document.getElementById(l.hash.slice(1))),
    ),
  ).toBe(true);
  await page.evaluate(async () => {
    for (const img of document.images) {
      img.loading = 'eager';
      await img.decode();
    }
  });
  expect(errores).toEqual([]);
});

test('navegación, teclado, anclas anteriores y compartir', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await page.locator('#galeria').scrollIntoViewIfNeeded();
  await expect(page.locator('.radio-fija')).toBeInViewport();
  await page.locator('#abrir').press('Enter');
  await expect(page.locator('nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#abrir')).toBeFocused();
  await page.locator('#abrir').click();
  await page.getByRole('link', { name: 'Equipo' }).click();
  await expect(page).toHaveURL(/#equipo$/);
  await expect(page.locator('nav')).toBeHidden();
  await page.locator('.personas summary').first().press('Enter');
  await expect(page.locator('.personas p').first()).toBeVisible();
  await page.locator('.programa summary').press('Space');
  await expect(page.locator('.programa p').last()).toBeVisible();
  await page.goto('./#mision');
  await expect(page.locator('#mision p')).toBeVisible();
  await page.goto('./#staff');
  await expect(page.locator('#equipo h2')).toBeInViewport();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'share', {
      value: ({ url }: { url: string }) => (document.title = url),
    }),
  );
  await page.locator('.programa .compartir').click();
  await expect(page).toHaveTitle('https://zonahidalgo.github.io/zona-hidalgo/#cotorreando-y-anime');
});

test('persistencia, movimiento reducido y control de temporada', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T00:30:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const boton = page.locator('#temporada');
  await expect(boton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cielo')).toBeVisible();
  await expect(page.locator('.trineo')).toHaveCSS('animation-name', 'none');
  const pixels = () => page.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  await expect.poll(async () => (await pixels()).length).toBeGreaterThan(9000);
  const quieto = await pixels();
  await page.waitForTimeout(150);
  expect((await pixels()) === quieto).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await pixels()) !== quieto).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const pausa = await pixels();
  await page.waitForTimeout(150);
  expect((await pixels()) === pausa).toBe(true);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await pixels()) !== pausa).toBe(true);
  await boton.click();
  await expect(page.locator('canvas')).toBeHidden();
  await page.reload();
  await expect(boton).toHaveAttribute('aria-pressed', 'false');
  await boton.click();
  await expect(page.locator('canvas')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-07T06:00:01Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(boton).toBeHidden();
  await expect(page.locator('.cielo')).toBeHidden();
  await expect(page.locator('canvas')).toBeHidden();
});

for (const sinTouch of [false, true])
  test(
    'galería con dos fotos de prueba' + (sinTouch ? ' sin constructor Touch' : ''),
    async ({ page }) => {
      if (sinTouch)
        await page.addInitScript(() => {
          Object.defineProperty(window, 'Touch', { value: undefined });
        });
      // Sustituye el estado vacío en memoria sin incorporar fotografías a la colección.
      await page.route('**/zona-hidalgo/', async (route) => {
        const html = readFileSync('dist/index.html', 'utf8');
        // Imagen local de un píxel, independiente del formato y los atributos del favicon.
        const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
        const enlaces = ['Uno', 'Dos'].map(
          (alt) => '<a href="' + src + '" data-foto><img alt="' + alt + '" src="' + src + '"></a>',
        );
        await route.fulfill({
          contentType: 'text/html',
          body: html.replace('<dialog ', enlaces.join('') + '<dialog '),
        });
      });
      await page.goto('./');
      await page.locator('[data-foto]').first().press('Enter');
      const visor = page.getByRole('dialog');
      await expect(visor).toBeVisible();
      await page.keyboard.press('ArrowLeft');
      await expect(visor).toContainText('2 / 2');
      await page.keyboard.press('ArrowRight');
      await expect(visor).toContainText('1 / 2');
      // Safari y Firefox de escritorio pueden no exponer los constructores Touch.
      // En ese caso conserva los mismos datos del gesto que consumen los listeners.
      const inicio = { clientX: 180, clientY: 100, identifier: 0 };
      const fin = { ...inicio, clientX: 50 };
      if (
        await page.evaluate(() => typeof Touch === 'function' && typeof TouchEvent === 'function')
      ) {
        await visor.dispatchEvent('touchstart', { touches: [inicio] });
        await visor.dispatchEvent('touchend', { changedTouches: [fin] });
      } else {
        await visor.evaluate(
          (elemento, { inicio, fin }) => {
            elemento.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [inicio] }));
            elemento.dispatchEvent(Object.assign(new Event('touchend'), { changedTouches: [fin] }));
          },
          { inicio, fin },
        );
      }
      await expect(visor).toContainText('2 / 2');
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-foto]').first()).toBeFocused();
    },
  );

test('sin desbordamientos y portada completa', async ({ page }) => {
  await page.goto('./');
  for (const width of [
    320, 360, 375, 390, 412, 480, 540, 760, 768, 800, 801, 820, 960, 1000, 1001, 1024, 1120, 1121,
    1160, 1161, 1280, 1366, 1440, 1920,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    const medidas = await page.evaluate(async () => {
      await document.fonts.ready;
      const img = document.querySelector<HTMLImageElement>('.funda')!;
      // El navegador puede cambiar de recurso srcset tras ajustar el ancho.
      await new Promise<void>(listo => requestAnimationFrame(() => listo()));
      await img.decode();
      const caja = img.getBoundingClientRect();
      return [
        document.documentElement.scrollWidth <= innerWidth,
        caja.right <= innerWidth,
        caja.left >= 0,
        img.naturalWidth > 0,
      ];
    });
    expect(medidas, String(width)).toEqual([true, true, true, true]);
  }
});

for (const width of [390, 1440])
  test('accesibilidad ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date('2026-08-15T12:00:00Z'));
    await page.goto('./');
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('.cielo')).toBeVisible();
    const navidad = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(navidad.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  });

for (const dia of ['23', '03']) test('nieve, luces y vuelo con descanso el ' + dia, async ({ page }) => {
  await page.clock.setFixedTime(new Date((dia === '03' ? '2027-01-' : '2026-12-') + dia + 'T17:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await expect(page.locator('.bombilla').first()).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    // Al redimensionar se reemplazan las bombillas. WebKit puede tardar varios
    // fotogramas en aplicar los desfases a los grupos SVG recién insertados.
    await expect.poll(async () => page.locator('.bombilla').evaluateAll((bombillas) => {
      const luces = bombillas.map(b => Number(getComputedStyle(b).opacity));
      const amplitud = Math.max(...luces) - Math.min(...luces);
      return {
        cantidad: luces.length,
        alternan: amplitud > 0.2,
        opacidades: luces.slice(0, 4),
        desfases: bombillas.slice(0, 4).map(b => getComputedStyle(b).animationDelay),
      };
    })).toMatchObject({ alternan: true });
    const medidas = await page.evaluate(async () => {
      await new Promise<void>((listo) =>
        requestAnimationFrame(() => requestAnimationFrame(() => listo())),
      );
      const trineo = document.querySelector('.trineo')!;
      const luna = document.querySelector('circle[fill="url(#luna)"]')!.getBoundingClientRect();
      const vuelo = trineo
        .getAnimations()
        .find((a) => (a as CSSAnimation).animationName === 'vuelo')!;
      vuelo.pause();
      const posicion = (t: number) => {
        vuelo.currentTime = t;
        return trineo.getBoundingClientRect();
      };
      const inicio = posicion(0);
      const delante = posicion(innerWidth < 760 ? 13000 : 15000);
      const fuera = [20000, 22500, 24999].every((t) => posicion(t).left >= innerWidth);
      const vuelta = posicion(26000);
      return {
        inicio: inicio.right <= 0,
        cruza:
          delante.left < luna.x + luna.width / 2 &&
          delante.right > luna.x + luna.width / 2 &&
          delante.top < luna.bottom &&
          delante.bottom > luna.top,
        fuera,
        vuelve: vuelta.left < 0 && vuelta.right > 0,
      };
    });
    expect(medidas).toMatchObject({ inicio: true, cruza: true, fuera: true, vuelve: true });
    await page.locator('#contacto').scrollIntoViewIfNeeded();
    await expect(page.locator('#nieve')).toHaveCSS('position', 'fixed');
    expect(await page.locator('#nieve').boundingBox()).toEqual({ x: 0, y: 0, width, height: 844 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }
});

test('la marca oficial aparece en la cabecera, la portada, el equipo y el pie', async ({ page }) => {
  await page.goto('./');
  const icono = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(icono).toMatch(/logo-radio.*webp$/);
  const imagenes = page.locator('header .marca img, .caratula .sello, #equipo .rotulo, footer .marca img');
  await expect(imagenes).toHaveCount(4);
  for (const imagen of await imagenes.all()) {
    await expect(imagen).toHaveAttribute('src', icono!);
    const caja = await imagen.boundingBox();
    expect(caja!.width).toBeCloseTo(caja!.height, 0);
  }
  const social = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(social).toMatch(/logo\..*jpg$/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', social!);
});

test('cambia a Año Nuevo y Reyes a medianoche y retira los efectos el 7 sin recargar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-26T05:59:30Z') });
  await page.clock.pauseAt(new Date('2026-12-26T05:59:57Z'));
  await page.goto('./');
  await expect(page.locator('.santa')).toBeVisible();
  await expect(page.locator('.belen')).toBeHidden();
  await page.clock.fastForward(3000);
  await expect(page.locator(".hero")).toHaveAttribute("data-fiesta", "nuevo");
  await page.clock.fastForward(6 * 86400000);
  await expect(page.locator('.santa')).toBeHidden();
  await expect(page.locator('.caravana use')).toHaveCount(3);
  await expect(page.locator('.belen')).toBeVisible();
  await expect(page.locator('.belen')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.guirnalda')).toHaveCount(1);
  await page.clock.fastForward(6 * 86400000);
  await expect(page.locator('#temporada')).toBeHidden();
  await expect(page.locator('#nieve')).toBeHidden();
  await expect(page.locator('.guirnalda')).toHaveCount(0);
});
