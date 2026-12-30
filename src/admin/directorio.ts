import { fotoEditor } from '../lib/webp';
import { clave } from '../lib/llaves-publicas';
import type { Cliente } from './cliente';
import type { Actual, Clase, Contacto, Fila, Perfil } from './tipos';
import { urlPerfil } from '../lib/directorio';
import { comprobarQA, ErrorEditorial, mensajeError } from './errores';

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
    comprobarQA();
    const conservar = Boolean(previo && ficha?.foto1 && originales.get(previo) === ficha.foto1);
    const { data, error, response } = await db.functions.invoke('medios', {
      body: {
        tabla: 'directorio',
        accion: ficha ? 'guardar' : 'eliminar',
        id: previo?.id,
        version: previo?.version,
        conservar,
        ficha: conservar ? { ...ficha, foto1: null } : ficha,
      },
    });
    if (
      !error &&
      typeof data?.registro?.id === 'string' &&
      (!previo || data.registro.id === previo.id)
    )
      return;
    const status = response?.status;
    if (status === 401) window.dispatchEvent(new Event('zh-caducada'));
    const cuerpo = await response?.json().catch(() => null);
    throw new ErrorEditorial(mensajeError(cuerpo ?? error, status ?? (error ? 0 : 200)));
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
      const foto = await fotoEditor(
        urlPerfil(r.id, r.version),
        'Bearer ' + session.access_token,
        clave,
      );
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
      comprobarQA();
      const { data, error } = await db
        .from('contacto')
        .update(c)
        .eq('version', version)
        .select('version')
        .single();
      if (error) throw error;
      if (data?.version !== version + 1) throw Error();
    },
  };
}
