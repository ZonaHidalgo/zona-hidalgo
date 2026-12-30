import decode from './codec.js';

const base = Deno.env.get('SUPABASE_URL')!;
const local = base === 'http://127.0.0.1:15431';
const rest = local ? base : base + '/rest/v1';
const storage = local ? 'http://127.0.0.1:15434' : base + '/storage/v1';
const auth = local ? 'http://127.0.0.1:15432' : base + '/auth/v1';
// Supabase inyecta mapas por nombre. Las claves opacas solo viajan en apikey.
function clave(mapa: string, prefijo: string, anterior: string) {
  const claves = Deno.env.get(mapa);
  const valor = claves ? JSON.parse(claves)?.default : undefined;
  if (valor !== undefined) {
    if (typeof valor !== 'string' || !valor.startsWith(prefijo)) throw Error('Clave incompatible');
    return { apikey: valor, legacy: false };
  }
  const jwt = Deno.env.get(anterior);
  if (!jwt) throw Error('Falta configuración de Supabase');
  return { apikey: jwt, legacy: true };
}
const publica = clave('SUPABASE_PUBLISHABLE_KEYS', 'sb_publishable_', 'SUPABASE_ANON_KEY');
const privada = clave('SUPABASE_SECRET_KEYS', 'sb_secret_', 'SUPABASE_SERVICE_ROLE_KEY');
// Solo el propio código puede seleccionar la identidad de servicio.
const servicio = Symbol('servicio');
type Sesion = { jwt: string; sub: string };
const bucket = 'zh-coberturas';
const origen = local ? 'http://127.0.0.1:4322' : 'https://zonahidalgo.github.io';
const cabeceras = {
  'Access-Control-Allow-Origin': origen,
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info, if-none-match',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};
const salida = (status: number, body: unknown = {}) =>
  Response.json(body, { status, headers: cabeceras });
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
class Fallo extends Error {
  constructor(
    readonly estado: number,
    readonly motivo?: string,
  ) {
    super();
  }
}
function exigir(ok: unknown, estado = 400): asserts ok {
  if (!ok) throw new Fallo(estado);
}
const json = (valor: unknown) => ({ method: 'POST', body: JSON.stringify(valor) });
// Este filtro solo descarta credenciales que no pueden ser sesiones. No verifica
// firmas ni autoriza. Auth y PostgREST deben validar el mismo JWT original.
function sesion(req: Request): Sesion | null {
  const header = req.headers.get('authorization');
  if (header === null) return null;
  exigir(header.length <= 16384, 401);
  const partes = /^Bearer ([a-zA-Z0-9_-]+\.([a-zA-Z0-9_-]+)\.[a-zA-Z0-9_-]+)$/i.exec(header);
  exigir(partes, 401);
  try {
    const raw = atob(partes[2].replaceAll('-', '+').replaceAll('_', '/'));
    const datos = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(raw, (c) => c.charCodeAt(0)),
      ),
    );
    // Para imágenes públicas un JWT anon nunca se reenvía. Solo se usa el
    // cliente público configurado en el servidor y RLS sigue decidiendo.
    if (req.method === 'GET' && datos?.role === 'anon') return null;
    exigir(
      datos?.role === 'authenticated' &&
        datos.is_anonymous !== true &&
        typeof datos.sub === 'string' &&
        uuid.test(datos.sub) &&
        typeof datos.session_id === 'string' &&
        uuid.test(datos.session_id) &&
        Number.isSafeInteger(datos.exp) &&
        datos.exp > Date.now() / 1000,
      401,
    );
    return { jwt: partes[1], sub: datos.sub };
  } catch {
    throw new Fallo(401);
  }
}
async function solicitar(
  url: string,
  acceso: Sesion | null | typeof servicio,
  op: RequestInit = {},
) {
  const key = acceso === servicio ? privada : publica;
  const headers = new Headers(op.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('apikey', key.apikey);
  const bearer = acceso && acceso !== servicio ? acceso.jwt : key.legacy ? key.apikey : null;
  if (bearer) headers.set('Authorization', 'Bearer ' + bearer);
  else headers.delete('Authorization');
  const res = await fetch(url, {
    ...op,
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    headers,
  });
  if (!res.ok) {
    if (url.startsWith(storage + '/') && op.method === 'POST' && res.status === 400) {
      await res.body?.cancel();
      throw new Fallo(400, 'almacenamiento');
    }
    if (
      [400, 409].includes(res.status) &&
      acceso === servicio &&
      ['POST', 'PATCH', 'DELETE'].includes(op.method ?? '') &&
      [rest + '/coberturas', rest + '/directorio'].includes(url.split('?')[0])
    ) {
      // La respuesta de PostgREST puede incluir la fila. Nunca reenviar detalles ni mensajes.
      const error = await res.json().catch(() => null);
      let motivo = url === rest + '/coberturas' ? 'insercion' : undefined;
      if (error?.code === '23505') motivo = 'duplicado';
      if (error?.code === '23P01' && url.startsWith(rest + '/directorio')) motivo = 'cruce';
      if (error?.code === '23514') motivo = 'restriccion';
      if (error?.code === 'P0001') {
        if (error.message === 'Límite de coberturas alcanzado') motivo = 'cupo';
        else if (error.message === 'QA: ventana cerrada') motivo = 'ventana';
        else if (typeof error.message === 'string' && error.message.startsWith('QA: '))
          motivo = 'proteccion';
      }
      throw new Fallo(res.status, motivo);
    }
    await res.body?.cancel();
    throw new Fallo(
      [400, 401, 403, 404, 409, 413, 422, 429].includes(res.status) ? res.status : 503,
    );
  }
  return res;
}
async function editor(cuenta: Sesion) {
  let usuario;
  try {
    usuario = await (await solicitar(auth + '/user', cuenta)).json();
  } catch (error) {
    if (error instanceof Fallo && [401, 403].includes(error.estado)) throw new Fallo(401);
    throw error;
  }
  exigir(usuario?.id === cuenta.sub && usuario.is_anonymous !== true, 401);
  // es_editor es la autoridad de MFA: sesión activa y titular autorizado,
  // JWT y sesión AAL2, TOTP verificado (constraint segundo_factor_obligatorio).
  const puede = await (await solicitar(rest + '/rpc/es_editor', cuenta, json({}))).json();
  exigir(puede === true, 403);
  return cuenta.sub;
}
async function leer(id: string, cuenta: Sesion | null, dir: boolean) {
  exigir(typeof id === 'string' && uuid.test(id));
  const filas = await (
    await solicitar(
      rest +
        (dir ? '/directorio' : '/coberturas') +
        '?id=eq.' +
        id +
        '&select=id,foto1,version,publicado,' +
        (dir ? 'clase' : 'foto2'),
      cuenta,
    )
  ).json();
  exigir(filas.length === 1, 404);
  return filas[0];
}
async function foto(raw: unknown) {
  exigir(
    typeof raw === 'string' && raw.length <= 245760 && /^[a-zA-Z0-9+/]+={0,2}$/.test(raw),
    422,
  );
  try {
    const s = atob(raw);
    const b = Uint8Array.from(s, (c) => c.charCodeAt(0));
    const v = new DataView(b.buffer);
    const n = v.getUint32(16, true);
    exigir(
      b.length >= 32 &&
        b.length <= 184320 &&
        s.startsWith('RIFF') &&
        s.slice(8, 16) === 'WEBPVP8 ' &&
        v.getUint32(4, true) === b.length - 8 &&
        20 + n + (n % 2) === b.length &&
        !(b[20] & 1) &&
        b[23] === 157 &&
        b[24] === 1 &&
        b[25] === 42,
      422,
    );
    const w = v.getUint16(26, true),
      h = v.getUint16(28, true);
    exigir(w > 0 && h > 0 && w <= 1440 && h <= 1440, 422);
    const img = await decode(b.buffer);
    exigir(img.width === w && img.height === h, 422);
    return b;
  } catch {
    throw new Fallo(422);
  }
}
async function limpiar(paths: string[]) {
  if (!paths.length) return;
  await (
    await solicitar(storage + '/object/' + bucket, servicio, {
      ...json({ prefixes: paths }),
      method: 'DELETE',
    })
  ).body?.cancel();
}
async function reconciliar() {
  const filas = await (await solicitar(rest + '/rpc/fotos_huerfanas', servicio, json({}))).json();
  const paths = filas.map((r: { ruta: string }) => r.ruta);
  await limpiar(paths);
  return paths.length;
}
async function cuerpo(req: Request) {
  exigir(req.headers.get('content-type')?.split(';')[0] === 'application/json' && req.body, 415);
  const reader = req.body.getReader();
  let size = 0;
  const partes: Uint8Array<ArrayBuffer>[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 520000) {
      await reader.cancel();
      throw new Fallo(413);
    }
    partes.push(value);
  }
  try {
    return JSON.parse(await new Blob(partes).text());
  } catch {
    throw new Fallo(400);
  }
}
// Presupuesto local por instancia. Las cuotas globales requieren vigilancia aparte.
const escrituras = new Map<string, { hasta: number; cantidad: number }>();
function limitar(usuario: string) {
  const ahora = Date.now();
  for (const [id, dato] of escrituras) if (dato.hasta <= ahora) escrituras.delete(id);
  const dato = escrituras.get(usuario) ?? { hasta: ahora + 60000, cantidad: 0 };
  exigir(dato.cantidad < 45 && (dato.cantidad > 0 || escrituras.size < 256), 429);
  dato.cantidad++;
  escrituras.set(usuario, dato);
}
export async function procesar(req: Request) {
  try {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras });
    if (req.headers.has('origin')) exigir(req.headers.get('origin') === origen, 403);
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      const num = q.get('foto');
      exigir(num === '1' || num === '2');
      exigir(
        (!q.has('tabla') || q.get('tabla') === 'directorio') &&
          /^[1-9]\d{0,9}$/.test(q.get('v') ?? ''),
      );
      const r = await leer(q.get('id') ?? '', sesion(req), q.get('tabla') === 'directorio');
      const ruta = r['foto' + num];
      exigir(ruta && String(r.version) === q.get('v'), 404);
      // Siempre consultar RLS y versión antes de revalidar. Un 304 también
      // cuenta como invocación, pero evita leer el cuerpo desde Storage.
      const headers = new Headers(cabeceras);
      if (!req.headers.has('authorization') && r.publicado === true) {
        const huella = Array.from(
          new Uint8Array(
            await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ruta + ':' + r.version)),
          ),
          (n) => n.toString(16).padStart(2, '0'),
        ).join('');
        const etiqueta = '"' + huella + '"';
        headers.set('ETag', etiqueta);
        headers.set('Cache-Control', 'private, no-cache, max-age=0, must-revalidate');
        headers.set('Vary', 'Authorization, Origin');
        if (req.headers.get('if-none-match') === etiqueta)
          return new Response(null, { status: 304, headers });
      }
      headers.set('Content-Type', 'image/webp');
      const res = await solicitar(
        storage + '/object/authenticated/' + bucket + '/' + ruta,
        servicio,
      );
      return new Response(res.body, { headers });
    }
    exigir(req.method === 'POST', 405);
    exigir(Number(req.headers.get('content-length')) <= 520000, 413);
    const cuenta = sesion(req);
    exigir(cuenta, 401);
    limitar(await editor(cuenta));
    const op = await cuerpo(req);
    exigir(op && typeof op === 'object');
    if (op.accion === 'limpiar') {
      return salida(200, { retiradas: await reconciliar() });
    }
    exigir(op.accion === 'guardar' || op.accion === 'eliminar');
    exigir(op.tabla === undefined || op.tabla === 'directorio');
    const dir = op.tabla === 'directorio';
    const original = op.id === undefined ? null : await leer(op.id, cuenta, dir);
    if (original) exigir(original.version === op.version, 409);
    const id = original?.id ?? crypto.randomUUID();
    const conservar = op.conservar === true;
    exigir(
      !conservar ||
        (original?.foto1 &&
          op.accion === 'guardar' &&
          op.ficha?.foto1 === null &&
          (dir || op.ficha?.foto2 === null)),
    );
    const anteriores = conservar ? [] : [original?.foto1, original?.foto2].filter(Boolean);
    const consulta =
      rest +
      (dir ? '/directorio' : '/coberturas') +
      (original ? '?id=eq.' + id + '&version=eq.' + original.version : '');
    const eliminar = op.accion === 'eliminar';
    exigir(!eliminar || original);
    const nuevas: string[] = [];
    let datos;
    if (!eliminar) {
      const f = op.ficha;
      const campos = dir
        ? [
            'clase',
            'nombre',
            'descripcion',
            'dias',
            'inicio',
            'fin',
            'enlace',
            'publicado',
            'foto1',
          ]
        : ['titulo', 'fecha', 'lugar', 'descripcion', 'video', 'publicado', 'foto1', 'foto2'];
      exigir(
        f && Object.keys(f).length === campos.length && campos.every((k) => Object.hasOwn(f, k)),
      );
      exigir(typeof f.publicado === 'boolean');
      const texto = (v: unknown, max: number) =>
        typeof v === 'string' &&
        v.trim() &&
        Array.from(v).length <= max &&
        !/[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
      if (dir) {
        exigir(
          ['programa', 'persona', 'patrocinador'].includes(f.clase) &&
            (!original || f.clase === original.clase),
        );
        exigir(texto(f.nombre, 100) && texto(f.descripcion, 800));
        exigir(
          Array.isArray(f.dias) &&
            f.dias.length <= 7 &&
            new Set(f.dias).size === f.dias.length &&
            f.dias.every(
              (d: unknown) => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d < 7,
            ),
        );
        exigir(
          f.clase === 'programa'
            ? f.dias.length &&
                [f.inicio, f.fin].every(
                  (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
                ) &&
                f.inicio !== f.fin
            : !f.dias.length && f.inicio === null && f.fin === null,
        );
        exigir(
          f.enlace === null ||
            (f.clase === 'patrocinador' &&
              texto(f.enlace, 512) &&
              /^https:\/\/([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(\/[A-Za-z0-9_./?&=%#~-]*)?$/.test(
                f.enlace,
              )),
        );
        if (original) delete f.clase;
      } else {
        exigir(texto(f.titulo, 120) && texto(f.lugar, 140) && texto(f.descripcion, 3000));
        exigir(
          typeof f.video === 'string' &&
            /^[\w-]{11}$/.test(f.video) &&
            typeof f.fecha === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(f.fecha) &&
            f.fecha >= '1900-01-01' &&
            f.fecha <= '2100-12-31' &&
            Number.isFinite(Date.parse(f.fecha)) &&
            new Date(f.fecha).toISOString().slice(0, 10) === f.fecha,
        );
        exigir(f.foto2 === null || f.foto1 !== null);
      }
      const carpeta = id + '/' + crypto.randomUUID().replaceAll('-', '') + '/';
      const imagenes = [];
      for (const valor of dir ? [f.foto1] : [f.foto1, f.foto2])
        if (valor !== null) imagenes.push(await foto(valor));
      try {
        for (const [i, b] of imagenes.entries()) {
          const path = carpeta + (i + 1) + '.webp';
          const res = await solicitar(storage + '/object/' + bucket + '/' + path, servicio, {
            method: 'POST',
            body: b,
            headers: { 'Content-Type': 'image/webp', 'cache-control': 'max-age=0' },
          });
          nuevas.push(path);
          await res.body?.cancel();
        }
      } catch (e) {
        await limpiar(nuevas).catch(() => {});
        throw e;
      }
      datos = {
        ...f,
        foto1: conservar ? original.foto1 : (nuevas[0] ?? null),
        ...(dir ? {} : { foto2: conservar ? original.foto2 : (nuevas[1] ?? null) }),
        ...(original ? {} : { id }),
      };
    }
    try {
      // Revalidar el permiso tras procesar las imágenes. Nunca confiar en el UUID enviado por el formulario.
      await editor(cuenta);
      const res = await solicitar(consulta, servicio, {
        method: eliminar ? 'DELETE' : original ? 'PATCH' : 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(datos),
      });
      const rows = await res.json();
      exigir(rows.length === 1, 409);
      let pendiente = false;
      try {
        await limpiar(anteriores);
        if (eliminar) await reconciliar();
      } catch {
        pendiente = true;
      }
      return salida(200, { registro: rows[0], pendiente });
    } catch (e) {
      // Una respuesta incierta podría corresponder a un commit confirmado. Reconciliar después.
      if (e instanceof Fallo && e.estado < 500) await limpiar(nuevas).catch(() => {});
      throw e;
    }
  } catch (e) {
    if (e instanceof Fallo && e.motivo) return salida(e.estado, { motivo: e.motivo });
    return salida(e instanceof Fallo ? e.estado : 503);
  }
}
Deno.serve(local ? { hostname: '127.0.0.1', port: 15435 } : {}, procesar);
