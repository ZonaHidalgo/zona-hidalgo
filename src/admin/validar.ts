import { canales, reglas, sitio } from '../lib/directorio';
import { horaLocal, zonaHoraria } from '../lib/horario';
import type { Contacto } from './tipos';
import { videoId } from './coberturas';

export function errorCampo(nombre: string, valor: string, max: number, tipo: string) {
  if (nombre === 'password' || tipo === 'password') return '';
  const v = valor.trim();
  if (!v) return 'Completa este campo.';
  if (max > 0 && Array.from(valor).length > max) return 'Usa como máximo ' + max + ' caracteres.';
  if (
    /[<>]|[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(valor) ||
    (tipo !== 'textarea' && /[\r\n\t]/.test(valor))
  )
    return 'Escribe texto sin etiquetas ni caracteres de control.';
  if (nombre === 'codigo' && !/^[0-9]{6}$/.test(valor))
    return 'Escribe los seis dígitos del autenticador.';
  if (tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(v))
    return 'Escribe un correo completo, incluido el dominio.';
  if (nombre === 'video' && !videoId(valor)) return 'Usa un enlace HTTPS a un video de YouTube.';
  if (tipo === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(valor))
    return 'Usa horas y minutos, sin segundos.';
  if (tipo === 'date' && v.length !== 10) return 'Usa una fecha válida.';
  if (tipo === 'datetime-local' || tipo === 'date') {
    const fecha = v.slice(0, 10);
    const instante = Date.parse(fecha + 'T00:00:00Z');
    if (
      !Number.isFinite(instante) ||
      new Date(instante).toISOString().slice(0, 10) !== fecha ||
      fecha < (tipo === 'date' ? '1900-01-01' : '2000-01-01') ||
      fecha > '2100-12-31'
    )
      return tipo === 'date'
        ? 'Usa una fecha válida entre 1900 y 2100.'
        : 'Usa una fecha válida entre 2000 y 2100.';
    if (tipo === 'datetime-local' && !/^T([01]\d|2[0-3]):[0-5]\d$/.test(v.slice(10)))
      return 'Indica la hora de Ciudad de México, sin segundos.';
  }
  return '';
}

type Control = HTMLInputElement | HTMLTextAreaElement;
const campos = (form: HTMLFormElement) =>
  Array.from(form.querySelectorAll<Control>('input:not([type=file],[type=hidden]),textarea'));
const avisos = new WeakMap<Control, HTMLElement>();
const obligatorios: Record<string, string> = {
  titulo: 'Introduce un título.',
  lugar: 'Indica la ubicación.',
  fecha: 'Selecciona la fecha.',
  video: 'Introduce un enlace válido de YouTube.',
  nombre: 'Introduce un nombre.',
  descripcion: 'Completa la descripción.',
  email: 'Introduce tu correo electrónico.',
  password: 'Introduce tu contraseña.',
  codigo: 'Introduce el código del autenticador.',
  inicio: 'Indica la hora de inicio.',
  fin: 'Indica la hora de fin.',
  telefono: 'Introduce el teléfono.',
  whatsapp: 'Introduce el número de WhatsApp.',
  youtube: 'Introduce la dirección del canal.',
  correo: 'Introduce el correo público.',
};
export function normalizarCampo(nombre: string, raw: string) {
  if (nombre === 'password') return raw;
  const valor = raw.trim();
  if (['titulo', 'nombre', 'lugar'].includes(nombre)) return valor.replace(/ +/g, ' ');
  if (['telefono', 'whatsapp'].includes(nombre))
    return valor.replace(/^\+/, '').replace(/[ ()-]/g, '');
  if (nombre === 'enlace' || canales.some((c) => c === nombre)) {
    if (!/^https:\/\//i.test(valor) || /[\s\\<>]/.test(valor)) return valor;
    try {
      const u = new URL(valor);
      if (u.username || u.password || u.port) return valor;
      if (nombre !== 'enlace') {
        u.hash = '';
        for (const k of [...u.searchParams.keys()])
          if (/^(utm_.*|si|igsh|fbclid|feature)$/i.test(k)) u.searchParams.delete(k);
      }
      return u.href;
    } catch {
      return valor;
    }
  }
  return valor;
}

export function eventoVencido(inicio: string, ahora = new Date()) {
  const { fecha, minutos } = horaLocal(ahora);
  const year = new Intl.DateTimeFormat('en-US', { timeZone: zonaHoraria, year: 'numeric' }).format(
    ahora,
  );
  const dia = year + '-' + fecha;
  return (
    inicio.slice(0, 10) < dia ||
    (inicio.startsWith(dia) &&
      Number(inicio.slice(11, 13)) * 60 + Number(inicio.slice(14, 16)) < minutos)
  );
}

function revisar(c: Control) {
  if (c.disabled) return '';
  if (c.type === 'checkbox')
    return c.form?.querySelector('[name=dias]:checked')
      ? ''
      : 'Selecciona al menos un día de emisión.';
  const v = normalizarCampo(c.name, c.value);
  if (c.validity.badInput) return 'Completa la fecha o la hora en el formato indicado.';
  if (!v)
    return c.required ? c.dataset.falta || obligatorios[c.name] || 'Completa este campo.' : '';
  if (c.name === 'password')
    return c.minLength > 0 && (!v.trim() || Array.from(v).length < c.minLength)
      ? 'Elige una contraseña de al menos 12 caracteres que no sean solo espacios.'
      : '';
  const error = errorCampo(c.name, v, Number(c.dataset.limite ?? c.maxLength), c.type);
  if (error) return error;
  if (c.name === 'enlace' && !sitio.test(v))
    return 'Escribe un sitio HTTPS con dominio válido, sin usuario ni contraseña.';
  if (Object.hasOwn(reglas, c.name) && !reglas[c.name as keyof Contacto].test(v))
    return c.type === 'tel'
      ? 'Incluye el código de país y de 8 a 15 dígitos.'
      : c.type === 'email'
        ? 'Revisa la dirección de correo.'
        : 'Usa la dirección HTTPS del perfil oficial de ' + c.name + '.';
  if (c.name === 'fin' && v === c.form?.querySelector<HTMLInputElement>('[name=inicio]')?.value)
    return 'Elige horas distintas para el inicio y el fin.';
  if (c.validity.typeMismatch || c.validity.patternMismatch)
    return 'Revisa el formato de este campo.';
  return '';
}

export function marcar(c: Control, mensaje: string, enfocar = true) {
  const nodo = avisos.get(c);
  if (nodo) nodo.textContent = mensaje;
  c.setCustomValidity(mensaje);
  if (mensaje) c.setAttribute('aria-invalid', 'true');
  else c.removeAttribute('aria-invalid');
  if (mensaje && enfocar) c.focus();
}

let secuencia = 0;
export function prepararCampos(form: HTMLFormElement, fotos?: () => string) {
  form.noValidate = true;
  const controles = campos(form);
  const primero = controles.find((c) => c.type === 'checkbox');
  const firma = () =>
    JSON.stringify([
      fotos?.(),
      ...controles.map((c) =>
        c instanceof HTMLInputElement && c.type === 'checkbox' ? c.checked : c.value,
      ),
    ]);
  if (fotos) {
    const original = firma();
    const cambio = () => {
      if (firma() === original) delete form.dataset.cambios;
      else form.dataset.cambios = 'si';
    };
    form.addEventListener('input', cambio);
    form.addEventListener('fotos', cambio);
    form.onsubmit ??= (e) => e.preventDefault();
  }
  for (const c of controles) {
    const grupo = c.type === 'checkbox';
    const destino = grupo ? primero! : c;
    if (destino === c) {
      const label = grupo
        ? c.closest('fieldset')?.querySelector('legend')
        : (c.closest('label') ?? c.closest('.clave')?.parentElement?.querySelector('label'));
      const contenedor = grupo
        ? c.closest('fieldset')
        : (c.closest('.clave')?.parentElement ?? label);
      if (!contenedor || !label) continue;
      if (grupo || c.required) {
        const marca = document.createElement('span');
        marca.className = 'obligatorio';
        marca.textContent = ' *';
        marca.setAttribute('aria-hidden', 'true');
        const texto = document.createElement('span');
        texto.className = 'etiqueta-campo';
        texto.append(label.firstChild!, marca);
        label.prepend(texto);
      }
      const msg = document.createElement('small');
      msg.className = 'error-campo';
      msg.id = 'campo-error-' + ++secuencia;
      msg.setAttribute('aria-live', 'polite');
      if (!grupo && label.firstChild instanceof HTMLElement) {
        label.firstChild.id = msg.id + '-nombre';
        c.setAttribute('aria-labelledby', label.firstChild.id);
      }
      avisos.set(c, msg);
      c.setAttribute('aria-describedby', msg.id);
      contenedor.append(msg);
      if (c.type === 'textarea' || ['nombre', 'titulo', 'lugar'].includes(c.name)) {
        const contador = document.createElement('small');
        contador.className = 'contador';
        contador.setAttribute('aria-hidden', 'true');
        const max = c.maxLength;
        c.dataset.limite = String(max);
        c.removeAttribute('maxlength');
        const actualizar = () => (contador.textContent = Array.from(c.value).length + ' / ' + max);
        c.addEventListener('input', actualizar);
        actualizar();
        contenedor.append(contador);
      }
    }
    c.addEventListener('blur', (e) => {
      if ((e as FocusEvent).relatedTarget instanceof HTMLButtonElement) return;
      marcar(destino, revisar(destino), false);
    });
    c.addEventListener('input', () => {
      if (destino.hasAttribute('aria-invalid')) marcar(destino, revisar(destino), false);
      if (c.name === 'inicio') {
        const fin = form.querySelector<HTMLInputElement>('[name=fin]');
        if (fin?.hasAttribute('aria-invalid')) marcar(fin, revisar(fin), false);
      }
    });
  }
}
export function validarFormulario(form: HTMLFormElement) {
  if (form.getAttribute('aria-busy') === 'true') return false;
  let primero: Control | undefined;
  for (const c of campos(form)) {
    if (c.disabled || !avisos.has(c)) continue;
    const error = revisar(c);
    marcar(c, error, false);
    if (error) primero ??= c;
  }
  primero?.focus();
  return !primero;
}

export function errorQA(titulo: string, publicado: boolean, fotos: number) {
  if (publicado) return 'La validación temporal solo admite borradores.';
  if (titulo !== 'QA-F6') return 'Para esta prueba usa el título exacto QA-F6.';
  if (fotos !== 2)
    return 'Para esta prueba añade exactamente dos fotografías y espera a que terminen de procesarse.';
  return '';
}
