import { comprobarQA, mensajeError } from './errores';
import {
  eventoVencido,
  marcar,
  normalizarCampo,
  prepararCampos,
  validarFormulario,
} from './validar';
import { conCarga } from '../lib/carga';
import { Plus, Pencil, Trash2, ArrowLeft } from 'lucide';
import { el, boton, campo, aviso } from './dom';
import { videoId, videoUrl, fechaTexto } from './coberturas';
import type { Cliente } from './cliente';
import type { Nota, Entrada } from './tipos';
import type { Directorio } from './directorio';

export interface Cartelera {
  listar(tipo: Nota['tipo']): Promise<Entrada[]>;
  guardar(n: Nota, prev?: Entrada): Promise<void>;
  quitar(prev: Entrada): Promise<void>;
}
export function conectarCartelera(db: Cliente): Cartelera {
  const tabla = () => db.from('cartelera');
  return {
    async listar(tipo) {
      const { data, error } = await tabla()
        .select('*')
        .eq('tipo', tipo)
        .order('inicio')
        .order('espacio');
      if (error) throw error;
      return data;
    },
    async guardar(n, prev) {
      comprobarQA();
      const { tipo, ...cambios } = n;
      const op = prev
        ? tabla().update(cambios).eq('id', prev.id).eq('version', prev.version)
        : tabla().insert({ tipo, ...cambios });
      const { data, error } = await op.select('id').single();
      if (error) throw error;
      if (!data?.id || (prev && data.id !== prev.id)) throw Error();
    },
    async quitar(prev) {
      comprobarQA();
      const { data, error } = await tabla()
        .delete()
        .eq('id', prev.id)
        .eq('version', prev.version)
        .select('id')
        .single();
      if (error) throw error;
      if (!data?.id || (prev && data.id !== prev.id)) throw Error();
    },
  };
}
export function gestionar(
  zona: HTMLElement,
  db: Cartelera,
  tipo: Nota['tipo'],
  volver: (msg?: string) => void,
  mensaje: string,
  directorio: Directorio,
) {
  const esVideo = tipo === 'video',
    cantidad = esVideo ? 3 : 60;
  const bloque = el('section', 'tarjeta datos'),
    estado = aviso();
  const titulo = el('h1', '', esVideo ? 'Videos destacados' : 'Agenda');
  estado.textContent = 'Cargando…';
  bloque.append(estado);
  zona.append(titulo, bloque);
  if (esVideo)
    directorio
      .contacto()
      .then((c) => bloque.prepend(el('p', 'muted', 'Canal oficial · ' + c.youtube)))
      .catch(() => {});
  let existentes: Entrada[] = [];
  function editar(prev?: Entrada) {
    const form = el('form', 'tarjeta datos'),
      msg = aviso();
    const nombre = campo('Título', 'text', 'titulo', prev?.titulo, 120);
    const lugar = campo('Ubicación', 'text', 'lugar', prev?.lugar ?? '', 140);
    const inicio = campo(
      'Fecha y hora de Ciudad de México',
      'datetime-local',
      'inicio',
      prev?.inicio?.slice(0, 16),
    );
    inicio.input.dataset.falta = 'Indica la fecha y hora de Ciudad de México.';
    const tiempo = el('p', 'muted');
    function actualizarHora() {
      tiempo.textContent =
        inicio.input.validity.valid && inicio.input.value && eventoVencido(inicio.input.value)
          ? 'Este evento ya pasó. Puedes conservarlo como borrador. Se oculta de la agenda pública.'
          : 'El evento deja de aparecer al pasar la hora de inicio.';
    }
    inicio.input.addEventListener('input', actualizarHora);
    actualizarHora();
    inicio.input.min = '2000-01-01T00:00';
    inicio.input.max = '2100-12-31T23:59';
    const video = campo(
      'Enlace al video de YouTube',
      'url',
      'video',
      prev?.video ? videoUrl(prev.video) : '',
      2048,
    );
    const acciones = el('div', 'acciones');
    function pendiente(valor: boolean) {
      form.setAttribute('aria-busy', String(valor));
      for (const control of form.querySelectorAll<HTMLButtonElement>('button,input'))
        control.disabled = valor;
    }
    async function enviar(accion: 'borrar' | 'borrador' | 'publicar') {
      if (accion === 'borrar') {
        if (!prev || !confirm('¿Eliminar este elemento?')) return;
      } else {
        if (!validarFormulario(form)) return;
        const repetido = existentes.some(
          (r) =>
            r.id !== prev?.id &&
            (esVideo
              ? r.video === videoId(video.input.value)
              : r.inicio?.slice(0, 16) === inicio.input.value &&
                r.titulo.toLowerCase() ===
                  normalizarCampo('titulo', nombre.input.value).toLowerCase() &&
                r.lugar?.toLowerCase() ===
                  normalizarCampo('lugar', lugar.input.value).toLowerCase()),
        );
        if (repetido)
          return marcar(
            esVideo ? video.input : nombre.input,
            esVideo
              ? 'Este video ya está registrado.'
              : 'Ya existe este evento en ese lugar y horario.',
          );
        if (
          prev?.publicado &&
          accion === 'borrador' &&
          !confirm('¿Retirar este elemento de la página?')
        )
          return;
      }
      pendiente(true);
      msg.textContent = 'Guardando…';
      try {
        if (accion === 'borrar' && prev) await conCarga(db.quitar(prev));
        else
          await conCarga(
            db.guardar(
              {
                tipo,
                titulo: normalizarCampo('titulo', nombre.input.value),
                video: esVideo ? videoId(video.input.value) : null,
                lugar: esVideo ? null : normalizarCampo('lugar', lugar.input.value),
                inicio: esVideo ? null : inicio.input.value,
                publicado: accion === 'publicar',
              },
              prev,
            ),
          );
        volver(
          accion === 'borrar'
            ? 'Elemento eliminado.'
            : accion === 'borrador'
              ? 'Borrador guardado.'
              : !esVideo && eventoVencido(inicio.input.value)
                ? 'Evento guardado. Ya pasó y no aparece en la agenda pública.'
                : 'Cambios publicados.',
        );
      } catch (error) {
        pendiente(false);
        msg.textContent = mensajeError(error);
      }
    }
    form.append(nombre.c);
    if (esVideo) form.append(video.c);
    else form.append(inicio.c, lugar.c, tiempo);
    if (prev) acciones.append(boton('Eliminar', () => enviar('borrar'), Trash2, 'texto peligro'));
    acciones.append(
      boton(prev?.publicado ? 'Pasar a borrador' : 'Guardar borrador', () => enviar('borrador')),
      boton(
        prev?.publicado ? 'Actualizar publicación' : 'Publicar',
        () => enviar('publicar'),
        undefined,
        'primario',
      ),
    );
    form.append(acciones, msg);
    prepararCampos(form, () => '');
    zona.replaceChildren(
      boton('Volver', () => volver(), ArrowLeft, 'texto'),
      titulo,
      form,
    );
    nombre.input.focus();
  }
  conCarga(db.listar(tipo))
    .then((rows) => {
      existentes = rows;
      estado.textContent = mensaje;
      const barra = el('div', 'barra cab');
      barra.append(el('strong', '', rows.length + ' de ' + cantidad + ' espacios'));
      if (rows.length < cantidad)
        barra.append(
          boton(esVideo ? 'Añadir video' : 'Nuevo evento', () => editar(), Plus, 'primario'),
        );
      else barra.append(el('p', 'aviso', 'Archivo completo. Revisa los elementos anteriores.'));
      bloque.append(barra);
      for (const r of rows) {
        const fila = el('div', 'barra cab'),
          detalle = el('div', 'detalle');
        detalle.append(
          el('h3', '', r.titulo),
          el(
            'p',
            'muted',
            r.inicio
              ? fechaTexto(r.inicio.slice(0, 10)) + ' · ' + r.inicio.slice(11, 16) + ' · ' + r.lugar
              : videoUrl(r.video!),
          ),
          el('span', 'tag ' + (r.publicado ? 'ok' : ''), r.publicado ? 'Publicado' : 'Borrador'),
        );
        fila.append(
          detalle,
          boton('Editar', () => editar(r), Pencil),
        );
        bloque.append(fila);
      }
    })
    .catch(() => {
      estado.textContent = 'No se pudo cargar la lista. ';
      estado.append(boton('Reintentar', () => volver(), undefined, 'texto'));
    });
}
