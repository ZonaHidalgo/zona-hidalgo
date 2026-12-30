export const origen = 'http://127.0.0.1:4322/zona-hidalgo/';
const api = 'https://xqakbslqwrujbiezzvqm.supabase.co';
export async function redLocal(page, caida = () => false) {
  await page.route('**/*', async (route) => {
    const r = route.request(),
      u = new URL(r.url());
    if (u.origin === new URL(origen).origin) return route.continue();
    if (u.origin !== api || caida()) return route.abort();
    const auth = u.pathname.startsWith('/auth/v1/');
    const edge = u.pathname === '/functions/v1/medios';
    if (!edge && !auth && !u.pathname.startsWith('/rest/v1/')) return route.abort();
    const headers = r.headers();
    delete headers.host;
    const destino =
      'http://127.0.0.1:' +
      (edge ? '15435' : auth ? '15432' : '15431') +
      (edge ? '/' : u.pathname.replace(/^\/(auth|rest)\/v1/, '')) +
      u.search;
    const response = await fetch(destino, {
      headers,
      method: r.method(),
      body: r.postDataBuffer() ?? undefined,
      redirect: 'manual',
    });
    console.log(
      r.method(),
      u.pathname.replace(/factors\/[a-f0-9-]+/, 'factors/local'),
      response.status,
    );
    await route.fulfill({
      status: response.status,
      headers: {
        'access-control-allow-origin': '*',
        'content-type': response.headers.get('content-type') || 'application/json',
      },
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
}
