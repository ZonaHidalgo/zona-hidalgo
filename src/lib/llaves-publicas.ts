// La configuración temporal solo existe en la compilación privada. El sitio de
// Pages siempre usa sus propias claves públicas, nunca la sesión del editor.
const previa = import.meta.env.PUBLIC_VISTA_PRIVADA === '1' && typeof window !== 'undefined';
// El enlace de correo puede abrir otra pestaña del mismo perfil. Recuperar
// solo la clave publicable asociada a la solicitud PKCE aún vigente.
if (
  previa &&
  location.pathname === '/zona-hidalgo/admin/' &&
  new URLSearchParams(location.search).get('code')
) {
  try {
    const v = JSON.parse(localStorage.getItem('zh-editor-v1-code-verifier') ?? 'null');
    if (
      v?.hasta > Date.now() &&
      typeof v.publica === 'string' &&
      /^sb_publishable_[\w-]{20,150}$/.test(v.publica)
    )
      sessionStorage.setItem('zh-publica', v.publica);
  } catch {
    // El panel informa si no dispone de configuración.
  }
}
export const clave = previa
  ? (sessionStorage.getItem('zh-publica') ?? '')
  : import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const anon = previa
  ? (sessionStorage.getItem('zh-anon') ?? '')
  : import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
export const puente =
  previa && (location.protocol === 'https:' || location.origin === 'http://127.0.0.1:3000');
