export class ErrorEditorial extends Error {}

export function comprobarQA() {
  if (import.meta.env.PUBLIC_QA_F6 === '1')
    throw new ErrorEditorial('Esta operación está restringida durante las pruebas.');
}

export function mensajeRechazo(motivo: unknown) {
  switch (motivo) {
    case 'cupo':
      return 'Se alcanzó el límite de registros de esta sección.';
    case 'ventana':
      return 'La ventana de pruebas está cerrada. Cierra sesión.';
    case 'proteccion':
      return 'La protección de pruebas bloqueó el registro. No repitas el envío.';
    case 'restriccion':
      return 'El registro incumple una regla de la base de datos. Anota la hora y solicita revisión.';
    case 'insercion':
      return 'La base de datos rechazó la cobertura. Anota la hora y solicita revisión.';
    case 'almacenamiento':
      return 'No se pudo completar la operación en el almacenamiento de imágenes.';
    case 'duplicado':
      return 'Ya existe un registro igual en esta sección.';
    case 'cruce':
      return 'El horario coincide con otro programa publicado.';
    default:
      return 'Se rechazó la solicitud. Revisa la lista y anota la hora antes de volver a guardar.';
  }
}

// Solo textos locales. Nunca presentar detalles, filas o mensajes sin filtrar.
export function mensajeError(error: unknown, estado?: number) {
  if (error instanceof ErrorEditorial) return error.message;
  const e = error as { code?: string; message?: string; motivo?: unknown; status?: number } | null;
  const status = estado ?? e?.status;
  const codigo = e?.code;
  if (status === 401 || codigo === 'PGRST301' || codigo === 'PGRST303')
    return 'Tu sesión ha caducado. Inicia sesión nuevamente.';
  if (status === 403 || codigo === '42501')
    return 'No tienes permiso para realizar esta operación.';
  if (codigo === 'P0001' && typeof e?.message === 'string') {
    if (e.message.startsWith('QA:')) return 'Esta operación está restringida durante las pruebas.';
    if (e.message === 'Sin espacio') return mensajeRechazo('cupo');
  }
  if (codigo === '23505') return mensajeRechazo('duplicado');
  if (codigo === '23514' || codigo === '23502') return mensajeRechazo('restriccion');
  if (
    status === 0 ||
    error instanceof TypeError ||
    (codigo === '' && /fetch|network|timeout|abort/i.test(e?.message ?? ''))
  )
    return 'Conexión interrumpida. Comprueba la lista antes de repetir el envío.';
  if (status === 429) return 'Hay demasiadas solicitudes. Inténtalo en unos minutos.';
  if (status && status >= 500)
    return 'El servidor no confirmó el cambio. Comprueba la lista antes de repetirlo.';
  if (e?.motivo) return mensajeRechazo(e.motivo);
  if (codigo === 'PGRST116' || status === 409 || status === 404)
    return 'La ficha cambió o ya no está disponible. Vuelve a abrir la lista.';
  if (status === 422) return 'No se pudo validar la imagen. Selecciona otra foto.';
  if (status === 413) return 'Las imágenes superan el tamaño permitido.';
  if (status === 400) return mensajeRechazo(null);
  return 'No se pudo confirmar el cambio. Anota la hora y solicita revisión.';
}
