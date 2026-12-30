-- Ejecutar al terminar cada etapa o inmediatamente ante un error. Repetible.
begin;
set local lock_timeout='3s';
set local search_path=pg_catalog;
do $pausa$
declare estado zh_privado.prueba_f6%rowtype;
begin
 select * into strict estado from zh_privado.prueba_f6 for update;
 if estado.prueba=estado.titular then raise exception 'DETENER. Identidad incompatible'; end if;
 delete from zh_privado.administradores where usuario=estado.prueba and usuario<>estado.titular;
 update zh_privado.prueba_f6 set pausada=true,hasta=clock_timestamp() where unico is true and prueba=estado.prueba and titular=estado.titular returning unico into strict estado.unico;
end $pausa$;
commit;
select 'QA_SIN_PERMISO' as resultado,
 (select count(*) from zh_privado.administradores where usuario=titular and exigir_mfa) as titular,
 (select count(*) from zh_privado.administradores where usuario=prueba) as permisos_qa,
 (select count(*) from auth.sessions where user_id=prueba) as sesiones_qa,
 (select count(*) from public.coberturas where id=ficha and not publicado) as borradores_qa,
 (select count(*) from storage.objects where bucket_id='zh-coberturas') as objetos
from zh_privado.prueba_f6;
