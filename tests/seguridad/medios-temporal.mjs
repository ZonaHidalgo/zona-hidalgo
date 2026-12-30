// Conserva las reglas de origen del código alojado. La red de Deno se limita a loopback.
import assert from 'node:assert/strict';
const api = 'https://aislado.invalid';
assert.equal(Deno.env.get('SUPABASE_URL'), api);
const pedir = globalThis.fetch;
globalThis.fetch = (url, opciones) => {
  const u = new URL(url);
  assert.equal(u.origin, api);
  const servicio = u.pathname.split('/')[1];
  const puerto = { rest: 15431, auth: 15432, storage: 15434 }[servicio];
  assert(puerto && u.pathname.startsWith('/' + servicio + '/v1/'));
  return pedir('http://127.0.0.1:' + puerto + u.pathname.slice(servicio.length + 4) + u.search, {
    ...opciones,
    redirect: 'error',
  });
};
const servir = Deno.serve;
Deno.serve = (_, fn) => servir({ hostname: '127.0.0.1', port: 15435 }, fn);
await import('../../supabase/functions/medios/index.ts');
