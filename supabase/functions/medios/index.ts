import decode from './codec.js';

const base = Deno.env.get('SUPABASE_URL')!;
const local = base === 'http://127.0.0.1:15431';
const rest = local ? base : base + '/rest/v1';
const storage = local ? 'http://127.0.0.1:15434' : base + '/storage/v1';
const auth = local ? 'http://127.0.0.1:15432' : base + '/auth/v1';
const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
const servicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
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
  constructor(readonly estado: number) {
    super();
  }
}
function exigir(ok: unknown, estado = 400): asserts ok {
  if (!ok) throw new Fallo(estado);
}
const json = (valor: unknown) => ({ method: 'POST', body: JSON.stringify(valor) });
async function solicitar(url: string, token: string, op: RequestInit = {}) {
  const res = await fetch(url, {
    ...op,
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    headers: {
      'Content-Type': 'application/json',
      apikey: token === servicio ? servicio : anon,
      Authorization: 'Bearer ' + token,
      ...op.headers,
    },
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Fallo(
      [400, 401, 403, 404, 409, 413, 422, 429].includes(res.status) ? res.status : 503,
    );
  }
  return res;
}
async function editor(token: string) {
  exigir(token !== anon && token !== servicio, 401);
  const usuario = await (await solicitar(auth + '/user', token)).json();
  exigir(usuario?.id, 401);
  const puede = await (await solicitar(rest + '/rpc/es_editor', token, json({}))).json();
  exigir(puede === true, 403);
  return usuario.id as string;
}
async function leer(id: string, token: string, dir: boolean) {
  exigir(typeof id === 'string' && uuid.test(id));
  const filas = await (
    await solicitar(
      rest +
        (dir ? '/directorio' : '/coberturas') +
        '?id=eq.' +
        id +
        '&select=id,foto1,version,publicado,' +
        (dir ? 'clase' : 'foto2'),
      token,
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
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? anon;
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      const num = q.get('foto');
      exigir(num === '1' || num === '2');
      exigir(
        (!q.has('tabla') || q.get('tabla') === 'directorio') &&
          /^[1-9]\d{0,9}$/.test(q.get('v') ?? ''),
      );
      const r = await leer(q.get('id') ?? '', token, q.get('tabla') === 'directorio');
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
    limitar(await editor(token));
    const op = await cuerpo(req);
    exigir(op && typeof op === 'object');
    if (op.accion === 'limpiar') {
      return salida(200, { retiradas: await reconciliar() });
    }
    exigir(op.accion === 'guardar' || op.accion === 'eliminar');
    exigir(op.tabla === undefined || op.tabla === 'directorio');
    const dir = op.tabla === 'directorio';
    const original = op.id === undefined ? null : await leer(op.id, token, dir);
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
        typeof v === 'string' && v.trim() && v.length <= max && !/[<>]/.test(v);
      if (dir) {
        exigir(
          ['programa', 'persona', 'patrocinador'].includes(f.clase) &&
            (!original || f.clase === original.clase),
        );
        exigir(texto(f.nombre, 100) && texto(f.descripcion, 800));
        exigir(
          Array.isArray(f.dias) &&
            f.dias.length <= 7 &&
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
            (f.clase === 'patrocinador' && texto(f.enlace, 512) && f.enlace.startsWith('https://')),
        );
        if (original) delete f.clase;
      } else {
        exigir(texto(f.titulo, 120) && texto(f.lugar, 140) && texto(f.descripcion, 3000));
        exigir(
          typeof f.video === 'string' &&
            /^[\w-]{11}$/.test(f.video) &&
            typeof f.fecha === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(f.fecha),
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
      await editor(token);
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
    return salida(e instanceof Fallo ? e.estado : 503);
  }
}
Deno.serve(local ? { hostname: '127.0.0.1', port: 15435 } : {}, procesar);
