import { videoId } from './coberturas';

export function errorCampo(nombre: string, valor: string, max: number, tipo: string) {
  if (nombre === 'password' || tipo === 'password') return '';
  const v = valor.trim();
  if (!v) return 'Completa este campo.';
  if (max > 0 && valor.length > max) return 'Usa como máximo ' + max + ' caracteres.';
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

export function validarFormulario(form: HTMLFormElement) {
  for (const campo of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input,textarea',
  )) {
    if (campo.disabled || ['checkbox', 'file', 'hidden'].includes(campo.type)) continue;
    campo.setCustomValidity(
      !campo.required && !campo.value
        ? ''
        : errorCampo(campo.name, campo.value, campo.maxLength, campo.type),
    );
  }
  return form.reportValidity();
}

export function errorQA(titulo: string, publicado: boolean, fotos: number) {
  if (publicado) return 'La validación temporal solo admite borradores.';
  if (titulo !== 'QA-F6') return 'Para esta prueba usa el título exacto QA-F6.';
  if (fotos !== 2)
    return 'Para esta prueba añade exactamente dos fotografías y espera a que terminen de procesarse.';
  return '';
}
