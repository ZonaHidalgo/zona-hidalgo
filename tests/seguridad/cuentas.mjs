import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const sql = (command) =>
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
      '-U',
      'postgres',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      command,
    ],
    { encoding: 'utf8' },
  ).trim();
const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const payload = [
  enc({ alg: 'HS256', typ: 'JWT' }),
  enc({ role: 'service_role', exp: Math.floor(Date.now() / 1000) + 300 }),
].join('.');
const jwt =
  payload + '.' + createHmac('sha256', process.env.ZH_JWT).update(payload).digest('base64url');
let pruebas = 0;
async function request(path, status, method = 'GET', token, body) {
  const auth = path.startsWith('/auth');
  const res = await fetch('http://127.0.0.1:' + (auth ? '15432' + path.slice(5) : '15431' + path), {
    method,
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  assert.equal(
    res.status,
    status,
    method + ' ' + path + ' ' + res.status + ' ' + (data?.code ?? ''),
  );
  pruebas++;
  return data;
}
const password = randomUUID(),
  email = 'editor@example.invalid';
async function cuenta(email) {
  const { id } = await request('/auth/admin/users', 200, 'POST', jwt, {
    email,
    password,
    email_confirm: true,
  });
  assert.match(id, /^[0-9a-f-]{36}$/);
  const login = await request('/auth/token?grant_type=password', 200, 'POST', null, {
    email,
    password,
  });
  return { id, token: login.access_token };
}
const { id, token } = await cuenta(email),
  otro = (await cuenta('otro@example.invalid')).token;
sql("insert into zh_privado.administradores(usuario) values('" + id + "')");
export { request, pruebas, id, email, password, token, otro, sql, jwt };
