// Pila local exclusiva de test:integracion. Los servicios externos quedan bloqueados.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { origen, redLocal } from './red-local.mjs';
import { execFileSync } from 'node:child_process';
const sql = (q) => {
  assert(/^zh_prueba_\d+$/.test(process.env.COMPOSE_PROJECT_NAME));
  return execFileSync(
    'docker',
    [
      'compose',
      '-f',
      'tests/seguridad/compose.yaml',
      'exec',
      '-T',
      'db',
      'psql',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-qAtc',
      q,
    ],
    { encoding: 'utf8' },
  ).trim();
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await redLocal(page);
    const respuestas = [];
    page.on('response', (r) => {
      if (r.ok()) respuestas.push(r);
    });
    await page.goto(origen, { waitUntil: 'networkidle' });
    await expect(page.locator('.programa h3')).toContainText('Cotorreando');
    const medir = async (etapa) => {
      const consumo = { pages: 0, json: 0, medios: 0, externos: 0, consultas: 0 };
      for (const r of respuestas.slice()) {
        const u = new URL(r.url());
        if (r.url().startsWith(origen)) consumo.pages += (await r.body()).length;
        else if (u.pathname.startsWith('/rest/')) {
          consumo.json += (await r.body()).length;
          consumo.consultas++;
        } else if (u.pathname.startsWith('/functions/')) consumo.medios++;
        else consumo.externos++;
      }
      assert.equal(consumo.medios, 0);
      assert.equal(consumo.externos, 0);
      console.log(width, etapa, JSON.stringify(consumo));
    };
    await medir('inicial');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator('#galeria').scrollIntoViewIfNeeded();
    await expect
      .poll(() => respuestas.filter((r) => r.url().includes('/rest/v1/coberturas')).length)
      .toBe(1);
    await page.waitForLoadState('networkidle');
    await medir('galería');
    await page.close();
  }
  assert.equal(sql('select count(*) from public.coberturas'), '0');
  const agregar = (inicio, fin, fecha) =>
    sql(
      "insert into public.coberturas(titulo,fecha,lugar,descripcion,video,publicado) select 'Prueba '||i,date '" +
        fecha +
        "','Hidalgo','Sesión de prueba','abcdefghijk',true from generate_series(" +
        inicio +
        ',' +
        fin +
        ') i',
    );
  agregar(1, 6, '2026-12-01');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await redLocal(page);
  let lecturas = 0;
  page.on('response', (r) => {
    if (r.url().includes('rest/v1/coberturas')) lecturas++;
  });
  await page.goto(origen);
  const galeria = page.locator('#galeria');
  await galeria.scrollIntoViewIfNeeded();
  const filas = galeria.locator('.coberturas article h3');
  await expect(filas).toHaveCount(3);
  agregar(7, 7, '2026-12-02');
  const boton = galeria.getByRole('button', { name: 'Más coberturas' });
  await boton.click();
  await expect(filas).toHaveCount(6);
  assert.equal(new Set(await filas.allTextContents()).size, 6);
  assert(!(await filas.allTextContents()).includes('Prueba 7'));
  await expect(boton).toHaveCount(0);
  assert.equal(lecturas, 2);
  console.log(
    'Seis filas con fecha igual en dos peticiones. Una inserción intermedia no duplica ni salta filas.',
  );
} finally {
  await browser.close();
}
