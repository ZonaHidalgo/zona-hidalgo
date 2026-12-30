-- Solo tras autorización específica. Sustituir el marcador por el UID nuevo de QA.
-- Congela otras ediciones hasta el cierre. No cambia Auth, es_editor ni las políticas.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
set local search_path=pg_catalog;
lock table zh_privado.administradores, public.coberturas, public.directorio,
 public.contacto, public.cartelera in share row exclusive mode;

create table zh_privado.prueba_f6 (
 unico boolean primary key default true check(unico),
 titular uuid not null, prueba uuid not null check(prueba<>titular),
 ficha uuid, hasta timestamptz not null, limpieza boolean not null default false,
 pausada boolean not null default false
);
alter table zh_privado.prueba_f6 enable row level security;
revoke all on zh_privado.prueba_f6 from public,anon,authenticated,service_role;
do $inicio$
declare
 qa constant uuid := 'PEGAR_UID_NUEVO_DE_PRUEBAS';
 original uuid;
begin
 select usuario into strict original from zh_privado.administradores;
 if qa=original or (select count(*) from auth.users)<>2
    or not exists(select from auth.users where id=qa and created_at>now()-interval '30 minutes'
       and email_confirmed_at is not null and email is not null and role='authenticated'
       and not coalesce(is_anonymous,false) and deleted_at is null and banned_until is null
       and last_sign_in_at is null and recovery_sent_at is null)
    or not exists(select from auth.users u join zh_privado.administradores a on a.usuario=u.id
       where a.exigir_mfa and u.id=original and u.last_sign_in_at is null and u.email_confirmed_at is not null)
    or exists(select from auth.sessions) or exists(select from auth.mfa_factors)
    or exists(select from public.coberturas) or exists(select from public.cartelera)
    or (select count(*) from public.directorio)<>3 or exists(select from public.directorio where not publicado)
    or (select count(*) from public.contacto)<>1
    or exists(select from storage.objects where bucket_id='zh-coberturas')
    or not exists(select from storage.buckets where id='zh-coberturas' and not public
       and file_size_limit=184320 and allowed_mime_types=array['image/webp'])
    or not exists(select from pg_constraint where conrelid='zh_privado.administradores'::regclass
       and conname='segundo_factor_obligatorio' and convalidated and pg_get_expr(conbin,conrelid)='exigir_mfa')
 then raise exception 'DETENER. UID o estado inicial no esperado'; end if;
 insert into zh_privado.prueba_f6(titular,prueba,hasta) values(original,qa,now()+interval '90 minutes');
end $inicio$;

-- medios usa service_role. Los disparadores protegen la escritura incluso en ese caso.
create function zh_privado.limitar_f6() returns trigger
language plpgsql security definer set search_path='' as $limite$
declare
 estado zh_privado.prueba_f6%rowtype;
begin
 if tg_table_schema<>'public' or tg_table_name<>'coberturas' then
   raise exception 'QA: edición bloqueada';
 end if;
 select * into strict estado from zh_privado.prueba_f6 for update;
 if estado.pausada or clock_timestamp()>=estado.hasta or not exists
    (select from zh_privado.administradores where usuario=estado.prueba and exigir_mfa)
 then raise exception 'QA: ventana cerrada'; end if;
 if tg_op<>'INSERT' then
   if old.id is distinct from estado.ficha or old.publicado or old.titulo<>'QA-F6'
   then raise exception 'QA: ficha ajena'; end if;
   if tg_op='DELETE' then
     if not estado.limpieza then raise exception 'QA: falta autorizar limpieza'; end if;
     return old;
   end if;
 end if;
 if new.publicado is not false or new.titulo is distinct from 'QA-F6'
 then raise exception 'QA: solo borrador QA-F6'; end if;
 if tg_op='INSERT' then
   if estado.ficha is not null or estado.limpieza or new.foto1 is null or new.foto2 is null
   then raise exception 'QA: se requiere un único borrador con dos fotos'; end if;
   update zh_privado.prueba_f6 set ficha=new.id where unico is true and prueba=estado.prueba and titular=estado.titular and ficha is null returning ficha into strict estado.ficha;
 elsif new.id is distinct from estado.ficha or not estado.limpieza then
   raise exception 'QA: cambios pendientes de autorización';
 end if;
 return new;
end $limite$;
revoke all on function zh_privado.limitar_f6() from public,anon,authenticated,service_role;
create trigger zh_valida_f6 before insert or update or delete on public.coberturas
 for each row execute function zh_privado.limitar_f6();
create trigger zh_valida_f6 before insert or update or delete on public.directorio
 for each row execute function zh_privado.limitar_f6();
create trigger zh_valida_f6 before insert or update or delete on public.cartelera
 for each row execute function zh_privado.limitar_f6();
create trigger zh_valida_f6 before insert or update or delete on public.contacto
 for each row execute function zh_privado.limitar_f6();
insert into zh_privado.administradores(usuario,exigir_mfa) select prueba,true from zh_privado.prueba_f6;
commit;
select 'QA_ABIERTA' as resultado,hasta as fin_escrituras from zh_privado.prueba_f6;
