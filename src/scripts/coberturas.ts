import type { Registro } from '../admin/tipos';
import { columnas, enlace, fechaTexto, imagen, videoUrl } from '../admin/coberturas';

export function iniciar(clave: string) {
  const galeria = document.querySelector<HTMLElement>('#galeria')!;
  const lista = galeria.querySelector<HTMLElement>('.coberturas')!;
  const vacia = galeria.querySelector<HTMLElement>('.vacia');
  const mas = document.createElement('button');
  mas.textContent = 'Más coberturas';
  const seleccionado = new URL(location.href).searchParams.get('cobertura');
  const estado = document.createElement('p');
  estado.setAttribute('role', 'status');
  galeria.insertBefore(estado, lista);
  let offset = 0;
  function tarjeta(r: Registro) {
    const ficha = document.createElement('article');
    const h = document.createElement('h3');
    h.textContent = r.titulo;
    const meta = document.createElement('p');
    meta.textContent = fechaTexto(r.fecha) + ' · ' + r.lugar;
    ficha.append(meta, h);
    const fotos = seleccionado ? [r.foto1, r.foto2] : [r.foto1];
    for (const src of fotos)
      if (src) {
        const img = new Image();
        img.loading = 'lazy';
        img.alt = 'Fotografía de ' + r.titulo;
        img.src = imagen(src);
        ficha.append(img);
      }
    const texto = document.createElement('p');
    texto.textContent = r.descripcion;
    const link = document.createElement('a');
    link.href = seleccionado ? videoUrl(r.video) : enlace(r.id);
    link.textContent = seleccionado ? 'Ver en YouTube' : 'Ver cobertura';
    ficha.append(texto, link);
    return ficha;
  }
  async function cargar() {
    mas.disabled = true;
    estado.textContent = 'Cargando coberturas…';
    try {
      if (seleccionado && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(seleccionado))
        throw Error();
      const q = new URLSearchParams({
        select: columnas + ',foto1' + (seleccionado ? ',foto2' : ''),
        publicado: 'eq.true',
        order: 'fecha.desc,id.asc',
        limit: '3',
        offset: String(offset),
      });
      if (seleccionado) q.set('id', 'eq.' + seleccionado);
      const res = await fetch('https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/coberturas?' + q, {
        headers: { apikey: clave },
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
      });
      if (!res.ok) throw Error();
      const rows: Registro[] = await res.json();
      if (!rows.length && seleccionado) throw Error();
      estado.textContent = '';
      if (rows.length) {
        galeria.querySelector('h2')!.textContent = 'Coberturas';
        const menu = document.querySelector('nav a[href="#galeria"]');
        if (menu) menu.textContent = 'Coberturas';
        if (vacia) vacia.hidden = true;
        lista.append(...rows.map(tarjeta));
        offset += rows.length;
      }
      if (rows.length === 3 && !seleccionado) lista.after(mas);
      else mas.remove();
    } catch {
      estado.textContent = seleccionado
        ? 'Esta cobertura no está disponible.'
        : 'No se pudieron cargar las coberturas.';
      mas.textContent = 'Reintentar';
      lista.after(mas);
    } finally {
      mas.disabled = false;
    }
  }
  mas.onclick = cargar;
  if (seleccionado) {
    lista.classList.add('individual');
    const volver = document.createElement('a');
    volver.href = location.pathname + '#galeria';
    volver.textContent = 'Todas las coberturas';
    lista.after(volver);
    void cargar();
  } else {
    const observador = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observador.disconnect();
          void cargar();
        }
      },
      { rootMargin: '150px' },
    );
    observador.observe(galeria);
  }
}
