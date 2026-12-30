#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
export ZH_DB=$(openssl rand -hex 24) ZH_JWT=$(openssl rand -hex 32)
export ZH_ANON=$(node tests/seguridad/firma.mjs anon) ZH_SERVICE=$(node tests/seguridad/firma.mjs service_role)
export COMPOSE_PROJECT_NAME=zh_prueba_$$
stack() { docker compose -f tests/seguridad/compose.yaml "$@"; }
sql() { stack exec -T db psql -Xq -v ON_ERROR_STOP=1 -U postgres "$@"; }
trap 'stack down -v' EXIT
stack up -d --wait db correo
sql <<SQL
create role gateway login noinherit password '$ZH_DB';
create role anon;
create role authenticated;
create role service_role bypassrls;
create role supabase_storage_admin;
create schema storage;
grant usage on schema storage to anon,authenticated,service_role;
grant all on schema storage to supabase_storage_admin;
alter default privileges in schema storage grant select,insert,update,delete on tables to anon,authenticated,service_role;
grant anon,authenticated,service_role to gateway;
create schema auth;
grant usage on schema auth to authenticated;
create function auth.jwt() returns jsonb stable language sql as 'select current_setting(''request.jwt.claims'',true)::jsonb';
create function auth.uid() returns uuid stable language sql as 'select (auth.jwt()->>''sub'')::uuid';
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
SQL
if [[ -n "${ZH_INTEGRACION:-}" ]]; then
  if [[ -n "${ZH_COPIA_LOCAL:-}" ]]; then
    # Únicamente el archivo local verificado, nunca restaurar contra un servidor externo.
    stack exec -T db pg_restore -U postgres --single-transaction --exit-on-error -d postgres < "$ZH_COPIA_LOCAL"
  else
    sql <<'SQL'
create table public.chat_messages(id uuid primary key default gen_random_uuid(), nickname text not null, message text not null, created_at timestamptz not null default now());
create table public.chat_settings(id uuid primary key default gen_random_uuid(), is_active boolean not null default false, updated_at timestamptz not null default now());
insert into public.chat_settings(is_active) values(false);
alter table public.chat_messages enable row level security;
alter table public.chat_settings enable row level security;
create policy "Anyone can send messages" on public.chat_messages for insert with check(true);
create policy "Anyone can view messages" on public.chat_messages for select using(true);
create policy "Anyone can view chat settings" on public.chat_settings for select using(true);
create publication supabase_realtime for table public.chat_messages,public.chat_settings;
SQL
  fi
else
sql <<'SQL'
create table chat_messages(id uuid primary key default gen_random_uuid(), nickname text, message text, created_at timestamptz default now());
create table chat_settings(id uuid primary key default gen_random_uuid(), is_active boolean, updated_at timestamptz default now());
insert into chat_settings(is_active) values(true);
insert into chat_messages(nickname,message) values('demo','prueba');
alter table chat_messages enable row level security;
alter table chat_settings enable row level security;
create policy "Anyone can send messages" on chat_messages for insert with check(true);
create policy "Anyone can view messages" on chat_messages for select using(true);
create policy "Anyone can view chat settings" on chat_settings for select using(true);
create publication supabase_realtime for table chat_messages,chat_settings;
SQL
fi
stack up -d auth
for i in {1..30}; do curl -sf http://127.0.0.1:15432/health >/dev/null && break; sleep 1; done
stack up -d storage
for i in {1..20}; do curl -sf http://127.0.0.1:15434/status >/dev/null && break; sleep 1; done
if ! curl -sf http://127.0.0.1:15434/status >/dev/null; then
 echo "Storage no respondió en el plazo previsto." >&2
 exit 1
fi
if [[ -n "${ZH_INTEGRACION:-}" ]];then
  set -o pipefail
  real=$(sql -Atc "select encode(sha256(convert_to(jsonb_agg(to_jsonb(s) order by id)::text,'UTF8')),'hex') from public.chat_settings s")
  export ZH_HUELLA_AJUSTES="${ZH_HUELLA_AJUSTES:-$real}"
  test "$real" = "$ZH_HUELLA_AJUSTES"
  if [[ "${ZH_PANEL_SQL:-}" == 1 ]]; then bash tests/seguridad/panel-sql.sh; exit 0; fi
  node supabase/operaciones/lote.mjs | sql >/dev/null
  test "$(sql -Atc "select to_regnamespace('zh_privado') is null and has_table_privilege('anon','chat_messages','INSERT')")" = t
  echo 'Ensayo atómico con rollback correcto.'
  node supabase/operaciones/lote.mjs --respaldo-restaurado | sql >/dev/null
  test "$(sql -Atc "select count(*) from public.chat_settings where not is_active")" = 1
  echo 'Seis migraciones, chat cerrado, fila intacta y MFA obligatorio en la pila local.'
else
# Ensayar el retroceso del lote completo antes del primer commit.
{
 echo 'begin;'
 sed -e '/^begin;$/d' -e '/^commit;$/d' supabase/migrations/*.sql
 echo 'rollback;'
} | sql
test "$(sql -Atc "select to_regnamespace('zh_privado') is null and to_regclass('public.coberturas') is null and not exists(select from storage.buckets where id='zh-coberturas')")" = t
echo 'Rollback del lote de migraciones comprobado.'
for migration in supabase/migrations/*.sql;do sql < "$migration";done
stack exec -T db sh -ec 'printf "[local]\nuser=postgres\ndbname=postgres\n" >/tmp/servicio'
stack exec -T -e PGSERVICEFILE=/tmp/servicio -e PGSERVICE=local -e DESTINO_PRIVADO=/tmp db bash < supabase/operaciones/respaldo-chat.sh
stack exec -T db sh -ec 'createdb -U postgres copia; pg_restore -U postgres -d copia -e /tmp/chat-*/chat.dump'
test "$(sql -d copia -Atc 'select count(*) from chat_messages,chat_settings where is_active')" = 1
sql < supabase/operaciones/desactivar-chat.sql
test "$(sql -Atc 'select is_active from chat_settings')" = t
sql -c 'create policy inesperada on chat_settings for select using(true)'
if sql -v respaldo_verificado=true < supabase/operaciones/desactivar-chat.sql 2>/dev/null; then exit 1; fi
test "$(sql -Atc 'select is_active from chat_settings')" = t
sql -c 'drop policy inesperada on chat_settings'
echo 'Chat restaurado y rechazo de política desconocida verificados.'
sql -v respaldo_verificado=true < supabase/operaciones/desactivar-chat.sql
test "$(sql -Atc "select count(*) from chat_messages,chat_settings where not is_active and not has_table_privilege('anon','chat_messages','INSERT') and not exists(select from pg_publication_tables where pubname='supabase_realtime')")" = 1
fi
sql < supabase/operaciones/verificar.sql > /dev/null
echo "Permisos, RLS, publicación y bucket verificados."
if [[ "${ZH_SAFEUPDATE:-}" == 1 ]]; then bash tests/seguridad/safeupdate.sh; fi
if [[ "${ZH_CIERRE:-}" == 1 ]]; then
  set -o pipefail
  test "${ZH_SAFEUPDATE:-}" = 1
  ensayo() {
    echo "load '/tmp/safeupdate';"
    cat supabase/operaciones/qa/05-ensayar-modulos.sql
  }
  qa=supabase/operaciones/qa
  sql < supabase/operaciones/mfa-obligatorio.sql
  sql -c "insert into auth.users(id,email,email_confirmed_at,role,created_at)
    values(gen_random_uuid(),'titular@example.invalid',now(),'authenticated',now());
    insert into zh_privado.administradores(usuario,exigir_mfa) select id,true from auth.users;
    insert into auth.users(id,email,email_confirmed_at,role,created_at)
    values(gen_random_uuid(),'prueba@example.invalid',now(),'authenticated',now());"
  idqa=$(sql -Atc "select id from auth.users where email='prueba@example.invalid'")
  sed "s/PEGAR_UID_NUEVO_DE_PRUEBAS/$idqa/" "$qa/01-abrir.sql" | sql
  if ensayo | sql 2>/dev/null; then exit 1; fi
  protegido() { { echo "load '/tmp/safeupdate';"; cat "$qa/$1.sql"; } | sql -At; }
  protegido 02-pausar | grep -Fx 'QA_SIN_PERMISO|1|0|0|0|0'
  if protegido 04-finalizar 2>/dev/null; then exit 1; fi
  sql -c "delete from auth.users where id='$idqa' and email='prueba@example.invalid'"
  if { echo 'begin; alter trigger zh_valida_f6 on public.cartelera rename to inesperado;';
       sed '/^begin;$/d' "$qa/04-finalizar.sql"; } | sql 2>/dev/null; then exit 1; fi
  protegido 04-finalizar | grep -Fx QA_CERRADA
  ensayo | sql -At | grep -Fx CINCO_BORRADORES_Y_CONTACTO_AISLADO_OK
  if ensayo | sed 's/QA000000001/corto/' | sql 2>/dev/null; then exit 1; fi
  test "$(sql -Atc 'select (select count(*) from public.cartelera)=0 and (select count(*) from public.directorio)=3 and (select version from public.contacto)=1')" = t
  echo 'Ensayo revertido, incluso al interrumpir con video inválido.'
  exit 0
fi
stack up -d api
for i in {1..30}; do curl -sf http://127.0.0.1:15431/ >/dev/null && break; sleep 1; done
if [[ "${ZH_TITULAR:-}" == 1 && "${ZH_REMOTO:-}" != 1 ]]; then
  [[ "$ZH_INTEGRACION" == 1 && -z "${ZH_COPIA_LOCAL:-}" ]]
  unset CODEX_PREVIEW_HOST
  node scripts/previa/compilar.mjs --local
  node tests/seguridad/titular.mjs
  exit 0
fi
node scripts/codec.mjs
base_prueba=http://127.0.0.1:15431
entrada=supabase/functions/medios/index.ts
if [[ "${ZH_REMOTO:-}" == 1 ]]; then
  [[ "$ZH_INTEGRACION" == 1 && "$ZH_TITULAR" == 1 && -z "${ZH_COPIA_LOCAL:-}" ]]
  base_prueba=https://aislado.invalid
  entrada=tests/seguridad/medios-temporal.mjs
fi
SUPABASE_PUBLISHABLE_KEYS='{}' SUPABASE_SECRET_KEYS='{}' SUPABASE_URL="$base_prueba" SUPABASE_ANON_KEY="$ZH_ANON" SUPABASE_SERVICE_ROLE_KEY="$ZH_SERVICE" deno run --allow-env=SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,SUPABASE_PUBLISHABLE_KEYS,SUPABASE_SECRET_KEYS --allow-net=127.0.0.1:15431,127.0.0.1:15432,127.0.0.1:15434,127.0.0.1:15435 "$entrada" &
medios=$!
trap 'kill "$medios" 2>/dev/null || true; stack down -v' EXIT
for i in {1..20}; do curl -sf -X OPTIONS http://127.0.0.1:15435 >/dev/null && break; sleep 1; done
if [[ "${ZH_REMOTO:-}" == 1 ]]; then
  unset CODEX_PREVIEW_HOST
  node tests/seguridad/titular.mjs
  exit 0
fi
if [[ "${ZH_PRUEBA_MEDIOS:-}" == 1 ]]; then
  [[ "${ZH_INTEGRACION:-}" == 1 ]]
  node tests/seguridad/autorizacion-medios.mjs
  exit 0
fi
if [[ "${ZH_FOTOS:-}" == 1 ]]; then
  [[ "$ZH_INTEGRACION" == 1 && -z "${ZH_COPIA_LOCAL:-}" ]]
  export ZH_VISTA=1 PUBLIC_SUPABASE_ANON_KEY="$ZH_ANON" PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local
  unset PUBLIC_VISTA_PRIVADA
  node tests/seguridad/prepublicacion.mjs
  exit 0
fi
if [[ -n "${ZH_UI:-}" ]]; then
  PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local npm run build
  node tests/seguridad/entrega.mjs
  if [[ -n "${ZH_VISTA:-}" ]];then
    node tests/seguridad/vista.mjs &
  else
    node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4322 --ignore-lock &
  fi
  servidor=$!
  trap 'kill "$medios" "$servidor" 2>/dev/null || true; stack down -v' EXIT
  for i in {1..30}; do curl -sf http://127.0.0.1:4322/zona-hidalgo/admin/ >/dev/null && break; sleep 1; done
  kill -0 "$servidor"
fi
if [[ -n "${ZH_INTEGRACION:-}" ]]; then
  if [[ -n "${ZH_VISTA:-}" ]];then wait "$servidor"; exit 0;fi
  node tests/seguridad/integracion.mjs
  node tests/seguridad/consumo.mjs
elif [[ -n "${ZH_CONTINUIDAD:-}" ]]; then
  node tests/seguridad/continuidad.mjs
elif [[ -n "${ZH_RESPALDO:-}" ]]; then
  node tests/seguridad/respaldo.mjs
elif [[ -n "${ZH_DIRECTORIO:-}" ]]; then
  node tests/seguridad/disponibilidad.mjs
  node tests/seguridad/directorio.mjs
elif [[ -n "${ZH_REVISION:-}" ]]; then
  node tests/seguridad/actualizacion.mjs
else
  node tests/seguridad/api.mjs
fi
