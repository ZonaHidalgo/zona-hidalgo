import { cargarFoto } from './foto-publica';
import type { Registro } from '../admin/tipos';
import { columnas, enlace, fechaTexto, rutaFoto, videoUrl } from '../admin/coberturas';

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
  let cursor: Pick<Registro, 'fecha' | 'id'> | undefined;
  const visibles = new Set<string>();
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  function tarjeta(r: Registro) {
    const ficha = document.createElement('article');
    const h = document.createElement('h3');
    h.textContent = r.titulo;
    const meta = document.createElement('p');
    meta.textContent = fechaTexto(r.fecha) + ' · ' + r.lugar;
    ficha.append(meta, h);
    for (let n = 1; n <= Math.min(r.fotos, seleccionado ? 2 : 1); n++) {
      const img = new Image();
      img.loading = 'lazy';
      img.alt = 'Fotografía ' + n + ' de ' + r.titulo;
      img.onerror = () => img.replaceWith(document.createTextNode('Imagen no disponible.'));
      if (seleccionado) {
        img.loading = 'eager';
        img.decoding = 'async';
        img.crossOrigin = 'anonymous';
        img.src = rutaFoto(r, n);
      } else cargarFoto(img, rutaFoto(r, n));
      ficha.append(img);
    }
    const texto = document.createElement('p');
    texto.textContent = r.descripcion;
    const link = document.createElement('a');
    link.href = seleccionado ? videoUrl(r.video) : enlace(r.id);
    link.textContent = seleccionado ? 'Ver en YouTube' : 'Ver cobertura';
    ficha.append(texto, link);
    if (seleccionado) {
      const boton = document.createElement('button');
      boton.textContent = 'Compartir cobertura';
      const url = new URL(enlace(r.id), location.href).href;
      boton.onclick = async () => {
        try {
          if (navigator.share) await navigator.share({ title: r.titulo, url });
          else {
            await navigator.clipboard.writeText(url);
            boton.textContent = 'Enlace copiado';
          }
        } catch (e) {
          if (!(e instanceof DOMException && e.name === 'AbortError'))
            window.prompt('Copia el enlace de esta cobertura', url);
        }
      };
      ficha.append(boton);
    }
    return ficha;
  }
  async function cargar() {
    mas.disabled = true;
    mas.textContent = 'Más coberturas';
    estado.textContent = 'Cargando coberturas…';
    try {
      if (seleccionado && !uuid.test(seleccionado)) throw Error();
      const q = new URLSearchParams({
        select: seleccionado ? columnas : 'id,titulo,lugar,fecha,descripcion,fotos,version',
        publicado: 'eq.true',
        order: 'fecha.desc,id.asc',
        limit: seleccionado ? '1' : '4',
      });
      if (seleccionado) q.set('id', 'eq.' + seleccionado);
      else if (cursor)
        q.set(
          'or',
          '(fecha.lt.' +
            cursor.fecha +
            ',and(fecha.eq.' +
            cursor.fecha +
            ',id.gt.' +
            cursor.id +
            '))',
        );
      const res = await fetch('https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/coberturas?' + q, {
        headers: { apikey: clave },
        signal: AbortSignal.timeout(4500),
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
        const pagina = rows.slice(0, 3);
        if (pagina.some((r) => !uuid.test(r.id) || !/^\d{4}-\d{2}-\d{2}$/.test(r.fecha)))
          throw Error();
        const nuevas = pagina.filter((r) => !visibles.has(r.id));
        lista.append(...nuevas.map(tarjeta));
        for (const r of nuevas) visibles.add(r.id);
        cursor = pagina.at(-1);
      }
      if (rows.length > 3 && !seleccionado) lista.after(mas);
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
