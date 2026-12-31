-- Solo tras revocar QA, verificar cero datos, y eliminar por Dashboard la cuenta QA autorizada.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog;
lock table zh_privado.administradores, public.coberturas, public.directorio,
 public.contacto, public.cartelera in share row exclusive mode;
do $cierre$
declare estado zh_privado.prueba_f6%rowtype;
begin
 select * into strict estado from zh_privado.prueba_f6 for update;
 if not estado.pausada or estado.prueba=estado.titular
    or (select count(*) from pg_trigger where tgname='zh_valida_f6' and not tgisinternal
        and tgenabled='O' and tgtype=31 and tgfoid='zh_privado.limitar_f6()'::regprocedure
        and tgrelid in ('public.coberturas'::regclass,'public.directorio'::regclass,
                        'public.cartelera'::regclass,'public.contacto'::regclass))<>4
    or not exists(select from storage.buckets where id='zh-coberturas' and not public)
    or exists(select from public.coberturas)
    or exists(select from storage.objects where bucket_id='zh-coberturas')
    or exists(select from auth.users where id=estado.prueba)
    or exists(select from auth.sessions where user_id=estado.prueba)
    or exists(select from auth.mfa_factors where user_id=estado.prueba)
    or (select count(*) from auth.users)<>1 or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores where usuario=estado.titular and exigir_mfa)
 then raise exception 'DETENER. Quedan datos o cuentas por verificar'; end if;
end $cierre$;
drop trigger zh_valida_f6 on public.coberturas;
drop trigger zh_valida_f6 on public.directorio;
drop trigger zh_valida_f6 on public.cartelera;
drop trigger zh_valida_f6 on public.contacto;
drop function zh_privado.limitar_f6();
drop table zh_privado.prueba_f6;
commit;
select 'QA_CERRADA' as resultado;
