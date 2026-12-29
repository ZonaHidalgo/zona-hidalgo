import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pin } from './totp-local.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
assert(/^zh_prueba_\d+$/.test(process.env.COMPOSE_PROJECT_NAME));
const base = 'http://127.0.0.1:15432';
const correo = randomUUID() + '@example.invalid',
  password = randomUUID();
async function auth(path, body, jwt) {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + jwt },
    body: JSON.stringify(body),
  });
  assert(r.ok, path + ' ' + r.status);
  return r.json();
}
const u = await auth(
  '/admin/users',
  { email: correo, password, email_confirm: true },
  process.env.ZH_SERVICE,
);
let { access_token: t } = await auth(
  '/token?grant_type=password',
  { email: correo, password },
  process.env.ZH_ANON,
);
const claves = {},
  ids = {},
  usados = {};
async function codigo(nombre) {
  const ahora = () => Math.floor(Date.now() / 30000);
  while (usados[nombre] === ahora() || Date.now() % 30000 > 28000)
    await new Promise((r) => setTimeout(r, 300));
  usados[nombre] = ahora();
  return pin(claves[nombre]);
}
for (const nombre of ['Principal', 'Respaldo']) {
  const f = await auth('/factors', { friendly_name: nombre, factor_type: 'totp' }, t);
  claves[nombre] = f.totp.secret;
  ids[nombre] = f.id;
  const c = await auth('/factors/' + f.id + '/challenge', {}, t);
  t = (
    await auth(
      '/factors/' + f.id + '/verify',
      { challenge_id: c.id, code: await codigo(nombre) },
      t,
    )
  ).access_token;
}
const server = spawn(process.execPath, ['scripts/qa/rotacion.mjs']);
const url = String((await once(server.stdout, 'data'))[0]).trim();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6500);
  p.on('dialog', (d) => d.accept());
  await p.route('**/*', async (route) => {
    const r = route.request(),
      a = new URL(r.url());
    if (r.url() === url) return route.continue();
    if (
      a.origin !== 'https://xqakbslqwrujbiezzvqm.supabase.co' ||
      !a.pathname.startsWith('/auth/v1/')
    )
      return route.abort();
    const path = a.pathname.slice(8);
    const res = await fetch(base + path + a.search, {
      method: r.method(),
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        Authorization: r.headers().authorization || 'Bearer ' + process.env.ZH_ANON,
      },
      body: r.postData() || undefined,
    });
    const b = await res.text();
    console.log(path.replace(/[0-9a-f-]{36}/g, 'factor'), res.status);
    if (path === '/factors' && res.ok) {
      const info = JSON.parse(b);
      claves[JSON.parse(r.postData()).friendly_name] = info.totp.secret;
    }
    await route.fulfill({
      status: res.status,
      headers: {
        'access-control-allow-origin': new URL(url).origin,
        'content-type': 'application/json',
      },
      body: b,
    });
  });
  const btn = p.locator('#continuar');
  const texto = async (s) => expect(p.locator('#titulo')).toContainText(s);
  const iniciar = async (id) => {
    await p.goto(url);
    await p.fill(
      '#control',
      JSON.stringify({ qa: id, correo, principio: ids.Principal, reserva: ids.Respaldo }),
    );
    await p.fill('#publica', 'sb_publishable_simulada_para_entorno_local');
    await btn.click();
    await p.fill('#dato', password);
    await btn.click();
  };
  await iniciar(u.id);
  for (const [i, n] of [
    'Respaldo',
    'Principal QA 2',
    'Principal QA 2',
    'Respaldo QA 2',
    'Principal QA 2',
  ].entries()) {
    if (i) {
      await texto('Acceso exclusivo');
      await p.fill('#dato', password);
      await btn.click();
    }
    await texto('Paso ' + (i + 1));
    await p.fill('#dato', await codigo(n));
    await btn.click();
    if (i === 0 || i === 2) {
      await texto('Registrar');
      await btn.click();
      await p.locator('#qr').waitFor();
      await expect.poll(() => p.locator('#qr').evaluate((el) => el.naturalWidth > 0)).toBe(true);
      await p.fill('#dato', await codigo(i === 0 ? 'Principal QA 2' : 'Respaldo QA 2'));
      await btn.click();
    } else if (i !== 4) {
      await texto('Retirar');
      await btn.click();
    }
  }
  await texto('Rotación comprobada');
  const fin = await (
    await fetch(base + '/admin/users/' + u.id, {
      headers: { Authorization: 'Bearer ' + process.env.ZH_SERVICE },
    })
  ).json();
  assert.deepEqual(fin.factors.map((f) => f.friendly_name).sort(), [
    'Principal QA 2',
    'Respaldo QA 2',
  ]);
  assert(fin.factors.every((f) => f.status === 'verified' && !Object.values(ids).includes(f.id)));
  console.log('ROTACION_OK');
} finally {
  await browser.close();
  server.kill();
}
