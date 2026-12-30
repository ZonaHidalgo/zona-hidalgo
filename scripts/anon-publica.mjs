// Solo se admite la clave pública legacy de este proyecto. No sirve como sesión de usuario.
export function validarAnon(valor) {
  if (!valor) return;
  try {
    const partes = valor.split('.');
    if (partes.length !== 3 || !partes.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) throw Error();
    const payload = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8'));
    if (
      payload.role !== 'anon' ||
      payload.ref !== 'xqakbslqwrujbiezzvqm' ||
      'sub' in payload ||
      'session_id' in payload ||
      !Number.isSafeInteger(payload.exp) ||
      !(payload.exp > Date.now() / 1000)
    )
      throw Error();
  } catch {
    throw Error('Se requiere la clave pública legacy anon vigente de Zona Hidalgo.');
  }
}
