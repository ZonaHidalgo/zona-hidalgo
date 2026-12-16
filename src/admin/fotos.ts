const limite = 180 * 1024;
// Extraer VP8 simple. Algunos navegadores añaden perfiles de color al exportar.
async function simple(blob: Blob) {
  const datos = await blob.arrayBuffer();
  const vista = new DataView(datos);
  for (let i = 12; i + 8 <= datos.byteLength;) {
    const largo = vista.getUint32(i + 4, true);
    const fin = i + 8 + largo + (largo % 2);
    if (fin > datos.byteLength) break;
    if (vista.getUint32(i) === 0x56503820) {
      const b = new Uint8Array(12 + fin - i);
      b.set(new Uint8Array(datos, 0, 12));
      b.set(new Uint8Array(datos, i, fin - i), 12);
      new DataView(b.buffer).setUint32(4, b.length - 8, true);
      return b;
    }
    i = fin;
  }
  throw Error(
    'El navegador no admite la conversión a WebP. Intenta con Chrome o Firefox actualizado.',
  );
}
export async function optimizar(f: File): Promise<string> {
  if (f.size > 12 * 1024 * 1024) throw Error('El archivo supera los 12 MB.');
  const h = new Uint8Array(await f.slice(0, 12).arrayBuffer());
  const tipo =
    h[0] === 255 && h[1] === 216 && h[2] === 255
      ? 'jpeg'
      : h[0] === 137 && h[1] === 80 && h[2] === 78 && h[3] === 71
        ? 'png'
        : String.fromCharCode(...h.slice(8)) === 'WEBP'
          ? 'webp'
          : null;
  if (!tipo || f.type !== 'image/' + tipo)
    throw Error('Selecciona una fotografía JPG, PNG o WebP válida.');
  const img = await createImageBitmap(f).catch(() => {
    throw Error('No se pudo leer la fotografía.');
  });
  try {
    if (img.width * img.height > 32e6) throw Error('La resolución supera los 32 megapíxeles.');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false })!;
    for (const [lado, q] of [
      [1440, 0.83],
      [1280, 0.76],
      [1080, 0.7],
      [900, 0.65],
      [720, 0.6],
    ]) {
      const ratio = Math.min(lado / Math.max(img.width, img.height), 1);
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', q),
      );
      if (!out || out.type !== 'image/webp') break;
      const b = await simple(out);
      if (b.length <= limite) {
        let s = '';
        for (let i = 0; i < b.length; i += 8192)
          s += String.fromCharCode(...b.subarray(i, i + 8192));
        return btoa(s);
      }
    }
    throw Error('No se pudo comprimir la foto a 180 KiB. Prueba con otra imagen.');
  } finally {
    img.close();
  }
}
