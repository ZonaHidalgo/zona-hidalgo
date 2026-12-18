import { expect, it } from 'vitest';
import { leerWebp } from '../../src/lib/webp';

const headers = { 'Content-Type': 'image/webp' };
it('conserva el límite exacto sin requerir Content-Length', async () => {
  const blob = await leerWebp(new Response(new Uint8Array(184320), { headers }));
  expect(blob.size).toBe(184320);
  expect(blob.type).toBe('image/webp');
});

it.each([null, '1', '184321'])('cancela ante exceso con longitud declarada %s', async (valor) => {
  let cancelado = false;
  const stream = new ReadableStream({
    pull(c) { c.enqueue(new Uint8Array(100000)); },
    cancel() { cancelado = true; },
  });
  const r = new Response(stream, { headers });
  if (valor) r.headers.set('content-length', valor);
  await expect(leerWebp(r)).rejects.toThrow();
  expect(cancelado).toBe(true);
});

it('rechaza contenido vacío, parcial o con un tipo parecido', async () => {
  await expect(leerWebp(new Response('', { headers }))).rejects.toThrow();
  await expect(leerWebp(new Response('x', { headers, status: 206 }))).rejects.toThrow();
  await expect(leerWebp(new Response('x', { headers: { 'Content-Type': 'image/webpx' } }))).rejects.toThrow();
});
