#!/usr/bin/env bash
# PostgreSQL efímero sin red. Auth y Storage se representan solo con filas sintéticas.
set -euo pipefail
cd "$(dirname "$0")/../.."
qa=supabase/operaciones/qa
db=$(docker run -d --rm --pull=never --network none --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  postgres:17-alpine@sha256:af0fdbc877fc571fd90e131fc083cd84b6ab35e2123a34192592c016cffb8428)
trap 'docker stop -t 2 "$db" >/dev/null' EXIT
for i in {1..30}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
consulta() { docker exec -i "$db" psql -XqAt -v ON_ERROR_STOP=1 -U postgres "$@"; }
consulta <<'SQL'
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create schema storage;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text,created_at timestamptz,metadata jsonb);
alter table storage.objects enable row level security;
create function auth.jwt() returns jsonb language sql as 'select null::jsonb';
create function auth.uid() returns uuid language sql as 'select null::uuid';
create table auth.users(id uuid primary key default gen_random_uuid(),created_at timestamptz default now(),
 email text,email_confirmed_at timestamptz default now(),role text default 'authenticated',
 is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz,
 last_sign_in_at timestamptz,recovery_sent_at timestamptz);
create table auth.sessions(id uuid,user_id uuid,aal text,not_after timestamptz);
create table auth.mfa_factors(user_id uuid,status text,factor_type text);
SQL
for f in supabase/migrations/*.sql supabase/operaciones/mfa-obligatorio.sql; do consulta < "$f"; done
consulta <<'SQL'
insert into auth.users(email) values('titular@example.invalid');
insert into zh_privado.administradores(usuario) select id from auth.users;
insert into auth.users(email) values('qa@example.invalid');
SQL
uid=$(consulta -c "select id from auth.users where email='qa@example.invalid'")
abrir() { sed "s/PEGAR_UID_NUEVO_DE_PRUEBAS/$uid/" "$qa/01-abrir.sql"; }
salida() { consulta < "$qa/02b-interrupcion.sql"; }
# Simular pérdida de conexión justo antes del commit.
abrir | sed '/^commit;/,$d' | consulta
test "$(consulta -c "select to_regclass('zh_privado.prueba_f6') is null and count(*)=1 from zh_privado.administradores")" = t
abrir | consulta | grep -q QA_ABIERTA
if salida 2>/dev/null; then exit 1; fi
consulta <<'SQL'
insert into auth.sessions select gen_random_uuid(),id,'aal2',null from auth.users where email='qa@example.invalid';
with dato as (select gen_random_uuid() as id)
insert into public.coberturas(id,titulo,fecha,lugar,descripcion,video,foto1,foto2)
select id,'QA-F6',current_date,'Hidalgo','Interno','abcdefghijk',
 id::text||'/'||repeat('a',32)||'/1.webp',id::text||'/'||repeat('a',32)||'/2.webp' from dato;
insert into storage.objects(name,bucket_id) select unnest(array[foto1,foto2]),'zh-coberturas' from public.coberturas;
SQL
for i in 1 2; do consulta < "$qa/02-pausar.sql" | grep -q '^QA_SIN_PERMISO|1|0|1|1|2$'; done
# Probar B sin copias con el mismo borrador. Revertir también el caso positivo.
sinteticos() { sed "s/PEGAR_UID_QA/$1/" "$qa/03b-solo-sinteticos.sql"; }
rechazar() {
  if { echo "begin; $1"; sinteticos "$2" | sed '/^begin;$/d'; } | consulta 2>/dev/null; then exit 1; fi
}
consulta -c "insert into auth.mfa_factors select '$uid','verified','totp' from generate_series(1,2)"
rechazar '' "$uid"
consulta -c "delete from auth.sessions where user_id='$uid'"
rechazar '' "$(consulta -c 'select titular from zh_privado.prueba_f6')"
rechazar "delete from auth.mfa_factors where user_id='$uid'" "$uid"
rechazar "update storage.buckets set public=true where id='zh-coberturas'" "$uid"
rechazar "update storage.objects set name='otra' where name like '%/1.webp'" "$uid"
rechazar "alter trigger zh_valida_f6 on public.contacto rename to otro" "$uid"
rechazar "update zh_privado.prueba_f6 set ficha=gen_random_uuid() where unico" "$uid"
rechazar "update zh_privado.prueba_f6 set limpieza=true where unico" "$uid"
test "$(consulta -c 'select pausada and not limpieza and (select count(*) from zh_privado.administradores)=1 from zh_privado.prueba_f6')" = t
{
  sinteticos "$uid" | sed '/^commit;$/d'
  echo "delete from public.coberturas where id=(select ficha from zh_privado.prueba_f6) and titulo='QA-F6' and not publicado returning 'BAJA_OK'; rollback;"
} | consulta | grep -E '^QA_LIMPIEZA\||^BAJA_OK$' | cut -d'|' -f1 | diff - <(printf 'QA_LIMPIEZA\nBAJA_OK\n')
echo 'B sintética verificada con ocho rechazos y baja aislada revertida.'
# Un objeto ausente al final no debe causar una liberación parcial.
consulta -c 'alter trigger zh_valida_f6 on public.contacto rename to nombre_inesperado'
if salida 2>/dev/null; then exit 1; fi
test "$(consulta -c "select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='O'")" = 3
consulta -c 'alter trigger nombre_inesperado on public.contacto rename to zh_valida_f6'
for i in 1 2; do test "$(salida)" = EDICION_LIBERADA; done
test "$(consulta -c "select
 (select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='D')=4
 and not exists(select from pg_trigger where tgname='revision' and tgenabled<>'O')
 and not exists(select from pg_class where relname in ('contacto','directorio','coberturas','cartelera') and relnamespace='public'::regnamespace and not relrowsecurity)
 and (select count(*) from public.coberturas where not publicado)=1
 and (select count(*) from storage.objects)=2
 and (select count(*) from auth.users)=2
 and (select count(*) from zh_privado.administradores)=1
 and exists(select from zh_privado.administradores a join auth.users u on a.usuario=u.id where u.email='titular@example.invalid' and a.exigir_mfa)")" = t
consulta -c 'begin; update public.contacto set telefono=telefono; rollback;'
echo 'Interrupción, pausa, cierre parcial rechazado, salida repetible y conservación de datos verificados.'
