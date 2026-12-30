-- SOLO tras aprobación separada para sustituir y borrar las fotos y la ficha QA-F6.
-- Rehabilita exclusivamente la misma identidad con MFA. No borra la cuenta.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog;
do $limpieza$
declare estado zh_privado.prueba_f6%rowtype;
begin
 select * into strict estado from zh_privado.prueba_f6 for update;
 if not estado.pausada or estado.limpieza or estado.prueba=estado.titular
    or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores where usuario=estado.titular and exigir_mfa)
    or (select count(*) from auth.users)<>2 or exists(select from auth.sessions)
    or (select count(*) from auth.mfa_factors where user_id=estado.prueba and status='verified' and factor_type='totp')<>2
    or (select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='O'
         and tgfoid='zh_privado.limitar_f6()'::regprocedure and tgrelid in
         ('public.contacto'::regclass,'public.directorio'::regclass,'public.coberturas'::regclass,'public.cartelera'::regclass))<>4
    or (select count(*) from public.coberturas)<>1
    or not exists(select from public.coberturas c where c.id=estado.ficha and not c.publicado
        and c.titulo='QA-F6' and c.fotos=2 and (select count(*) from storage.objects
        where bucket_id='zh-coberturas' and name in (c.foto1,c.foto2))=2)
    or (select count(*) from storage.objects where bucket_id='zh-coberturas')<>2
 then raise exception 'DETENER. Estado de limpieza no esperado'; end if;
 update zh_privado.prueba_f6 set pausada=false,limpieza=true,hasta=now()+interval '30 minutes' where unico is true and prueba=estado.prueba and titular=estado.titular returning unico into strict estado.unico;
 insert into zh_privado.administradores(usuario,exigir_mfa) values(estado.prueba,true);
end $limpieza$;
commit;
select 'QA_LIMPIEZA' as resultado,hasta as fin_escrituras from zh_privado.prueba_f6;
