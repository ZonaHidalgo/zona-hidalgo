import { expect, test } from '@playwright/test';

test('ciclo anual en la portada sin duplicar capas ni reemplazar enlaces', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T15:59:50Z') });
  await page.clock.pauseAt(new Date('2027-01-01T16:00:00Z'));
  await page.goto('./');
  await expect(page.locator('.caravana')).toBeVisible();
  await expect(page.locator('#elegir')).toHaveCount(0);
  const enlaces = page.locator('.acciones a');
  const destinos = await enlaces.evaluateAll((a) => a.map((el) => el.getAttribute('href')));
  expect(destinos).toHaveLength(2);
  let previo = Date.parse('2027-01-01T16:00:00Z');
  for (const [dia, id] of [
    ['01-07', ''],
    ['02-14', 'amor'],
    ['03-20', 'primavera'],
    ['04-25', 'infancia'],
    ['05-01', 'madres'],
    ['06-20', 'padres'],
    ['07-01', 'verano'],
    ['08-31', 'feria'],
    ['09-16', 'patrias'],
    ['10-30', 'leyendas'],
    ['11-01', 'muertos'],
    ['12-25', 'navidad'],
    ['12-31', 'nuevo'],
  ]) {
    const fecha = Date.parse('2027-' + dia + 'T16:00:00Z');
    await page.clock.fastForward(fecha - previo);
    previo = fecha;
    await expect(page.locator('.hero')).toHaveAttribute('data-fiesta', id);
    await expect(page.locator('.panorama,.guirnalda')).toHaveCount(id ? 1 : 0);
    expect(await enlaces.evaluateAll((a) => a.map((el) => el.getAttribute('href')))).toEqual(
      destinos,
    );
  }
});
