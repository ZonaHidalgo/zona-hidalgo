-- SQL Editor, ejecutar completo después de QA_CERRADA y antes de activar al titular.
-- No necesita credenciales, permisos nuevos ni datos del cliente.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
set local search_path=pg_catalog;
do $ensayo$
declare
 k text;
 clave uuid;
 encontrado uuid;
 nombre_qa text;
 completado boolean:=false;
 antes jsonb;
 despues jsonb;
begin
 if to_regclass('zh_privado.prueba_f6') is not null
    or to_regprocedure('zh_privado.limitar_f6()') is not null
    or (select count(*) from auth.users)<>1
    or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores a join auth.users u on a.usuario=u.id
                  where a.exigir_mfa and u.last_sign_in_at is null)
    or exists(select from auth.sessions)
    or exists(select from auth.mfa_factors)
    or not exists(select from storage.buckets where id='zh-coberturas' and not public)
    or exists(select from storage.objects where bucket_id='zh-coberturas')
    or exists(select from public.coberturas)
 then raise exception 'DETENER. Se requiere QA cerrada y titular pendiente'; end if;

 lock table public.cartelera, public.directorio, public.contacto in share row exclusive mode;
 if (select count(*) from public.contacto)<>1
    or (select count(*) from pg_class where relrowsecurity and oid in
       ('public.cartelera'::regclass,'public.directorio'::regclass,'public.contacto'::regclass))<>3
    or exists(select from pg_rewrite where ev_class in ('public.cartelera'::regclass,'public.directorio'::regclass))
    or exists(select from pg_trigger where not tgisinternal and tgrelid in
       ('public.cartelera'::regclass,'public.directorio'::regclass,'public.contacto'::regclass)
       and (tgname<>'revision' or tgenabled<>'O' or tgfoid<>case tgrelid
         when 'public.cartelera'::regclass then 'zh_privado.revision_cartelera()'::regprocedure
         when 'public.directorio'::regclass then 'zh_privado.revision_directorio()'::regprocedure
         else 'zh_privado.version_contacto()'::regprocedure end))
    or (select count(*) from pg_trigger where not tgisinternal and tgrelid in
       ('public.cartelera'::regclass,'public.directorio'::regclass,'public.contacto'::regclass))<>3
 then raise exception 'DETENER. Revisar esquema, reglas, RLS o disparadores'; end if;

 select jsonb_build_array((select jsonb_agg(c order by id) from public.cartelera c),
    (select jsonb_agg(d order by id) from public.directorio d),
    (select to_jsonb(t) from public.contacto t)) into antes;
 begin
   foreach k in array array['agenda','video','programa','persona','patrocinador'] loop
     nombre_qa:='Ensayo '||k||' '||gen_random_uuid();
     if k in ('agenda','video') then
       insert into public.cartelera(tipo,titulo,inicio,lugar,video,publicado)
       values(k,nombre_qa,case when k='agenda' then timestamp '2030-04-05 12:30' end,
         case when k='agenda' then 'Sala de ensayo' end,case when k='video' then 'QA000000001' end,false)
       returning id into strict clave;
       update public.cartelera set titulo=nombre_qa||' editado'
         where id=clave and tipo=k and not publicado and version=1 and titulo=nombre_qa
         returning id into strict encontrado;
       delete from public.cartelera where id=clave and tipo=k and not publicado and version=2
         and titulo=nombre_qa||' editado' returning id into strict encontrado;
       if exists(select from public.cartelera where id=clave) then raise exception 'Fallo de baja'; end if;
     else
       insert into public.directorio(clase,nombre,descripcion,dias,inicio,fin,enlace,publicado)
       values(k,nombre_qa,'Ensayo transaccional',case when k='programa' then '{1}' else '{}' end::smallint[],
         case when k='programa' then '10:00' end,case when k='programa' then '10:30' end,
         case when k='patrocinador' then 'https://example.invalid/' end,false)
       returning id into strict clave;
       update public.directorio set descripcion='Edición controlada'
         where id=clave and clase=k and not publicado and version=1 and nombre=nombre_qa and origen is null
         returning id into strict encontrado;
       delete from public.directorio where id=clave and clase=k and not publicado and version=2
         and nombre=nombre_qa and descripcion='Edición controlada' and origen is null
         returning id into strict encontrado;
       if exists(select from public.directorio where id=clave) then raise exception 'Fallo de baja'; end if;
     end if;
   end loop;

   -- Contacto se publica al guardar. Nunca ejecutar DML sobre su fila real.
   create temp table ensayo_contacto (like public.contacto including defaults including constraints including indexes) on commit drop;
   create trigger revision before update on pg_temp.ensayo_contacto
       for each row execute function zh_privado.version_contacto();
   insert into pg_temp.ensayo_contacto(telefono,whatsapp,correo,youtube)
     values('15550100000','15550100000','qa@example.invalid','https://www.youtube.com/@Ensayo');
   update pg_temp.ensayo_contacto set correo='edicion@example.invalid' where id is true and version=1;
   if not exists(select from pg_temp.ensayo_contacto where version=2 and correo='edicion@example.invalid')
     then raise exception 'Fallo de edición de contacto'; end if;
   begin
     update pg_temp.ensayo_contacto set correo='invalido' where id is true and version=2;
     raise exception 'Correo inválido aceptado';
   exception when check_violation then null;
   end;
   completado:=true;
   raise exception using errcode='ZX006',message='Revertir ensayo completo';
 exception when sqlstate 'ZX006' then
   if not completado then raise; end if;
 end;
 select jsonb_build_array((select jsonb_agg(c order by id) from public.cartelera c),
    (select jsonb_agg(d order by id) from public.directorio d),
    (select to_jsonb(t) from public.contacto t)) into despues;
 if antes is distinct from despues or to_regclass('pg_temp.ensayo_contacto') is not null
 then raise exception 'DETENER. Reversión incompleta'; end if;
 perform set_config('zhc.resultado','CINCO_BORRADORES_Y_CONTACTO_AISLADO_OK',true);
end $ensayo$;
select nullif(current_setting('zhc.resultado',true),'') as resultado;
rollback;
