import { fotoEditor } from '../lib/webp';
import { clave } from '../lib/llaves-publicas';
import type { Ficha, Registro, Resumen } from './tipos';
import type { Cliente } from './cliente';

export const videoUrl = (id: string) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
export function videoId(raw: string) {
  try {
    if (raw.length > 2048 || !/^https:\/\//i.test(raw) || /[\s\\<>]/.test(raw)) return null;
    const url = new URL(raw);
    if (url.pathname !== '/watch' && url.searchParams.has('v')) return null;
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (url.searchParams.getAll('v').length > 1) return null;
    const { hostname: host, pathname: path } = url;
    let id: string | null = null;
    if (host === 'youtu.be') id = path.slice(1);
    if (['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(host))
      id =
        path === '/watch'
          ? url.searchParams.get('v')
          : (path.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1] ?? null);
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export const fechaTexto = (fecha: string) =>
  new Date(fecha + 'T12:00:00Z').toLocaleDateString('es-MX', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
export const enlace = (id: string) => '?cobertura=' + encodeURIComponent(id) + '#galeria';
export const imagen = (base64: string) => 'data:image/webp;base64,' + base64;
export interface Archivo {
  listar(): Promise<Resumen[]>;
  leer(id: string): Promise<Registro>;
  uso?(): Promise<number>;
  guardar(ficha: Ficha, original?: Registro, avance?: (pct: number) => void): Promise<Registro>;
  eliminar(original: Registro): Promise<void>;
}
export const columnas = 'id,titulo,lugar,fecha,descripcion,video,publicado,fotos,version';
const medios = 'https://xqakbslqwrujbiezzvqm.supabase.co/functions/v1/medios';
export function rutaFoto(r: Resumen, n: number) {
  return medios + '?id=' + encodeURIComponent(r.id) + '&foto=' + n + '&v=' + r.version;
}
export function mensajeRechazo(motivo: unknown) {
  switch (motivo) {
    case 'cupo':
      return 'Se alcanzó el límite de coberturas. Consulta al responsable del sitio.';
    case 'ventana':
      return 'La ventana de pruebas está cerrada. Cierra sesión.';
    case 'proteccion':
      return 'La protección de pruebas bloqueó el registro. No repitas el envío.';
    case 'restriccion':
      return 'El registro incumple una regla de la base de datos. Anota la hora y solicita revisión.';
    case 'insercion':
      return 'La base de datos rechazó la cobertura. Anota la hora y solicita revisión.';
    default:
      return 'Se rechazó la solicitud. Revisa la lista y anota la hora antes de volver a guardar.';
  }
}
export class ErrorEditorial extends Error {}
export function archivo(db: Cliente): Archivo {
  const tabla = () => db.from('coberturas');
  async function sesion() {
    const {
      data: { session },
    } = await db.auth.getSession();
    if (!session) throw new ErrorEditorial('Tu sesión terminó. Vuelve a entrar.');
    return 'Bearer ' + session.access_token;
  }
  async function enviar(
    accion: string,
    original?: Registro,
    ficha?: Ficha,
    avance?: (pct: number) => void,
  ) {
    const auth = await sesion();
    return new Promise<Registro>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', medios);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('apikey', clave);
      xhr.setRequestHeader('Authorization', auth);
      xhr.timeout = 45000;
      xhr.responseType = 'json';
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) avance?.(Math.round((e.loaded * 100) / e.total));
      };
      xhr.onerror = xhr.ontimeout = () => {
        window.dispatchEvent(new Event('zh-interrupcion'));
        reject(
          new ErrorEditorial('Conexión interrumpida. Revisa la lista antes de volver a guardar.'),
        );
      };
      xhr.onload = () => {
        if (xhr.status >= 500 || xhr.status === 429)
          window.dispatchEvent(new Event('zh-interrupcion'));
        if (xhr.status === 200 && xhr.response?.registro) {
          resolve(xhr.response.registro);
          return;
        }
        if ([401, 403].includes(xhr.status)) window.dispatchEvent(new Event('zh-caducada'));
        const mensajes: Record<number, string> = {
          409: 'Esta cobertura ya existe o cambió en otra pestaña. Revisa la lista antes de guardar.',
          400: mensajeRechazo(xhr.response?.motivo),
          422: 'No pudimos validar las fotos. Prueba con otra imagen.',
          413: 'Las fotos superan el tamaño permitido.',
          429: 'Hay demasiadas solicitudes. Intenta de nuevo en unos minutos.',
        };
        reject(
          new ErrorEditorial(
            mensajes[xhr.status] ??
              'No se pudo confirmar el cambio. Revisa la lista y la conexión.',
          ),
        );
      };
      const conservar = Boolean(
        original?.foto1 &&
        ficha &&
        original.foto1 === ficha.foto1 &&
        original.foto2 === ficha.foto2,
      );
      xhr.send(
        JSON.stringify({
          accion,
          id: original?.id,
          version: original?.version,
          conservar,
          ficha: conservar ? { ...ficha, foto1: null, foto2: null } : ficha,
        }),
      );
    });
  }

  return {
    async listar() {
      const items: Resumen[] = [];
      for (let i = 0; i < 300; i += 50) {
        const { data, error } = await tabla()
          .select(columnas)
          .order('fecha', { ascending: false })
          .order('id')
          .range(i, i + 49);
        if (error) throw error;
        items.push(...data);
        if (data.length < 50) break;
      }
      return items;
    },
    async uso() {
      const { data, error } = await db.rpc('uso_fotos');
      if (error || data === null) throw Error();
      return data;
    },
    async leer(id) {
      const { data, error } = await tabla().select('*').eq('id', id).single();
      if (error) throw error;
      const auth = await sesion();
      async function descargar(n: number) {
        if (data!.fotos < n) return null;
        return fotoEditor(rutaFoto(data!, n), auth, clave);
      }
      const [foto1, foto2] = await Promise.all([descargar(1), descargar(2)]);
      return { ...data, foto1, foto2 };
    },
    guardar(ficha, original, avance) {
      return enviar('guardar', original, ficha, avance);
    },
    async eliminar(original) {
      await enviar('eliminar', original);
    },
  };
}
