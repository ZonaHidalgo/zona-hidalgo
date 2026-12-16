import type { Entrada } from '../admin/tipos';
import { videoUrl, fechaTexto } from '../admin/coberturas';
export async function cargarCartelera(clave: string) {
  const query =
    'select=tipo,titulo,inicio,lugar,video&publicado=eq.true&order=inicio.asc,espacio.asc&limit=63';
  try {
    const r = await fetch('https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/cartelera?' + query, {
      headers: { apikey: clave },
      signal: AbortSignal.timeout(9000),
      cache: 'no-store',
    });
    if (!r.ok) return;
    const datos: Entrada[] = await r.json();
    for (const n of datos) {
      const seccion = document.getElementById(n.tipo === 'agenda' ? 'agenda' : 'destacados')!;
      const fila = document.createElement('article');
      const texto = document.createElement('h3');
      texto.textContent = n.titulo;
      fila.append(texto);
      if (n.video) {
        const a = document.createElement('a');
        a.href = videoUrl(n.video);
        a.textContent = 'Ver en YouTube';
        a.className = 'underline';
        fila.append(a);
      } else if (n.inicio) {
        const p = document.createElement('p');
        p.textContent =
          fechaTexto(n.inicio.slice(0, 10)) +
          ' · ' +
          n.inicio.slice(11, 16) +
          ' h (CDMX) · ' +
          n.lugar;
        fila.append(p);
      }
      seccion.querySelector('.coberturas')!.append(fila);
      seccion.hidden = false;
    }
  } catch {
    /* La programación estática y el canal siguen disponibles. */
  }
}
