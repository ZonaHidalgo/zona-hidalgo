// Generador local de archivos, sin conexión al proyecto ni a la API de gestión.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { strict as assert } from 'node:assert';

const solo = process.argv[2] === '--imprimir' ? process.argv[3] : null;
if (process.argv[2] === '--imprimir')
  assert(solo === '03-verificar.sql' || solo === '04-vincular-titular.sql');
const dir = resolve(process.argv[2] || 'dist-panel-local');
const huella = process.env.ZH_HUELLA_AJUSTES;
assert(/^[a-f0-9]{64}$/.test(huella), 'Se requiere la huella comprobada de chat_settings');
const leer = (n) =>
  readFileSync(new URL(n, import.meta.url), 'utf8')
    .replaceAll('\r\n', '\n')
    .replaceAll('__HUELLA__', huella)
    .trim();
const original = execFileSync(
  process.execPath,
  [fileURLToPath(new URL('../lote.mjs', import.meta.url))],
  { encoding: 'utf8' },
);
const dentro = leer('../verificar.sql').split('begin read only;')[1].split('rollback;')[0];
assert(original.includes(dentro) && dentro.includes('do $$'));
const comprobar = dentro.slice(dentro.indexOf('do $$')) + '\n' + leer('controles.sql');
const inicio =
  "begin;\nset local lock_timeout='3s';\nset local statement_timeout='20s';\nset local timezone='UTC';";
const cierre = "notify pgrst,'reload schema';\ncommit;";
const ruta = 'set local search_path=public,pg_catalog,extensions;';
const lote =
  original
    .slice(0, original.indexOf(dentro))
    .replace("set local timezone='UTC';", "set local timezone='UTC';\n" + ruta)
    .replace('do $$ begin', () => leer('previo.sql') + '\ndo $$ begin') + comprobar;
assert(
  lote.includes('$previo$') &&
    lote.includes('segundo_factor_obligatorio') &&
    lote.includes('202612160006_mfa.sql'),
);
const estado = `select 'SQL_VERIFICADO' as resultado,
 (select count(*) from zh_privado.administradores) as administradores,
 (select count(*) from zh_privado.administradores a where exists
   (select from auth.mfa_factors f where f.user_id=a.usuario and f.status='verified' and f.factor_type='totp')) as con_totp,
 (select count(*) from pg_publication_tables where pubname='supabase_realtime' and tablename in ('chat_settings','chat_messages')) as chat_realtime,
 (select public from storage.buckets where id='zh-coberturas') as bucket_publico;`;
const cabecera = inicio + '\n' + ruta;
const archivos = {
  '01-ensayar.sql':
    lote +
    "\nrollback;\nselect 'ENSAYO_OK' as resultado, to_regnamespace('zh_privado') is null as sin_instalar;",
  '02-aplicar.sql': lote + '\n' + cierre + '\n' + estado,
  '03-verificar.sql':
    cabecera.replace('begin;', 'begin read only;') + '\n' + comprobar + '\ncommit;\n' + estado,
  '04-vincular-titular.sql': [cabecera, comprobar, leer('propietario.sql'), 'commit;', estado].join(
    '\n',
  ),
  'Emergencia/pausar.sql': [
    cabecera,
    leer('pausa.sql'),
    cierre,
    "select 'PAUSA_OK' as resultado;",
  ].join('\n'),
  'Emergencia/reanudar.sql': [cabecera, leer('reanudar.sql'), comprobar, cierre, estado].join('\n'),
};
if (!solo) mkdirSync(join(dir, 'Emergencia'), { recursive: true });
for (const [nombre, contenido] of Object.entries(archivos)) {
  assert(!/^\s*\\/m.test(contenido) && !contenido.includes('__HUELLA__'));
  assert.equal(contenido.match(/^begin(?: read only)?;/gm)?.length, 1);
  assert.equal(contenido.match(/^(?:rollback|commit);/gm)?.length, 1);
  if (nombre.startsWith('01') || nombre.startsWith('02')) {
    assert.equal(contenido.match(/^-- supabase\/migrations\//gm)?.length, 6);
    assert(contenido.includes('do $$ begin') && contenido.includes('end $$;'));
  }
  const advertencia = nombre.startsWith('01')
    ? 'ENSAYO. Termina en ROLLBACK.'
    : nombre.startsWith('03')
      ? 'SOLO LECTURA.'
      : 'CAMBIOS PERSISTENTES. Revisar la guía antes de continuar.';
  if (solo && nombre !== solo) continue;
  const archivo =
    '-- Zona Hidalgo Radio | ' +
    nombre +
    ' | ' +
    advertencia +
    '\n-- Proyecto xqakbslqwrujbiezzvqm. Ejecutar el archivo completo, sin seleccionar fragmentos.\n' +
    contenido +
    '\n';
  if (solo) process.stdout.write(archivo);
  else writeFileSync(join(dir, nombre), archivo);
}
