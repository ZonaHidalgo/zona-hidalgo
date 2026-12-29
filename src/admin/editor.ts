import { conCarga } from '../lib/carga';
import { ArrowLeft, Check, Eye, ImagePlus, Link, Save, Trash2, X } from 'lucide';
import { aviso, boton, campo, el } from './dom';
import { ErrorEditorial, fechaTexto, imagen, videoId, videoUrl, type Archivo } from './coberturas';
import { optimizar } from './fotos';
import type { Ficha, Registro } from './tipos';

export function modal(titulo: string, ...items: HTMLElement[]) {
  const d = el('dialog', 'modal');
  const cerrar = boton('Cerrar', () => d.close(), X);
  d.setAttribute('aria-label', titulo);
  d.append(el('h2', '', titulo), ...items, cerrar);
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
export function vista(r: Ficha, demo: boolean) {
  const meta = el('p', 'muted', fechaTexto(r.fecha) + ' · ' + r.lugar);
  const contenido = el('article', 'articulo');
  for (const f of [r.foto1, r.foto2])
    if (f) {
      const i = el('img');
      i.src = imagen(f);
      i.alt = 'Fotografía de ' + r.titulo;
      contenido.append(i);
    }
  contenido.append(el('p', 'descripcion', r.descripcion));
  if (demo) contenido.append(el('p', 'muted', 'Enlace de prueba · ' + videoUrl(r.video)));
  else {
    const a = el('a', 'primario', 'Ver en YouTube');
    a.href = videoUrl(r.video);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    contenido.append(a);
  }
  modal(r.titulo, meta, contenido);
}
export function editor(
  zona: HTMLElement,
  db: Archivo,
  demo: boolean,
  volver: (mensaje?: string) => void,
  registro?: Registro,
) {
  const form = el('form', 'editor');
  const titulo = campo('Título', 'text', 'titulo', registro?.titulo, 120);
  const lugar = campo('Ubicación', 'text', 'lugar', registro?.lugar, 140);
  const fecha = campo('Fecha', 'date', 'fecha', registro?.fecha);
  fecha.input.min = '1900-01-01';
  fecha.input.max = '2100-12-31';
  const video = campo(
    'Enlace al video de YouTube',
    'url',
    'video',
    registro ? videoUrl(registro.video) : '',
    2048,
  );
  video.input.placeholder = 'https://www.youtube.com/watch?v=…';
  const detalle = el('label', 'campo', 'Descripción'),
    area = el('textarea');
  area.name = 'descripcion';
  area.maxLength = 3000;
  area.rows = 5;
  area.required = true;
  area.value = registro?.descripcion ?? '';
  detalle.append(area);
  const fila = el('div', 'fila');
  fila.append(fecha.c, lugar.c);
  const datos = el('section', 'tarjeta datos');
  datos.append(el('h2', '', 'Información del evento'), titulo.c, fila, detalle, video.c);
  const galeria = el('section', 'tarjeta archivos');
  const fotos: string[] = [registro?.foto1, registro?.foto2].filter((f): f is string => !!f);
  const avisos = aviso(),
    error = aviso(),
    slots = el('div', 'slots');
  const archivo = el('input');
  archivo.type = 'file';
  archivo.multiple = true;
  archivo.accept = 'image/jpeg,image/png,image/webp';
  archivo.hidden = true;
  const agregar = boton('Añadir fotos', () => archivo.click(), ImagePlus, 'subir');
  galeria.append(
    el('h2', '', 'Fotografías'),
    el(
      'p',
      'muted',
      'Hasta dos fotos JPG, PNG o WebP de 12 MB cada una. Se optimizan antes de guardar.',
    ),
    slots,
    archivo,
    agregar,
    avisos,
  );
  function verFotos() {
    slots.replaceChildren();
    fotos.forEach((f, i) => {
      const foto = el('img');
      foto.src = imagen(f);
      foto.alt = 'Foto ' + (i + 1);
      const pieza = el('div', 'pieza');
      pieza.append(
        foto,
        el('span', 'muted', 'WebP · ' + Math.ceil(atob(f).length / 1024) + ' KiB'),
        boton(
          'Quitar ' + (i + 1),
          () => {
            fotos.splice(i, 1);
            form.dataset.cambios = 'si';
            verFotos();
            avisos.textContent = '';
          },
          X,
          'texto',
        ),
      );
      slots.append(pieza);
    });
    agregar.hidden = fotos.length >= 2;
  }
  verFotos();
  const acciones = el('div', 'acciones');
  const previo = boton('Vista previa', () => procesar('vista'), Eye);
  const guardar = boton(
    registro?.publicado ? 'Pasar a borrador' : 'Guardar borrador',
    () => procesar('borrador'),
    Save,
  );
  const publicar = boton(
    registro?.publicado ? 'Actualizar publicación' : 'Publicar',
    () => procesar('publicar'),
    Check,
    'primario',
  );
  acciones.append(previo, guardar, publicar);
  const atras = boton('Coberturas', () => volver(), ArrowLeft, 'texto');
  if (registro) {
    const quitar = boton(
      'Eliminar',
      async () => {
        if (!confirm('¿Eliminar esta cobertura y sus fotos? Esta acción no se puede deshacer.'))
          return;
        bloquear(true);
        try {
          await conCarga(db.eliminar(registro));
          volver('Cobertura eliminada.');
        } catch (e) {
          fallo(e);
        }
      },
      Trash2,
      'texto peligro',
    );
    acciones.prepend(quitar);
  }
  function bloquear(si: boolean) {
    for (const control of form.querySelectorAll<HTMLInputElement>('button,input,textarea'))
      control.disabled = si;
    atras.disabled = si;
    form.setAttribute('aria-busy', String(si));
  }
  function fallo(e: unknown) {
    bloquear(false);
    error.textContent =
      e instanceof ErrorEditorial
        ? e.message
        : 'No se completó la operación. Revisa la conexión, el espacio y si alguien editó esta ficha. Recarga antes de volver a intentarlo.';
  }
  archivo.onchange = async () => {
    const files = Array.from(archivo.files ?? []);
    archivo.value = '';
    if (files.length + fotos.length > 2) {
      avisos.textContent = 'Solo se admiten dos fotografías.';
      return;
    }
    bloquear(true);
    avisos.textContent = 'Optimizando…';
    try {
      const nuevas: string[] = [];
      for (const f of files) {
        avisos.textContent =
          'Optimizando foto ' + (nuevas.length + 1) + ' de ' + files.length + '…';
        nuevas.push(await conCarga(optimizar(f)));
      }
      fotos.push(...nuevas);
      verFotos();
      avisos.textContent = 'Fotos listas para guardar.';
    } catch (e) {
      avisos.textContent = e instanceof Error ? e.message : 'No se pudo procesar el archivo.';
    } finally {
      bloquear(false);
    }
  };
  async function procesar(modo: 'vista' | 'borrador' | 'publicar') {
    const id = videoId(video.input.value);
    video.input.setCustomValidity(id ? '' : 'Escribe el enlace HTTPS de un video de YouTube.');
    for (const c of [titulo.input, lugar.input, area])
      c.setCustomValidity(
        /[<>]/.test(c.value)
          ? 'Escribe texto sin etiquetas HTML.'
          : c.value.trim()
            ? ''
            : 'Completa este campo.',
      );
    if (!form.reportValidity() || !id) return;
    const ficha: Ficha = {
      titulo: titulo.input.value.trim(),
      lugar: lugar.input.value.trim(),
      fecha: fecha.input.value,
      descripcion: area.value.trim(),
      video: id,
      foto1: fotos[0] ?? null,
      foto2: fotos[1] ?? null,
      publicado: modo === 'publicar',
    };
    if (modo === 'vista') {
      vista(ficha, demo);
      return;
    }
    if (registro?.publicado && !ficha.publicado && !confirm('¿Ocultar esta cobertura del sitio?'))
      return;
    bloquear(true);
    error.textContent = 'Guardando…';
    try {
      await conCarga(db.guardar(ficha, registro, (pct) => {
        error.textContent =
          pct < 100 ? 'Enviando cobertura · ' + pct + ' %' : 'Verificando fotos y guardando…';
      }));
      volver(ficha.publicado ? 'Cobertura publicada.' : 'Borrador guardado.');
    } catch (e) {
      fallo(e);
    }
  }
  form.oninput = () => {
    form.dataset.cambios = 'si';
  };
  form.onsubmit = (e) => e.preventDefault();
  form.append(datos, galeria, acciones, error);
  zona.replaceChildren(
    atras,
    el('h1', '', registro ? 'Editar cobertura' : 'Nueva cobertura'),
    form,
  );
}
export function compartir(url: string, demo: boolean) {
  const enlace = campo('Enlace individual', 'text', 'enlace', url, 4096);
  enlace.input.readOnly = true;
  const estado = aviso();
  modal(
    'Compartir cobertura',
    el(
      'p',
      'muted',
      demo
        ? 'Este enlace funciona solo con esta copia local en este navegador.'
        : 'Cualquier persona podrá ver esta publicación.',
    ),
    enlace.c,
    boton(
      'Copiar enlace',
      async () => {
        enlace.input.select();
        try {
          await navigator.clipboard.writeText(url);
          estado.textContent = 'Enlace copiado.';
        } catch {
          estado.textContent = 'Copia el texto seleccionado.';
        }
      },
      Link,
      'primario',
    ),
    estado,
  );
}
