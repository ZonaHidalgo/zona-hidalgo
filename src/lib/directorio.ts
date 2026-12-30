import type { Perfil, Contacto } from '../admin/tipos';
export const canales = ['youtube', 'instagram', 'facebook', 'tiktok', 'twitch'] as const;
export const reglas: Record<keyof Contacto, RegExp> = {
  telefono: /^[1-9]\d{7,14}$/,
  whatsapp: /^[1-9]\d{7,14}$/,
  correo: /^[a-z0-9_+%-]+(\.[a-z0-9_+%-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i,
  youtube: /^https:\/\/(www\.)?youtube\.com\/(@[a-zA-Z0-9._-]+|channel\/UC[a-zA-Z0-9_-]{22})\/?$/,
  instagram: /^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]{1,30}\/?$/,
  facebook:
    /^https:\/\/(www\.)?facebook\.com\/([a-zA-Z0-9._-]{1,100}\/?|profile\.php\?id=[0-9]{1,25})$/,
  tiktok: /^https:\/\/(www\.)?tiktok\.com\/@[a-zA-Z0-9._]{1,32}\/?$/,
  twitch: /^https:\/\/(www\.)?twitch\.tv\/[a-zA-Z0-9_]{1,25}\/?$/,
};
export const sitio =
  /^https:\/\/([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(\/[A-Za-z0-9_./?&=%#~-]*)?$/;
export const normalizar = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const minuto = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export function cruza(a: Perfil, b: Perfil) {
  if (!a.inicio || !a.fin || !b.inicio || !b.fin) return false;
  const tramos = (p: Perfil) =>
    p.dias.map((d) => {
      const i = minuto(p.inicio!),
        f = minuto(p.fin!);
      return [1440 * d + i, 1440 * d + f + (f < i ? 1440 : 0)];
    });
  return tramos(a).some(([i, f]) =>
    tramos(b).some(([j, g]) =>
      [-10080, 0, 10080].some((semana) => i < g + semana && j + semana < f),
    ),
  );
}
export const urlPerfil = (id: string, version: number) =>
  'https://xqakbslqwrujbiezzvqm.supabase.co/functions/v1/medios?tabla=directorio&foto=1&id=' +
  encodeURIComponent(id) +
  '&v=' +
  version;
