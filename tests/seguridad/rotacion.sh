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
stack up -d auth
for i in {1..30}; do curl -sf http://127.0.0.1:15432/health >/dev/null && break; sleep 1; done
node tests/seguridad/rotacion.mjs
test "$(sql -Atc 'select count(*) from auth.sessions')" = 0
