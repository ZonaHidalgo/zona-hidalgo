// Recorre el panel local con GoTrue, PostgREST y Mailpit efímeros. Sin red externa.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { get } from 'node:http';
import { once } from 'node:events';
import { chromium, expect } from '@playwright/test';
import { completarAlta } from '../../scripts/titular.mjs';
import { retorno } from '../../scripts/activacion/panel.mjs';
import { recursoTemporal, fotosPrivadas } from './activacion-remota.mjs';
import { redLocal } from './red-local.mjs';
import { pin } from './totp-local.mjs';

assert.match(process.env.COMPOSE_PROJECT_NAME || '', /^zh_prueba_\d+$/);
assert.equal(process.env.ZH_TITULAR, '1');
assert(!process.env.ZH_COPIA_LOCAL);
const auth = 'http://127.0.0.1:15432';
const inicio = 'http://127.0.0.1:3000/';
const temporal = process.env.ZH_REMOTO === '1';
const panel = temporal ? retorno : inicio + 'zona-hidalgo/admin/';
const ensayoQA = process.env.ZH_QA === '1';
if (ensayoQA) assert(temporal);
const email = ensayoQA ? 'prueba@example.invalid' : 'titular@example.invalid';
const password = randomUUID();
const ejecutar = (sql) =>
  execFileSync(
    'docker',
    [
      'compose',
      '-f',
      'tests/seguridad/compose.yaml',
      'exec',
      '-T',
      'db',
      'psql',
      '-XqAt',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: sql, encoding: 'utf8' },
  ).trim();
const generar = (nombre) =>
  execFileSync(
    process.execPath,
    ['supabase/operaciones/panel/generar.mjs', '--imprimir', nombre + '.sql'],
    { encoding: 'utf8' },
  );
const alta = generar('04-vincular-titular');
const verificar = generar('03-verificar');
const correo = async (path) =>
  (await fetch('http://127.0.0.1:15433/api/v1/' + path, { redirect: 'error' })).json();
const post = (path, body, admin = false) =>
  fetch(auth + path, {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(admin ? { Authorization: 'Bearer ' + process.env.ZH_SERVICE } : {}),
    },
    body: JSON.stringify(body),
  });
assert.equal(ejecutar(verificar), 'SQL_VERIFICADO|0|0|0|f');
const registro = await post('/signup', { email, password });
assert([403, 422].includes(registro.status));
assert.equal((await registro.json()).error_code, 'signup_disabled');
const altaLocal = await post(
  '/admin/users',
  {
    email: ensayoQA ? 'titular@example.invalid' : email,
    password: ensayoQA ? randomUUID() : password,
    email_confirm: true,
  },
  true,
);
assert.equal(altaLocal.status, 200);
const uid = (await altaLocal.json()).id;
assert.equal(ejecutar(completarAlta(alta, uid)), 'SQL_VERIFICADO|1|0|0|f');
assert.equal((await correo('messages')).total, 0);
console.log(
  'Registro público bloqueado, UID único de GoTrue local vinculado con 04, sin invitaciones.',
);

const prueba = ensayoQA
  ? await (
      await import('./administrador-temporal.mjs')
    ).prepararQA({ ejecutar, post, uid, email, password })
  : null;
// Puerto aleatorio para no interferir con un servidor ya abierto en 3000.
// El navegador utiliza exactamente la URL de retorno autorizada en Windows.
const remoto = temporal ? await recursoTemporal() : null;
const servidor = temporal
  ? null
  : (await import('../../dist-privada/scripts/previa/servidor.mjs')).crearVista(() => {
      throw Error('No se permiten medios externos');
    });
if (servidor) {
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const prefijo = temporal ? 'zh-temporal-' : 'zh-';
const clavePKCE = prefijo + 'editor-v1-code-verifier';
const ctx = await browser.newContext({
  locale: 'es-MX',
  viewport: temporal ? { width: 390, height: 844 } : { width: 1366, height: 768 },
  serviceWorkers: 'block',
});
let errorEnvio = 0,
  canjes = 0;
async function abrir(url, perfil = ctx) {
  const p = await perfil.newPage();
  p.setDefaultTimeout(9000);
  await redLocal(p);
  if (remoto) await remoto.red(p);
  else
    await p.route(inicio + '**', async (route) => {
      const u = new URL(route.request().url());
      const headers = { host: u.host };
      if (u.searchParams.has('code'))
        Object.assign(headers, {
          'sec-fetch-site': 'cross-site',
          'sec-fetch-mode': 'navigate',
          'sec-fetch-dest': 'document',
        });
      const r = await new Promise((ok, fail) =>
        get(
          {
            hostname: '127.0.0.1',
            port: servidor.address().port,
            path: u.pathname + u.search,
            headers,
          },
          ok,
        ).on('error', fail),
      );
      const bytes = [];
      for await (const chunk of r) bytes.push(chunk);
      await route.fulfill({
        status: r.statusCode,
        headers: { 'content-type': r.headers['content-type'] || 'text/plain' },
        body: Buffer.concat(bytes),
      });
    });
  await p.route('**/auth/v1/recover**', async (route) => {
    assert.equal(new URL(route.request().url()).searchParams.get('redirect_to'), panel);
    if (!errorEnvio) return route.fallback();
    return route.fulfill({
      status: errorEnvio,
      headers: { 'access-control-allow-origin': '*' },
      json: { message: 'fallo simulado' },
    });
  });
  p.on('request', (r) => {
    if (r.url().includes('grant_type=pkce')) canjes++;
  });
  await p.goto(url);
  return p;
}
try {
  const original = await abrir(temporal ? panel : inicio);
  if (temporal) {
    await original.evaluate(() => {
      localStorage.setItem('zona-hidalgo:temporadas', 'off');
      localStorage.setItem('zh-editor-v1-code-verifier', 'testigo');
    });
  }
  if (!temporal) {
    await original.fill('#publica', 'sb_publishable_simulada_para_entorno_local');
    await original.click('#conectar');
    await original.click('#panel');
  }
  await original.getByRole('button', { name: 'Olvidé mi contraseña' }).click();
  await original.fill('[name=email]', email);
  const enviar = original.getByRole('button', { name: 'Enviar enlace' });
  for (const [valor, aviso] of [
    [429, /límite de solicitudes/],
    [500, /confirmar el envío/],
  ]) {
    errorEnvio = valor;
    await enviar.click();
    await original.getByText(aviso).waitFor();
    assert(await original.evaluate((k) => !localStorage.getItem(k), clavePKCE));
  }
  errorEnvio = 0;
  await enviar.click();
  await original.getByText(/Si la cuenta/).waitFor();
  assert(
    await original.evaluate(
      () => !Object.keys(sessionStorage).some((k) => k.endsWith('-code-verifier')),
    ),
  );
  await expect.poll(async () => (await correo('messages')).total).toBe(1);
  const mensaje = await correo('message/' + (await correo('messages')).messages[0].ID);
  const link = new URL(mensaje.HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
  assert.equal(link.origin, auth);
  const r = await fetch(link, { redirect: 'manual' });
  const regreso = new URL(r.headers.get('location'));
  assert.equal(regreso.origin + regreso.pathname, panel);
  assert(regreso.searchParams.has('code'));
  const perfil = await browser.newContext({ serviceWorkers: 'block' });
  const otro = await abrir(regreso.href, perfil);
  await otro.getByText(/mismo navegador y perfil/).waitFor();
  assert(!otro.url().includes('?'));
  assert.equal(canjes, 0);
  await perfil.close();
  const invalido = await abrir(panel + '?code=' + randomUUID());
  await invalido.getByText(/mismo navegador y perfil/).waitFor();
  assert(await original.evaluate((k) => !!localStorage.getItem(k), clavePKCE));
  await invalido.close();
  console.log(
    'Errores de envío, retorno en otro perfil y código inválido controlados. La solicitud válida se conserva.',
  );
  const p = await abrir(regreso.href);
  const btn = (name) => p.getByRole('button', { name, exact: true });
  await btn('Activar verificación').waitFor();
  assert.equal(p.url(), panel);
  assert(await original.evaluate((k) => !localStorage.getItem(k), clavePKCE));
  assert.equal(canjes, 2);
  const duplicado = await abrir(regreso.href);
  await duplicado.getByText(/mismo navegador y perfil/).waitFor();
  assert.equal(canjes, 2);
  await duplicado.close();
  await p.reload();
  await btn('Activar verificación').click();
  const secret = await p.locator('.secreto').textContent();
  const incorrecto = String((Number(pin(secret)) + 1) % 1000000).padStart(6, '0');
  await p.fill('[name=codigo]', incorrecto);
  await btn('Verificar código').click();
  await p.getByText(/No pudimos verificar el acceso/).waitFor();
  await expect(p.locator('[name=password]')).toHaveCount(0);
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  await p.fill('[name=codigo]', pin(secret));
  await btn('Verificar código').click();
  const clave = p.locator('[name=password]');
  await btn('Guardar contraseña').waitFor();
  await p.reload();
  await btn('Guardar contraseña').waitFor();
  await expect(btn('Nueva cobertura')).toHaveCount(0);
  console.log('Recarga antes y después del segundo factor conserva el paso correcto.');
  await clave.fill('corta');
  assert(!(await clave.evaluate((input) => input.checkValidity())));
  const nueva = randomUUID();
  await clave.fill(nueva);
  await btn('Guardar contraseña').click();
  await btn('Iniciar sesión').waitFor();
  assert(
    await p.evaluate(
      (inicio) =>
        !sessionStorage.getItem(inicio + 'cambio-pendiente') &&
        !sessionStorage.getItem(inicio + 'editor-v1'),
      prefijo,
    ),
  );
  assert.equal(ejecutar(verificar), ensayoQA ? 'SQL_VERIFICADO|2|1|0|f' : 'SQL_VERIFICADO|1|1|0|f');
  assert.equal(ejecutar('select count(*) from auth.sessions'), '0');
  assert.equal((await post('/token?grant_type=password', { email, password })).status, 400);
  console.log(
    'Correo PKCE de una sola activación, TOTP erróneo rechazado y contraseña inicial sustituida. Sin sesiones residuales.',
  );
  if (prueba) {
    await prueba(p, nueva, secret, verificar);
  } else if (temporal) {
    await fotosPrivadas(p, email, nueva, secret, ejecutar);
    assert(
      await p.evaluate(
        () =>
          localStorage.getItem('zh-editor-v1-code-verifier') === 'testigo' &&
          localStorage.getItem('zona-hidalgo:temporadas') === 'off' &&
          !Object.keys(sessionStorage).some((k) => k.startsWith('zh-temporal-editor-v1')),
      ),
    );
    console.log('Preferencias y PKCE del sitio principal intactos.');
  }
} finally {
  await browser.close();
  servidor?.close();
  remoto?.cerrar();
}
