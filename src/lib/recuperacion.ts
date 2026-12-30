// El panel solo admite el flujo de recuperación PKCE de una cuenta ya habilitada.
// El verificador es temporal y no se envía a la vista privada ni a los registros.
export const pkce = 'zh-editor-v1-code-verifier';
const hora = 60 * 60 * 1000;

type Solicitud = { hasta: number; verificador: string; publica?: string };

export function validarSolicitud(raw: string | null, ahora = Date.now()): Solicitud | null {
  try {
    if (!raw) return null;
    const dato = JSON.parse(raw);
    if (
      !Number.isSafeInteger(dato?.hasta) ||
      dato.hasta <= ahora ||
      dato.hasta > ahora + hora ||
      typeof dato.verificador !== 'string' ||
      !/^"[A-Za-z0-9._~-]{43,128}\/recovery"$/.test(dato.verificador) ||
      (dato.publica !== undefined &&
        (typeof dato.publica !== 'string' || !/^sb_publishable_[\w-]{20,150}$/.test(dato.publica)))
    )
      return null;
    return dato;
  } catch {
    return null;
  }
}

export function solicitud() {
  const raw = localStorage.getItem(pkce);
  const dato = validarSolicitud(raw);
  if (raw && !dato && raw === localStorage.getItem(pkce)) localStorage.removeItem(pkce);
  return dato;
}

// El SDK escribe tanto la clave fija como una copia por flujo. En este panel
// solo existe un flujo PKCE, la recuperación más reciente del mismo perfil.
export function limpiarVerificadores() {
  for (const clave of Object.keys(sessionStorage))
    if (clave === pkce || /^zh-editor-v1-(?:flows|flow-[\w-]{8,64})-code-verifier$/.test(clave))
      sessionStorage.removeItem(clave);
}

export function guardarSolicitud() {
  const raw = JSON.stringify({
    hasta: Date.now() + hora,
    verificador: sessionStorage.getItem(pkce),
    publica:
      import.meta.env.PUBLIC_VISTA_PRIVADA === '1'
        ? sessionStorage.getItem('zh-publica')
        : undefined,
  });
  if (!validarSolicitud(raw)) throw Error('No se pudo preparar la recuperación.');
  localStorage.setItem(pkce, raw);
  window.setTimeout(() => {
    solicitud();
  }, hora + 1);
}

export function consumirSolicitud(usada: Solicitud) {
  // Un enlace viejo o una respuesta tardía no debe cancelar una petición posterior.
  if (solicitud()?.verificador === usada.verificador) localStorage.removeItem(pkce);
}
