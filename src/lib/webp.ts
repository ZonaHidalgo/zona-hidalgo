// Mismo máximo que el bucket. Content-Length puede faltar o referirse al cuerpo comprimido.
const maximo = 180 * 1024;

export async function leerWebp(r: Response): Promise<Blob> {
  if (
    r.status !== 200 ||
    !r.body ||
    r.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'image/webp' ||
    Number(r.headers.get('content-length')) > maximo
  ) {
    await r.body?.cancel();
    throw Error('Respuesta de imagen no válida.');
  }
  const lector = r.body.getReader();
  const bytes = new Uint8Array(maximo);
  let usados = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (usados + value.byteLength > maximo) {
        await lector.cancel();
        throw Error('La imagen supera los 180 KiB.');
      }
      bytes.set(value, usados);
      usados += value.byteLength;
    }
  } finally {
    lector.releaseLock();
  }
  if (!usados) throw Error('La imagen está vacía.');
  return new Blob([bytes.subarray(0, usados)], { type: 'image/webp' });
}

export async function fotoEditor(url: string, auth: string, clave: string) {
  const r = await fetch(url, {
    headers: { Authorization: auth, apikey: clave },
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  });
  const bytes = new Uint8Array(await (await leerWebp(r)).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192)
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}
