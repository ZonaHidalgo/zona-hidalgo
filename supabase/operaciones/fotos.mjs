// Uso exclusivo del operador en una carpeta nueva y privada, fuera de Git.
// El inventario proviene de respaldo-editorial.sh. Nunca sobrescribir objetos.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
export async function fotos(dir, rutas, clave, modo, local = false) {
  assert(['copiar', 'restaurar'].includes(modo) && clave);
  const moderna = /^sb_secret_[A-Za-z0-9_-]{20,}$/.test(clave);
  assert(
    moderna || /^[\w-]+\.[\w-]+\.[\w-]+$/.test(clave),
    'Formato de acceso a Storage incorrecto',
  );
  const base = local
    ? 'http://127.0.0.1:15434'
    : 'https://xqakbslqwrujbiezzvqm.supabase.co/storage/v1';
  const bucket = 'zh-coberturas/';
  assert(rutas.length <= 690 && new Set(rutas).size === rutas.length);
  for (const ruta of rutas) assert(/^[a-f0-9-]{36}\/[a-f0-9]{32}\/[12]\.webp$/.test(ruta));
  async function objeto(ruta, body) {
    const r = await fetch(base + '/object/' + (body ? '' : 'authenticated/') + bucket + ruta, {
      method: body ? 'POST' : 'GET',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        apikey: clave,
        ...(moderna ? {} : { Authorization: 'Bearer ' + clave }),
        ...(body ? { 'Content-Type': 'image/webp', 'x-upsert': 'false' } : {}),
      },
    });
    if (!body && r.status === 404) return null;
    if (!body && r.status === 400 && String((await r.json()).statusCode) === '404') return null;
    assert(r.ok, 'Storage HTTP ' + r.status);
    if (body) return r.body?.cancel();
    const datos = Buffer.from(await r.arrayBuffer());
    assert(datos.length <= 184320 && datos.subarray(8, 12).toString() === 'WEBP');
    return datos;
  }
  const archivo = join(dir, 'manifest.json');
  if (modo === 'copiar') {
    await mkdir(dir, { mode: 0o700 });
    const manifest = [];
    for (const ruta of rutas) {
      const datos = await objeto(ruta);
      assert(datos);
      const sha = hash(datos);
      await writeFile(join(dir, hash(ruta) + '.webp'), datos, { mode: 0o600, flag: 'wx' });
      manifest.push({ ruta, sha });
    }
    await writeFile(archivo, JSON.stringify(manifest), { mode: 0o600, flag: 'wx' });
    return;
  }
  const lista = JSON.parse(await readFile(archivo, 'utf8'));
  assert.deepEqual(
    lista.map((f) => f.ruta),
    rutas,
  );
  const leer = async (f) => {
    const bytes = await readFile(join(dir, hash(f.ruta) + '.webp'));
    assert.equal(hash(bytes), f.sha, 'Copia dañada');
    return bytes;
  };
  for (const f of lista) await leer(f);
  for (const f of lista) {
    let datos = await objeto(f.ruta);
    if (!datos) {
      await objeto(f.ruta, await leer(f));
      datos = await objeto(f.ruta);
    }
    assert(datos && hash(datos) === f.sha, 'Objeto diferente. Revisar antes de continuar.');
  }
}
if (import.meta.main) {
  process.umask(0o077);
  const [, , modo] = process.argv;
  assert(
    modo === 'copiar' || (modo === 'restaurar' && process.env.RESTAURACION_AUTORIZADA === 'SI'),
  );
  const dir = join(process.env.DESTINO_PRIVADO, 'editorial');
  const rutas = (await readFile(join(dir, 'rutas.txt'), 'utf8')).split('\n').filter(Boolean);
  const acceso = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  await fotos(join(dir, 'fotos'), rutas, acceso, modo);
  console.log('Objetos verificados', rutas.length);
}
