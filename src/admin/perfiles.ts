import { mensajeError } from './errores';
import { marcar, normalizarCampo, prepararCampos, validarFormulario } from './validar';
import { conCarga } from '../lib/carga';
import { Plus, Pencil, ArrowLeft, Trash2, ImagePlus } from 'lucide';
import { campo, el, boton, aviso } from './dom';
import { imagen } from './coberturas';
import { optimizar } from './fotos';
import type { Directorio } from './directorio';
import type { Actual, Clase, Contacto, Fila, Perfil } from './tipos';
import { normalizar, cruza } from '../lib/directorio';
import { dias } from '../lib/horario';

const nombres = {
  programa: ['Programas', 'Nuevo programa', 'Descripción'],
  persona: ['Equipo', 'Añadir integrante', 'Biografía'],
  patrocinador: ['Patrocinadores', 'Añadir patrocinador', 'Descripción'],
};
type Volver = (msg?: string) => void;
export function horario(p: Perfil) {
  return p.dias.map((d) => dias[d].slice(0, 3)).join(' / ') + ' · ' + p.inicio + ' – ' + p.fin;
}
function preparar(form: HTMLFormElement) {
  return (busy: boolean) => {
    form.setAttribute('aria-busy', String(busy));
    for (const c of form.querySelectorAll<HTMLInputElement>('button,input,textarea'))
      c.disabled = busy;
  };
}
function cambiarContacto(
  zona: HTMLElement,
  db: Directorio,
  actual: Actual,
  msg: string,
  volver: Volver,
) {
  const form = el('form', 'tarjeta datos'),
    estado = aviso(),
    busy = preparar(form);
  const labels: Record<keyof Contacto, string> = {
    telefono: 'Teléfono',
    whatsapp: 'WhatsApp',
    correo: 'Correo público',
    youtube: 'Canal de YouTube',
    instagram: 'Instagram',
    facebook: 'Facebook',
    tiktok: 'TikTok',
    twitch: 'Twitch',
  };
  const campos = (Object.keys(labels) as (keyof Contacto)[]).map((k) => {
    const tel = k === 'telefono' || k === 'whatsapp',
      opcional = !tel && k !== 'correo' && k !== 'youtube';
    const { c, input } = campo(
      labels[k] + (opcional ? ' (opcional)' : ''),
      tel ? 'tel' : k === 'correo' ? 'email' : 'url',
      k,
      actual[k] ?? '',
      tel ? 24 : k === 'correo' ? 254 : 256,
    );
    input.required = !opcional;
    if (tel) input.placeholder = '+52 000 000 0000';
    form.append(c);
    return { k, input };
  });
  const enviar = el('button', 'primario', 'Guardar contacto');
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!validarFormulario(form)) return;
    if (enviar.disabled) return;
    const cambios = {} as Contacto;
    for (const { k, input } of campos) {
      Object.assign(cambios, { [k]: normalizarCampo(k, input.value) || null });
    }
    if (!confirm('¿Actualizar los datos públicos de contacto y redes?')) return;
    busy(true);
    estado.textContent = 'Guardando…';
    try {
      await conCarga(db.cambiar(cambios, actual.version));
      volver('Contacto actualizado.');
    } catch (error) {
      busy(false);
      estado.textContent = mensajeError(error);
    }
  };
  form.append(enviar, estado);
  prepararCampos(form, () => '');
  zona.replaceChildren(
    el('h1', '', 'Contacto y redes'),
    el(
      'p',
      'muted',
      'Incluye el código de país en los números. Deja vacías las redes opcionales que quieras ocultar. El correo público es independiente de tu cuenta.',
    ),
    form,
  );
  if (msg) {
    const m = aviso();
    m.textContent = msg;
    form.prepend(m);
  }
}

export async function gestionarPerfiles(
  zona: HTMLElement,
  db: Directorio,
  clase: Clase | 'contacto',
  volver: Volver,
  msg: string,
) {
  const cont = el('section', 'tarjeta datos'),
    estado = aviso();
  estado.textContent = 'Consultando datos…';
  cont.append(estado);
  zona.append(cont);
  try {
    if (clase === 'contacto') {
      const c = await conCarga(db.contacto());
      if (cont.isConnected) cambiarContacto(zona, db, c, msg, volver);
      return;
    }
    const [titulo, alta, label] = nombres[clase];
    const filas = await conCarga(db.listar(clase));
    if (!cont.isConnected) return;
    zona.prepend(el('h1', '', titulo));
    estado.textContent = msg;
    const barra = el('div', 'barra cab');
    barra.append(el('strong', '', filas.length + ' de 30 espacios'));
    if (filas.length < 30) barra.append(boton(alta, () => editar(), Plus, 'primario'));
    cont.append(barra);
    for (const r of filas) {
      const fila = el('div', 'barra cab'),
        detalle = el('div', 'detalle');
      detalle.append(
        el('h3', '', r.nombre),
        el('p', 'muted', r.inicio ? horario(r) : r.descripcion),
        el('span', 'tag ' + (r.publicado ? 'ok' : ''), r.publicado ? 'Publicado' : 'Borrador'),
      );
      fila.append(
        detalle,
        boton('Editar', () => editar(r), Pencil),
      );
      cont.append(fila);
    }
    async function editar(r?: Fila) {
      const form = el('form', 'tarjeta datos'),
        av = aviso(),
        busy = preparar(form);
      const nombre = campo('Nombre', 'text', 'nombre', r?.nombre, 100);
      const area = el('textarea'),
        desc = el('label', 'campo', label);
      Object.assign(area, {
        name: 'descripcion',
        required: true,
        maxLength: 800,
        rows: 4,
        value: r?.descripcion ?? '',
      });
      nombre.input.dataset.falta =
        'Introduce un nombre para el ' +
        { persona: 'integrante', programa: 'programa', patrocinador: 'patrocinador' }[
          clase as Clase
        ] +
        '.';
      if (clase === 'persona') area.dataset.falta = 'Introduce la biografía del integrante.';
      desc.append(area);
      form.append(nombre.c, desc);
      const inicio = campo('Inicio', 'time', 'inicio', r?.inicio ?? ''),
        fin = campo('Fin', 'time', 'fin', r?.fin ?? '');
      const diasActivos = el('fieldset', 'semana');
      diasActivos.append(el('legend', '', 'Días de emisión'));
      const checks = [1, 2, 3, 4, 5, 6, 0].map((d) => {
        const l = el('label'),
          input = el('input');
        Object.assign(input, {
          type: 'checkbox',
          value: String(d),
          name: 'dias',
          checked: r?.dias.includes(d) ?? false,
        });
        l.append(input, dias[d]);
        diasActivos.append(l);
        return input;
      });
      if (clase === 'programa') {
        const horas = el('div', 'fila');
        horas.append(inicio.c, fin.c);
        form.append(
          diasActivos,
          horas,
          el(
            'p',
            'muted',
            'Hora de Ciudad de México. Una hora de fin anterior al inicio corresponde al día siguiente.',
          ),
        );
      }
      const link = campo('Sitio web HTTPS (opcional)', 'url', 'enlace', r?.enlace ?? '', 512);
      link.input.required = false;
      if (clase === 'patrocinador') form.append(link.c);
      let foto: string | null = null;
      const entrada = el('input'),
        imagenActual = el('img', 'miniatura'),
        archivo = aviso();
      imagenActual.alt = 'Vista previa de la imagen';
      Object.assign(entrada, {
        hidden: true,
        type: 'file',
        accept: 'image/jpeg,image/png,image/webp',
      });
      const borrar = boton(
        'Quitar imagen',
        () => {
          foto = null;
          form.dispatchEvent(new Event('fotos'));
          pintar();
        },
        undefined,
        'texto',
      );
      function pintar() {
        borrar.hidden = imagenActual.hidden = !foto;
        if (foto) imagenActual.src = imagen(foto);
        archivo.textContent = foto
          ? 'Imagen lista para guardar.'
          : r?.origen
            ? 'Se usará la imagen original del sitio.'
            : 'Sin imagen seleccionada.';
      }
      const subir = boton('Elegir imagen', () => entrada.click(), ImagePlus, 'subir');
      form.append(
        el('p', 'muted', 'Imagen opcional · JPG, PNG o WebP de hasta 12 MB y 32 megapíxeles.'),
        imagenActual,
        entrada,
        subir,
        borrar,
        archivo,
      );
      entrada.onchange = async () => {
        const f = entrada.files?.[0];
        entrada.value = '';
        if (!f) return;
        busy(true);
        subir.removeAttribute('aria-invalid');
        archivo.textContent = 'Optimizando…';
        try {
          foto = await conCarga(optimizar(f));
          form.dispatchEvent(new Event('fotos'));
          pintar();
        } catch (e) {
          subir.setAttribute('aria-invalid', 'true');
          archivo.textContent = e instanceof Error ? e.message : 'No se pudo leer la foto.';
        } finally {
          busy(false);
        }
      };
      async function enviar(accion: 'borrar' | 'publicar' | 'guardar') {
        const publicado = accion === 'publicar';
        const f: Perfil = {
          clase: clase as Clase,
          nombre: normalizarCampo('nombre', nombre.input.value),
          descripcion: area.value.trim(),
          dias: checks.filter((c) => c.checked).map((c) => Number(c.value)),
          inicio: inicio.input.value || null,
          fin: fin.input.value || null,
          enlace: normalizarCampo('enlace', link.input.value) || null,
          foto1: foto,
          publicado,
        };
        const otros = filas.filter((p) => p.id !== r?.id);
        if (accion === 'borrar') {
          if (
            !r ||
            !confirm('¿Eliminar «' + r.nombre + '» y su imagen? Esta acción no se puede deshacer.')
          )
            return;
        } else {
          if (!validarFormulario(form)) return;
          if (otros.some((p) => normalizar(p.nombre) === normalizar(f.nombre)))
            return marcar(nombre.input, 'Ya existe una ficha con este nombre.');
          if (clase === 'programa') {
            const conflicto = otros.find((p) => p.publicado && cruza(p, f));
            if (publicado && conflicto) {
              marcar(
                inicio.input,
                'Este horario coincide con «' +
                  conflicto.nombre +
                  '». Cambia el horario o guarda un borrador.',
              );
              return;
            }
          }
          if (r?.publicado && !publicado && !confirm('¿Retirar esta ficha de la página pública?'))
            return;
        }
        busy(true);
        av.textContent = 'Guardando…';
        try {
          if (accion === 'borrar' && r) await conCarga(db.quitar(r));
          else await conCarga(db.guardar(f, r));
          volver(
            accion === 'borrar'
              ? 'Ficha eliminada.'
              : publicado
                ? 'Cambios publicados.'
                : 'Borrador guardado.',
          );
        } catch (e) {
          busy(false);
          av.textContent = mensajeError(e);
        }
      }
      const acciones = el('div', 'acciones');
      if (r) acciones.append(boton('Eliminar', () => enviar('borrar'), Trash2, 'texto peligro'));
      acciones.append(
        boton(r?.publicado ? 'Pasar a borrador' : 'Guardar borrador', () => enviar('guardar')),
        boton(
          r?.publicado ? 'Actualizar publicación' : 'Publicar',
          () => enviar('publicar'),
          undefined,
          'primario',
        ),
      );
      form.append(acciones, av);
      zona.replaceChildren(
        boton('Volver', () => volver(), ArrowLeft, 'texto'),
        el('h1', '', r ? 'Editar · ' + titulo : alta),
        form,
      );
      window.scrollTo(0, 0);
      if (r?.foto1) {
        busy(true);
        archivo.textContent = 'Abriendo imagen…';
        try {
          foto = await conCarga(db.foto(r));
          busy(false);
        } catch {
          busy(false);
          subir.disabled = true;
          acciones
            .querySelectorAll('button:not(.peligro)')
            .forEach((b) => b.setAttribute('disabled', ''));
          archivo.textContent =
            'No se pudo recuperar la imagen. Vuelve a abrir la ficha antes de editar.';
          return;
        }
      }
      pintar();
      const original = foto;
      prepararCampos(form, () => (foto === original ? '' : 'modificada'));
    }
  } catch {
    estado.textContent = 'No se pudo abrir la sección. ';
    estado.append(boton('Reintentar', () => volver(), undefined, 'texto'));
  }
}
