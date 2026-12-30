// Consulta la cabecera antes de reservar memoria para los píxeles originales.
// El navegador debe además decodificar el archivo y verificar el tamaño real.
export async function comprobarOriginal(f: File) {
  if (f.size > 12 * 1024 * 1024) throw Error('El archivo supera los 12 MB.');
  const datos = new DataView(await f.slice(0, 512 * 1024).arrayBuffer());
  const fallo =
    'Selecciona una fotografía JPG, PNG o WebP válida. Para videos, utiliza un enlace de YouTube.';
  if (datos.byteLength < 24) throw Error(fallo);
  const u = (i: number) => datos.getUint8(i);
  const u24 = (i: number) => datos.getUint16(i, true) + 65536 * u(i + 2);
  function medir(ancho: number, alto: number) {
    if (!ancho || !alto) throw Error(fallo);
    if (ancho * alto > 32e6) throw Error('La resolución supera los 32 megapíxeles.');
  }
  if (
    f.type === 'image/png' &&
    datos.getUint32(0) === 0x89504e47 &&
    datos.getUint32(4) === 0x0d0a1a0a &&
    datos.getUint32(12) === 0x49484452
  )
    return medir(datos.getUint32(16), datos.getUint32(20));
  if (
    f.type === 'image/webp' &&
    datos.getUint32(0) === 0x52494646 &&
    datos.getUint32(8) === 0x57454250 &&
    datos.byteLength >= 30
  ) {
    switch (datos.getUint32(12)) {
      case 0x56503820:
        return medir(datos.getUint16(26, true) & 16383, datos.getUint16(28, true) & 16383);
      case 0x5650384c: {
        const bits = datos.getUint32(21, true);
        return medir((bits & 16383) + 1, ((bits >>> 14) & 16383) + 1);
      }
      case 0x56503858:
        if (u(20) & 2) throw Error('Elige una imagen fija, sin animación.');
        return medir(1 + u24(24), 1 + u24(27));
    }
  }
  if (f.type === 'image/jpeg' && datos.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 9 < datos.byteLength && u(i) === 255) {
      if (u(i + 1) === 255) {
        i++;
        continue;
      }
      const marcador = u(i + 1),
        largo = datos.getUint16(i + 2);
      if (largo < 2 || marcador === 218 || marcador === 217) break;
      if (marcador >= 192 && marcador <= 207 && ![196, 200, 204].includes(marcador))
        return medir(datos.getUint16(i + 7), datos.getUint16(i + 5));
      i += 2 + largo;
    }
  }
  throw Error(fallo);
}
