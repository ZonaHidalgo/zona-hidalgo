// Preparación local. Nunca conecta a Supabase. Usar una carpeta privada fuera del repositorio.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, realpathSync, lstatSync } from 'node:fs';
import { join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const hash = (b, algoritmo = 'sha256') => createHash(algoritmo).update(b).digest('hex');
const repo = fileURLToPath(new URL('../../', import.meta.url));
const sql = (n) => readFileSync(join(repo, 'supabase/operaciones/qa', n + '.sql'), 'utf8');
export function verificar(dir, uid) {
  const ruta = realpathSync(dir);
  const rel = relative(repo, ruta);
  assert(isAbsolute(rel) || /^\.\.([/\\]|$)/.test(rel));
  function leer(n) {
    const path = join(ruta, n);
    const st = lstatSync(path);
    assert(st.isFile() && st.size <= 200000);
    return readFileSync(path);
  }
  const valor = leer('copia.txt').toString().trim();
  assert(/^[a-f0-9]{64}\.[A-Za-z0-9+/]+=*$/.test(valor));
  const datos = Buffer.from(valor.slice(65), 'base64');
  const huella = hash(datos);
  assert(huella === valor.slice(0, 64));
  const { uid: prueba, objetos, ficha } = JSON.parse(datos);
  assert(/^[a-f0-9-]{36}$/.test(prueba) && prueba === uid && objetos.length === 2);
  assert(ficha.titulo === 'QA-F6' && ficha.publicado === false && ficha.fotos === 2);
  const archivos = objetos.map((obj, i) => {
    const nombre = i + 1 + '.webp';
    assert(obj.ruta === ficha['foto' + (i + 1)] && obj.ruta.startsWith(ficha.id + '/'));
    assert(
      /^[a-f0-9-]{36}\/[a-f0-9]{32}\/[12]\.webp$/.test(obj.ruta) && obj.ruta.endsWith('/' + nombre),
    );
    const b = leer(nombre);
    assert(b.length === Number(obj.bytes) && b.length <= 184320 && b.length > 20);
    assert(b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP');
    assert(b.readUInt32LE(4) === b.length - 8);
    // Solo comparar ETag de objeto simple. No asumir que un ETag multipart sea MD5.
    const etag = obj.etag?.replace(/^"|"$/g, '');
    assert(/^[a-f0-9]{32}$/.test(etag) && hash(b, 'md5') === etag);
    return { nombre, sha256: hash(b) };
  });
  const consulta = sql('copia-b').trim().replace(/;$/, '');
  const marca = 'do $limpieza$';
  const base = sql('03-autorizar-limpieza');
  assert(base.includes(marca));
  const guardia = `lock table zh_privado.prueba_f6, zh_privado.administradores, public.coberturas in share row exclusive mode;
do $control$
begin
 if (select left(copia_qa,64) from (
${consulta}
 ) lote) is distinct from '${huella}' then
   raise exception 'DETENER. La copia y el estado actual no coinciden';
 end if;
end $control$;
`;
  return {
    archivos,
    huella,
    apertura: base.replace(marca, () => guardia + marca),
  };
}
if (import.meta.main) {
  try {
    const [dir, uid] = process.argv.slice(2);
    const { apertura, ...manifest } = verificar(dir, uid);
    const guardar = (n, s) => writeFileSync(join(dir, n), s, { flag: 'wx', mode: 0o600 });
    guardar('manifest.json', JSON.stringify(manifest, null, 2));
    guardar('03-verificado.sql', apertura);
    console.log('COPIA_QA_OK. Apertura preparada en 03-verificado.sql. No se ha ejecutado.');
  } catch {
    console.error(
      'DETENER. Comprueba carpeta privada nueva, UID de pruebas, copia completa y ambos WebP originales con ETag simple. No abras la ventana.',
    );
    process.exitCode = 1;
  }
}
