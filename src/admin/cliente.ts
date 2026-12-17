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
      async fetch(url, options) {
        try {
          const r = await fetch(url, {
            ...options,
            signal: AbortSignal.any([
              AbortSignal.timeout(options?.method === 'POST' ? 18000 : 8000),
              ...(options?.signal ? [options.signal] : []),
            ]),
          });
          if (r.status >= 500 || r.status === 429)
            window.dispatchEvent(new Event('zh-interrupcion'));
          return r;
        } catch (e) {
          window.dispatchEvent(new Event('zh-interrupcion'));
          throw e;
        }
      },
    },
  });
}
export type Cliente = ReturnType<typeof conectar>;
