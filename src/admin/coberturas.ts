import type { Ficha, Registro, Resumen } from './tipos';
import type { Cliente } from './cliente';

export const videoUrl = (id: string) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
export function videoId(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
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
  guardar(ficha: Ficha, original?: Registro): Promise<Registro>;
  eliminar(original: Registro): Promise<void>;
}
export const columnas = 'id,titulo,lugar,fecha,descripcion,video,publicado,fotos,version';
export function archivo(db: Cliente): Archivo {
  const tabla = () => db.from('coberturas');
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
    async leer(id) {
      const { data, error } = await tabla().select('*').eq('id', id).single();
      if (error) throw error;
      return data;
    },
    async guardar(ficha, original) {
      const consulta = original
        ? tabla().update(ficha).eq('id', original.id).eq('version', original.version)
        : tabla().insert(ficha);
      const { data, error } = await consulta.select().single();
      if (error) throw error;
      return data;
    },
    async eliminar({ id, version }) {
      const { error } = await tabla()
        .delete()
        .eq('id', id)
        .eq('version', version)
        .select('id')
        .single();
      if (error) throw error;
    },
  };
}
