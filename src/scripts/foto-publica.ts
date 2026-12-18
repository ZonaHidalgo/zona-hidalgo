import { clave, anon, puente } from '../lib/llaves-publicas';
// El sitio público nunca consulta la sesión del panel. La función valida publicación y versión.
const medios = 'https://xqakbslqwrujbiezzvqm.supabase.co/functions/v1/medios';
const pendientes = new WeakMap<HTMLImageElement, string>();
let observador: IntersectionObserver | undefined;

async function recuperar(img: HTMLImageElement, src: string) {
  try {
    if (location.protocol === 'file:' || !clave || !src.startsWith(medios + '?')) throw Error();
    const headers = new Headers({ apikey: clave });
    if (anon) headers.set('Authorization', 'Bearer ' + anon);
    const r = await fetch(puente ? src.slice(new URL(medios).origin.length) : src, {
      headers,
      credentials: puente ? 'same-origin' : 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-cache',
      signal: AbortSignal.timeout(12000),
    });
    if (
      r.status !== 200 ||
      r.headers.get('content-type')?.split(';')[0] !== 'image/webp' ||
      Number(r.headers.get('content-length')) > 184320
    ) {
      await r.body?.cancel();
      throw Error();
    }
    const foto = await r.blob();
    if (!foto.size || foto.size > 184320) throw Error();
    if (!img.isConnected || pendientes.get(img) !== src) return;
    const temporal = URL.createObjectURL(foto);
    try {
      img.loading = 'eager';
      img.src = temporal;
      await img.decode();
    } finally {
      URL.revokeObjectURL(temporal);
    }
  } catch {
    if (img.isConnected && pendientes.get(img) === src) {
      img.replaceWith(document.createTextNode('Imagen no disponible.'));
    }
  } finally {
    if (pendientes.get(img) === src) pendientes.delete(img);
  }
}

export function cargarFoto(img: HTMLImageElement, src: string, inmediata = false) {
  img.decoding = 'async';
  pendientes.set(img, src);
  if (inmediata || !('IntersectionObserver' in window)) {
    void recuperar(img, src);
    return;
  }
  observador ??= new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const n = e.target as HTMLImageElement;
        observador!.unobserve(n);
        const url = pendientes.get(n);
        if (url && n.isConnected) void recuperar(n, url);
      }
    },
    { rootMargin: '160px 0px' },
  );
  observador.observe(img);
}
