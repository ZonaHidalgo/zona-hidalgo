import { clave } from '../lib/llaves-publicas';
import type { Cliente } from './cliente';
import type { Actual, Clase, Contacto, Fila, Perfil } from './tipos';
import { urlPerfil } from '../lib/directorio';
import { ErrorEditorial } from './coberturas';

export interface Directorio {
  listar(clase: Clase): Promise<Fila[]>;
  foto(r: Fila): Promise<string | null>;
  guardar(f: Perfil, anterior?: Fila): Promise<void>;
  quitar(r: Fila): Promise<void>;
  contacto(): Promise<Actual>;
  cambiar(c: Contacto, version: number): Promise<void>;
}
export function conectarDirectorio(db: Cliente): Directorio {
  const originales = new WeakMap<Fila, string>();
  async function enviar(ficha: Perfil | null, previo?: Fila) {
    const conservar = Boolean(previo && ficha?.foto1 && originales.get(previo) === ficha.foto1);
    const { error, response } = await db.functions.invoke('medios', {
      body: {
        tabla: 'directorio',
        accion: ficha ? 'guardar' : 'eliminar',
        id: previo?.id,
        version: previo?.version,
        conservar,
        ficha: conservar ? { ...ficha, foto1: null } : ficha,
      },
    });
    if (!error) return;
    const status = response?.status;
    if (status === 401 || status === 403) window.dispatchEvent(new Event('zh-caducada'));
    if (status === 422 || status === 413)
      throw new ErrorEditorial('La imagen no es válida. Prueba otra foto JPG, PNG o WebP.');
    if (status === 409 || status === 400)
      throw new ErrorEditorial(
        'Revisa el nombre, el horario y si alguien ya cambió esta ficha. Vuelve a abrir la lista.',
      );
    throw error;
  }
  return {
    async listar(clase) {
      const { data, error } = await db
        .from('directorio')
        .select('*')
        .eq('clase', clase)
        .order('espacio');
      if (error) throw error;
      return data;
    },
    async foto(r) {
      if (!r.foto1) return null;
      const session = (await db.auth.getSession()).data.session;
      if (!session) throw Error();
      const resp = await fetch(urlPerfil(r.id, r.version), {
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          apikey: clave,
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok || resp.headers.get('content-type') !== 'image/webp') throw Error();
      const bytes = new Uint8Array(await resp.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192)
        bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const foto = btoa(bin);
      originales.set(r, foto);
      return foto;
    },
    guardar: enviar,
    quitar: (r) => enviar(null, r),
    async contacto() {
      const { data, error } = await db.from('contacto').select('*').single();
      if (error) throw error;
      return data;
    },
    async cambiar(c, version) {
      const { error } = await db
        .from('contacto')
        .update(c)
        .eq('version', version)
        .select('version')
        .single();
      if (error) throw error;
    },
  };
}
