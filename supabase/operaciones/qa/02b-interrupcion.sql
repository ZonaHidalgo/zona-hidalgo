-- Solo si se cancela la prueba y se necesita liberar la edición antes de la baja.
-- Ejecutar 02 primero. Conservar la cuenta y cualquier borrador para la Etapa B.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
set local search_path=pg_catalog;
lock table zh_privado.administradores in share row exclusive mode;
do $salida$
declare
  estado zh_privado.prueba_f6%rowtype;
  tabla regclass;
begin
  select * into strict estado from zh_privado.prueba_f6 for update;
  if not estado.pausada or estado.prueba=estado.titular
     or (select count(*) from zh_privado.administradores)<>1
     or not exists(select from zh_privado.administradores where usuario=estado.titular and exigir_mfa)
  then raise exception 'DETENER. Ejecutar 02 y verificar al titular'; end if;
  foreach tabla in array array['public.coberturas'::regclass,'public.directorio'::regclass,
       'public.cartelera'::regclass,'public.contacto'::regclass] loop
    execute format('lock table %s in share row exclusive mode',tabla);
    if not exists(select from pg_trigger where tgrelid=tabla and tgname='zh_valida_f6'
        and not tgisinternal and tgfoid='zh_privado.limitar_f6()'::regprocedure)
    then raise exception 'DETENER. Disparador temporal no reconocido'; end if;
    execute format('alter table %s disable trigger zh_valida_f6',tabla);
  end loop;
end $salida$;
commit;
select 'EDICION_LIBERADA' as resultado;
