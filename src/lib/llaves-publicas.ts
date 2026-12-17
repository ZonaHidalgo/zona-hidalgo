// La configuración temporal solo existe en la compilación privada. El sitio de
// Pages siempre usa sus propias claves públicas, nunca la sesión del editor.
const previa = import.meta.env.PUBLIC_VISTA_PRIVADA === '1' && typeof window !== 'undefined';
export const clave = previa
  ? sessionStorage.getItem('zh-publica') ?? ''
  : import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const anon = previa
  ? sessionStorage.getItem('zh-anon') ?? ''
  : import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
export const puente = previa && location.origin === 'http://127.0.0.1:3000';
