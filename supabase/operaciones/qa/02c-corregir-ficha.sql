-- Ejecutar completo con QA pausada. Solo para revertir, cambiar false por true en revertir.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
set local search_path=pg_catalog;
lock table zh_privado.administradores, public.coberturas, zh_privado.prueba_f6
 in share row exclusive mode;
do $parche$
declare
 revertir constant boolean := false;
 f constant regprocedure := 'zh_privado.limitar_f6()'::regprocedure;
 estado zh_privado.prueba_f6%rowtype;
 anterior text;
 nuevo text;
 filtro constant text := ' where unico is true and prueba=estado.prueba and titular=estado.titular and ficha is null returning ficha into strict estado.ficha';
 patron text := 'update\s+zh_privado\.prueba_f6\s+set\s+ficha\s*=\s*new\.id';
begin
 select * into strict estado from zh_privado.prueba_f6 for update;
 if not estado.unico or not estado.pausada or estado.limpieza or estado.ficha is not null
    or exists(select from auth.sessions where user_id=estado.prueba)
    or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores where usuario=estado.titular and exigir_mfa)
    or exists(select from public.coberturas)
    or exists(select from storage.objects where bucket_id='zh-coberturas')
    or (select count(*) from pg_trigger where tgfoid=f and not tgisinternal
        and tgenabled='O' and tgname='zh_valida_f6' and tgtype=31 and tgrelid in
        ('public.coberturas'::regclass,'public.directorio'::regclass,
         'public.cartelera'::regclass,'public.contacto'::regclass))<>4
 then raise exception 'DETENER: estado QA inesperado'; end if;
 select prosrc into strict anterior from pg_proc
 where oid=f and prosecdef and proconfig=array['search_path=""']
 and prorettype='trigger'::regtype and prolang=(select oid from pg_language where lanname='plpgsql');
 if revertir then
   nuevo:=replace(anterior,filtro,'');
 else
   nuevo:=regexp_replace(anterior,'('||patron||')(\s*;)','\1'||filtro||'\2','i');
 end if;
 if nuevo=anterior or
    md5(regexp_replace(case when revertir then nuevo else anterior end,'[[:space:]]','','g'))
       <> 'a16eb142f450fe0679470c47289ab912'
 then raise exception 'DETENER: versión distinta o cambio ya aplicado'; end if;
 execute format('create or replace function zh_privado.limitar_f6() returns trigger language plpgsql security definer set search_path=%L as %L','',nuevo);
 if not exists(select from pg_proc where oid=f and prosrc=nuevo and prosecdef
               and proconfig=array['search_path=""'])
 then raise exception 'DETENER: verificación fallida'; end if;
end $parche$;
select case when position('returning ficha into strict estado.ficha' in prosrc)>0
 then 'FICHA_CORREGIDA' else 'FICHA_REVERTIDA' end as resultado,
 (select pausada from zh_privado.prueba_f6) as pausada
from pg_proc where oid='zh_privado.limitar_f6()'::regprocedure;
commit;
