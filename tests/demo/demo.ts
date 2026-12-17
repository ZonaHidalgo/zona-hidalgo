import type { Entrada } from '../../src/admin/tipos';
import type { Cartelera } from '../../src/admin/cartelera';
import { portada } from '../../src/admin/acceso';
import { panel } from '../../src/admin/panel';
import { vista } from '../../src/admin/editor';
import type { Registro } from '../../src/admin/tipos';
import { ErrorEditorial, type Archivo } from '../../src/admin/coberturas';
const key = 'zh-demo-local-v1';
const root = document.querySelector('main')!;
const foto = document.querySelector<HTMLImageElement>('#ejemplo')!.src.split(',')[1];
const base = {
  version: 1,
  video: 'DEMO0000001',
  descripcion:
    'Contenido de muestra para explorar el editor. Esta ficha no corresponde a una publicación real.',
  foto1: foto,
  foto2: null,
  fotos: 1,
};
const ejemplos: Registro[] = [
  {
    ...base,
    id: 'ejemplo-1',
    cupo: 1,
    titulo: 'Ejemplo · Un paseo por la plaza',
    fecha: '2026-01-12',
    lugar: 'Tepeapulco',
    publicado: true,
  },
  {
    ...base,
    id: 'ejemplo-2',
    cupo: 2,
    titulo: 'Ejemplo · Detrás del micrófono',
    fecha: '2026-01-10',
    lugar: 'Hidalgo',
    publicado: false,
    foto1: null,
    fotos: 0,
  },
];
let temporal: Registro[] | undefined;
try {
  localStorage.setItem(key + '-test', '1');
  localStorage.removeItem(key + '-test');
} catch {
  temporal = ejemplos;
}
function guardarLocal(rows: Registro[]) {
  if (temporal) temporal = rows;
  else localStorage.setItem(key, JSON.stringify(rows));
}
function datos(): Registro[] {
  if (temporal) return temporal;
  return JSON.parse(localStorage.getItem(key) ?? 'null') ?? ejemplos;
}
const db: Archivo = {
  async uso() {
    return (
      fichas.reduce((sum, p) => sum + atob(p.foto1 ?? '').length, 0) +
      datos().reduce(
        (total, r) => total + atob(r.foto1 ?? '').length + atob(r.foto2 ?? '').length,
        0,
      )
    );
  },
  async listar() {
    return datos().sort((a, b) => b.fecha.localeCompare(a.fecha));
  },
  async leer(id) {
    const r = datos().find((r) => r.id === id);
    if (!r) throw Error();
    return r;
  },
  async guardar(f, original) {
    const rows = datos();
    if (original && (await db.leer(original.id)).version !== original.version) throw Error();
    if (!original && rows.length >= 300) throw Error();
    const nombre = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
    if (
      rows.some(
        (r) =>
          r.id !== original?.id &&
          r.fecha === f.fecha &&
          nombre(r.titulo) === nombre(f.titulo) &&
          nombre(r.lugar) === nombre(f.lugar),
      )
    )
      throw new ErrorEditorial('Esta cobertura ya existe. Revisa la lista.');
    const registro: Registro = {
      ...f,
      id: original?.id ?? crypto.randomUUID(),
      version: (original?.version ?? 0) + 1,
      cupo: original?.cupo ?? rows.length + 1,
      fotos: Number(!!f.foto1) + Number(!!f.foto2),
    };
    guardarLocal([registro, ...rows.filter((r) => r.id !== registro.id)]);
    return registro;
  },
  async eliminar(original) {
    guardarLocal(datos().filter((r) => r.id !== original.id));
  },
};
const notasKey = key + '-notas';
let notas: Entrada[] = temporal ? [] : JSON.parse(localStorage.getItem(notasKey) ?? '[]');
function actualizar(filas: Entrada[]) {
  if (!temporal) localStorage.setItem(notasKey, JSON.stringify(filas));
  notas = filas;
}
const cartelera: Cartelera = {
  async listar(tipo) {
    return notas
      .filter((n) => n.tipo === tipo)
      .sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''));
  },
  async guardar(n, prev) {
    const resto = notas.filter((r) => r.id !== prev?.id);
    if (
      resto.some((r) =>
        n.video
          ? r.video === n.video
          : normalizar(r.titulo) === normalizar(n.titulo) &&
            n.inicio === r.inicio &&
            normalizar(r.lugar ?? '') === normalizar(n.lugar ?? ''),
      )
    )
      throw Error();
    actualizar([
      ...resto,
      {
        ...n,
        id: prev?.id ?? crypto.randomUUID(),
        version: (prev?.version ?? 0) + 1,
        espacio: resto.length + 1,
      },
    ]);
  },
  async quitar(n) {
    actualizar(notas.filter((r) => r.id !== n.id));
  },
};
import type { Directorio } from '../../src/admin/directorio';
import type { Fila, Actual } from '../../src/admin/tipos';
import { estacion } from '../../src/lib/estacion';
import { normalizar } from '../../src/lib/directorio';
import programas from '../../src/content/programas.json';
import personas from '../../src/content/equipo.json';
const inicial = { version: 1, enlace: null, foto1: null, publicado: true };
const semillas: Fila[] = [
  ...programas.map((p, i) => ({
    ...inicial,
    ...p,
    clase: 'programa' as const,
    espacio: i + 1,
    origen: p.id,
  })),
  ...personas.map((p, i) => ({
    ...inicial,
    clase: 'persona' as const,
    nombre: p.nombre,
    descripcion: p.bio,
    dias: [],
    inicio: null,
    fin: null,
    id: p.id,
    espacio: i + 1,
    origen: p.id,
  })),
];
const contactoBase: Actual = {
  id: true,
  version: 1,
  telefono: estacion.telefono,
  whatsapp: estacion.telefono,
  correo: estacion.correo,
  youtube: estacion.redes.YouTube,
  instagram: estacion.redes.Instagram,
  facebook: estacion.redes.Facebook,
  tiktok: estacion.redes.TikTok,
  twitch: estacion.redes.Twitch,
};
let fichas: Fila[] = temporal
  ? semillas
  : (JSON.parse(localStorage.getItem(key + '-fichas') ?? 'null') ?? semillas);
let contacto: Actual = temporal
  ? contactoBase
  : (JSON.parse(localStorage.getItem(key + '-contacto') ?? 'null') ?? contactoBase);
function guardarFichas(f: Fila[]) {
  if (!temporal) localStorage.setItem(key + '-fichas', JSON.stringify(f));
  fichas = f;
}
const directorio: Directorio = {
  async listar(clase) {
    return fichas.filter((p) => p.clase === clase);
  },
  async foto(p) {
    return p.foto1;
  },
  async guardar(f, p) {
    const r = {
      ...f,
      id: p?.id ?? crypto.randomUUID(),
      espacio: p?.espacio ?? fichas.length + 1,
      version: (p?.version ?? 0) + 1,
      origen: p?.origen ?? null,
    };
    guardarFichas(p ? fichas.map((row) => (row.id === p.id ? r : row)) : [...fichas, r]);
  },
  async quitar(p) {
    guardarFichas(fichas.filter((row) => row.id !== p.id));
  },
  async contacto() {
    return contacto;
  },
  async cambiar(c, version) {
    const nuevo = { ...c, version: version + 1, id: true };
    if (!temporal) localStorage.setItem(key + '-contacto', JSON.stringify(nuevo));
    contacto = nuevo;
  },
};
function inicio() {
  portada(
    root,
    'demo',
    async () => panel(root, db, 'demo local', inicio, cartelera, directorio, true),
    () => {},
    temporal ? 'Este navegador solo conservará los cambios hasta cerrar la página.' : '',
  );
}
inicio();
if (location.hash)
  db.leer(location.hash.slice(1))
    .then((r) => {
      if (r.publicado) vista(r, true);
    })
    .catch(() => {});
