-- SOLO con autorización expresa nueva para repetir A. Nunca ejecutar automáticamente.
-- La identidad debe cotejarse en Authentication. No iniciar si hay huérfanos.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
set local search_path=pg_catalog;
lock table zh_privado.administradores, public.coberturas in share row exclusive mode;
do $reanudar$
declare estado zh_privado.prueba_f6%rowtype;
begin
 select * into strict estado from zh_privado.prueba_f6 for update;
 if not estado.pausada or estado.limpieza or estado.ficha is not null
    or estado.prueba=estado.titular or estado.hasta>clock_timestamp()
    or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores where usuario=estado.titular and exigir_mfa)
    or (select count(*) from auth.users)<>2 or exists(select from auth.sessions)
    or not exists(select from auth.users where id=estado.prueba and email_confirmed_at is not null
      and role='authenticated' and not coalesce(is_anonymous,false) and deleted_at is null and banned_until is null)
    or not exists(select from auth.users where id=estado.titular and last_sign_in_at is null)
    or exists(select from auth.mfa_factors where user_id=estado.titular)
    or (select count(*) from auth.mfa_factors where user_id=estado.prueba and status='verified' and factor_type='totp')<>2
    or (select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='O'
      and tgfoid='zh_privado.limitar_f6()'::regprocedure and tgrelid in
      ('public.contacto'::regclass,'public.directorio'::regclass,'public.coberturas'::regclass,'public.cartelera'::regclass))<>4
    or exists(select from public.coberturas)
    or exists(select from storage.objects where bucket_id='zh-coberturas')
    or not exists(select from storage.buckets where id='zh-coberturas' and not public
      and file_size_limit=184320 and allowed_mime_types=array['image/webp'])
 then raise exception 'DETENER. No se cumple el estado de reanudación de A'; end if;
 update zh_privado.prueba_f6 set pausada=false,hasta=clock_timestamp()+interval '20 minutes' where unico is true and prueba=estado.prueba and titular=estado.titular returning unico into strict estado.unico;
 insert into zh_privado.administradores(usuario,exigir_mfa) values(estado.prueba,true);
end $reanudar$;
commit;
select 'QA_REANUDADA' as resultado,hasta as fin_escrituras from zh_privado.prueba_f6;
