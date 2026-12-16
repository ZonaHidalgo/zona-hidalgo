#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
export ZH_DB=$(openssl rand -hex 24) ZH_JWT=$(openssl rand -hex 32)
export COMPOSE_PROJECT_NAME=zh_prueba_$$
stack() { docker compose -f tests/seguridad/compose.yaml "$@"; }
sql() { stack exec -T db psql -Xq -v ON_ERROR_STOP=1 -U postgres "$@"; }
trap 'stack down -v' EXIT
stack up -d --wait db correo
sql <<SQL
create role gateway login noinherit password '$ZH_DB';
create role anon;
create role authenticated;
create role service_role;
grant anon,authenticated to gateway;
create schema auth;
grant usage on schema auth to authenticated;
create function auth.jwt() returns jsonb stable language sql as 'select current_setting(''request.jwt.claims'',true)::jsonb';
create function auth.uid() returns uuid stable language sql as 'select (auth.jwt()->>''sub'')::uuid';
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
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
stack up -d auth
for i in {1..30}; do curl -sf http://127.0.0.1:15432/health >/dev/null && break; sleep 1; done
sql < supabase/migrations/202612160001_coberturas.sql
stack exec -T db sh -ec 'printf "[local]\nuser=postgres\ndbname=postgres\n" >/tmp/servicio'
stack exec -T -e PGSERVICEFILE=/tmp/servicio -e PGSERVICE=local -e DESTINO_PRIVADO=/tmp db bash < supabase/operaciones/respaldo-chat.sh
stack exec -T db sh -ec 'createdb -U postgres copia; pg_restore -U postgres -d copia -e /tmp/chat-*/chat.dump'
test "$(sql -d copia -Atc 'select count(*) from chat_messages,chat_settings where is_active')" = 1
sql < supabase/operaciones/desactivar-chat.sql
test "$(sql -Atc 'select is_active from chat_settings')" = t
sql -v respaldo_verificado=true < supabase/operaciones/desactivar-chat.sql
test "$(sql -Atc "select count(*) from chat_messages,chat_settings where not is_active and not has_table_privilege('anon','chat_messages','INSERT') and not exists(select from pg_publication_tables where pubname='supabase_realtime')")" = 1
stack up -d api
for i in {1..30}; do curl -sf http://127.0.0.1:15431/ >/dev/null && break; sleep 1; done
if [[ -n "${ZH_UI:-}" ]]; then
  PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local npm run build
  node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4322 --ignore-lock &
  servidor=$!
  trap 'kill "$servidor" 2>/dev/null || true; stack down -v' EXIT
  for i in {1..30}; do curl -sf http://127.0.0.1:4322/zona-hidalgo/admin/ >/dev/null && break; sleep 1; done
  kill -0 "$servidor"
fi
node tests/seguridad/api.mjs
