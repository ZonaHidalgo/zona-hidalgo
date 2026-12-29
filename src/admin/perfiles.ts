import { validarFormulario } from './validar';
import { conCarga } from '../lib/carga';
import { Plus, Pencil, ArrowLeft, Trash2, ImagePlus } from 'lucide';
import { campo, el, boton, aviso } from './dom';
import { ErrorEditorial, imagen } from './coberturas';
import { optimizar } from './fotos';
import type { Directorio } from './directorio';
import type { Actual, Clase, Contacto, Fila, Perfil } from './tipos';
import { reglas, normalizar, sitio, cruza } from '../lib/directorio';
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
  form.oninput = () => (form.dataset.cambios = 'si');
  form.onsubmit = (e) => e.preventDefault();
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
    return { k, input, tel, opcional };
  });
  const enviar = el('button', 'primario', 'Guardar contacto');
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!validarFormulario(form)) return;
    if (enviar.disabled) return;
    const cambios = {} as Contacto;
    for (const { k, input, tel, opcional } of campos) {
      const v = tel
        ? input.value
            .trim()
            .replace(/^\+/, '')
            .replace(/[ ()-]/g, '')
        : input.value.trim();
      if (!(opcional && !v) && !reglas[k].test(v)) {
        estado.textContent =
          labels[k] +
          ' · ' +
          (tel
            ? 'Incluye el código de país y de 8 a 15 dígitos.'
            : k === 'correo'
              ? 'Revisa la dirección de correo.'
              : 'Usa la dirección HTTPS del perfil oficial sin parámetros de seguimiento.');
        input.focus();
        return;
      }
      Object.assign(cambios, { [k]: v || null });
    }
    if (!confirm('¿Actualizar los datos públicos de contacto y redes?')) return;
    busy(true);
    estado.textContent = 'Guardando…';
    try {
      await conCarga(db.cambiar(cambios, actual.version));
      volver('Contacto actualizado.');
    } catch {
      busy(false);
      estado.textContent =
        'Revisa la conexión. Si alguien editó los datos, vuelve a abrir Contacto y redes.';
    }
  };
  form.append(enviar, estado);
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
          form.dataset.cambios = 'si';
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
        archivo.textContent = 'Optimizando…';
        try {
          foto = await conCarga(optimizar(f));
          form.dataset.cambios = 'si';
          pintar();
        } catch (e) {
          archivo.textContent = e instanceof Error ? e.message : 'No se pudo leer la foto.';
        } finally {
          busy(false);
        }
      };
      async function enviar(accion: 'borrar' | 'publicar' | 'guardar') {
        const publicado = accion === 'publicar';
        const f: Perfil = {
          clase: clase as Clase,
          nombre: nombre.input.value.trim(),
          descripcion: area.value.trim(),
          dias: checks.filter((c) => c.checked).map((c) => Number(c.value)),
          inicio: inicio.input.value || null,
          fin: fin.input.value || null,
          enlace: link.input.value.trim() || null,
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
          if (!f.nombre || !f.descripcion || /[<>]/.test(f.nombre + f.descripcion)) {
            av.textContent = 'Escribe el nombre y el texto sin etiquetas HTML.';
            return;
          }
          if (otros.some((p) => normalizar(p.nombre) === normalizar(f.nombre))) {
            av.textContent = 'Ya existe una ficha con este nombre.';
            return;
          }
          if (f.enlace && !sitio.test(f.enlace)) {
            av.textContent = 'Escribe un enlace HTTPS con un dominio válido en minúsculas.';
            return;
          }
          if (clase === 'programa') {
            if (!f.dias.length) {
              av.textContent = 'Selecciona al menos un día.';
              return;
            }
            if (f.inicio === f.fin) {
              av.textContent = 'Elige horas distintas para el inicio y el fin.';
              return;
            }
            const conflicto = otros.find((p) => p.publicado && cruza(p, f));
            if (publicado && conflicto) {
              av.textContent =
                'Este horario coincide con «' +
                conflicto.nombre +
                '». Cambia el horario o guarda un borrador.';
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
          av.textContent =
            e instanceof ErrorEditorial
              ? e.message
              : 'No pudimos confirmar el cambio. Comprueba la conexión y vuelve a abrir la lista.';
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
    }
  } catch {
    estado.textContent = 'No se pudo abrir la sección. ';
    estado.append(boton('Reintentar', () => volver(), undefined, 'texto'));
  }
}
