import { createClient } from '@supabase/supabase-js';
import type { Base } from './tipos';

const clave = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configurado =
  typeof clave === 'string' && /^sb_publishable_[A-Za-z0-9_-]+$/.test(clave);
export function conectar() {
  if (!configurado) throw new Error('Falta la configuración pública');
  return createClient<Base>('https://xqakbslqwrujbiezzvqm.supabase.co', clave, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      storage: window.sessionStorage,
      storageKey: 'zh-editor-v1',
    },
    global: {
      fetch: (url, options) =>
        fetch(url, {
          ...options,
          signal: AbortSignal.any([
            AbortSignal.timeout(18000),
            ...(options?.signal ? [options.signal] : []),
          ]),
        }),
    },
  });
}
export type Cliente = ReturnType<typeof conectar>;
