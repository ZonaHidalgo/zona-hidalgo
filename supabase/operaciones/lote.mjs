// Solo genera SQL. Sin conexiones ni credenciales. La salida predeterminada revierte todo.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const carpeta = new URL('../migrations/', import.meta.url);
// Una copia de Windows previa a .gitattributes puede conservar CRLF tras git pull.
// Comprobar la huella del texto LF que se incorpora, sin reescribir la copia.
const leer = (n) => readFileSync(new URL(n, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const hashes = leer('migraciones.sha256').trim().split('\n');
assert.equal(hashes.length, 6);
assert.equal(readdirSync(carpeta).filter((n) => n.endsWith('.sql')).length, 6);
const migraciones = hashes.map((linea, i) => {
  const [hash, ruta] = linea.split('  ');
  assert(ruta.startsWith('supabase/migrations/20261216000' + (i + 1) + '_'));
  const original = leer('../migrations/' + ruta.split('/').at(-1));
  assert.equal(createHash('sha256').update(original).digest('hex'), hash);
  assert(original.trim().startsWith('begin;') && original.trim().endsWith('commit;'));
  return '-- ' + ruta + '\n' + original.trim().slice(6, -7);
});
const cierre = leer('desactivar-chat.sql')
  .split('\\if :respaldo_verificado\n')[1]
  .split('  commit;')[0];
assert(cierre.startsWith('  lock table') && cierre.includes('alter publication'));
const verificar = leer('verificar.sql').split('begin read only;')[1].split('rollback;')[0];
assert(verificar.includes('raise exception'));
const huella = process.env.ZH_HUELLA_AJUSTES;
assert(/^[a-f0-9]{64}$/.test(huella), 'Falta huella de los ajustes respaldados');
const confirmar = process.argv[2] === '--respaldo-restaurado';
const lote = [
  'begin;',
  "set local lock_timeout='3s';",
  "set local statement_timeout='20s';",
  "set local timezone='UTC';",
  'lock table public.chat_messages,public.chat_settings in access exclusive mode nowait;',
  `do $$ begin
   if exists(select from public.chat_messages) or exists(select from auth.users)
      or exists(select from storage.objects) or exists(select from storage.buckets)
      or exists(select from pg_class where relnamespace='public'::regnamespace and relkind in ('r','v','m','p','f') and relname not in ('chat_settings','chat_messages'))
      or exists(select from pg_proc where pronamespace='public'::regnamespace)
      or (select encode(sha256(convert_to(jsonb_agg(to_jsonb(s) order by id)::text,'UTF8')),'hex') from public.chat_settings s) is distinct from '${huella}'
      or exists(select from public.chat_settings where is_active)
      or (select count(*) from pg_policies where schemaname='public')<>3
      or (select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('chat_settings','chat_messages'))<>2
   then raise exception 'Estado distinto del respaldo. Detener e inventariar de nuevo'; end if;
  end $$;`,
  cierre,
  ...migraciones,
  leer('mfa-obligatorio.sql'),
  verificar,
  "notify pgrst,'reload schema';",
  confirmar ? 'commit;' : 'rollback;',
].join('\n');
assert.equal(lote.match(/^begin;/gm)?.length, 1);
assert.equal(lote.match(/^(?:commit|rollback);/gm)?.length, 1);
process.stdout.write(lote + '\n');
