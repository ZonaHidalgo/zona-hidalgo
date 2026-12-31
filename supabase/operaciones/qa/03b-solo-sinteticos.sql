-- Alternativa a 03-verificado exclusivamente para QA-F6 prescindible.
-- Sustituir el marcador con el UID de Auth contrastado con el correo de pruebas.
-- Ejecutar completo, con 02-pausar listo. Abre B una vez. No borra datos.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
set local search_path=pg_catalog;
lock table zh_privado.administradores, public.coberturas, public.directorio,
 public.cartelera, public.contacto in share row exclusive mode;
do $control$
declare
 esperado constant uuid := 'PEGAR_UID_QA';
 q zh_privado.prueba_f6%rowtype;
begin
 select * into strict q from zh_privado.prueba_f6 for update;
 if q.prueba is distinct from esperado or q.titular=esperado or not q.unico
    or not q.pausada or q.limpieza or q.hasta>clock_timestamp()
    or (select count(*) from auth.users)<>2 or exists(select from auth.sessions)
    or (select count(*) from zh_privado.administradores)<>1
    or not exists(select from zh_privado.administradores a join auth.users u on u.id=a.usuario
      where a.usuario=q.titular and a.exigir_mfa and u.last_sign_in_at is null and u.deleted_at is null)
    or not exists(select from auth.users where id=esperado and deleted_at is null
      and role='authenticated' and email_confirmed_at is not null and banned_until is null
      and not coalesce(is_anonymous,false))
    or (select count(*) from auth.mfa_factors)<>2
    or (select count(*) from auth.mfa_factors where user_id=esperado and status='verified' and factor_type='totp')<>2
 then raise exception 'DETENER. Revisar identidad, MFA, pausa y sesiones'; end if;

 if (select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='O'
       and not tgisinternal and tgtype=31 and tgfoid='zh_privado.limitar_f6()'::regprocedure
       and tgrelid in ('public.contacto'::regclass,'public.directorio'::regclass,
                       'public.coberturas'::regclass,'public.cartelera'::regclass))<>4
    or (select count(*) from pg_class where relrowsecurity and oid in
       ('public.contacto'::regclass,'public.directorio'::regclass,'public.coberturas'::regclass,
        'public.cartelera'::regclass,'storage.objects'::regclass,'zh_privado.prueba_f6'::regclass,
        'zh_privado.administradores'::regclass))<>7
    or not exists(select from pg_constraint where conrelid='zh_privado.administradores'::regclass
      and conname='segundo_factor_obligatorio' and convalidated and pg_get_expr(conbin,conrelid)='exigir_mfa')
    or not exists(select from storage.buckets where id='zh-coberturas' and not public
      and file_size_limit=184320 and allowed_mime_types=array['image/webp'])
 then raise exception 'DETENER. Revisar protecciones y bucket'; end if;

 if (select count(*) from public.coberturas)<>1
    or (select count(*) from storage.objects where bucket_id='zh-coberturas')<>2
    or not exists(select from public.coberturas c where c.id=q.ficha and not c.publicado
      and c.titulo='QA-F6' and c.fotos=2
      and c.foto1 ~ ('^'||c.id::text||'/[a-f0-9]{32}/1\.webp$')
      and c.foto2=replace(c.foto1,'/1.webp','/2.webp')
      and not exists(select from public.directorio where foto1 in (c.foto1,c.foto2))
      and (select count(distinct name) from storage.objects where bucket_id='zh-coberturas'
           and name in (c.foto1,c.foto2))=2)
 then raise exception 'DETENER. Ficha u objetos de prueba no coinciden'; end if;

 update zh_privado.prueba_f6 set pausada=false, limpieza=true, hasta=clock_timestamp()+interval '30 minutes'
 where unico is true and prueba=esperado and titular=q.titular and ficha=q.ficha and pausada and not limpieza
 returning hasta into strict q.hasta;
 insert into zh_privado.administradores(usuario,exigir_mfa) values(esperado,true);
end $control$;
commit;
select 'QA_LIMPIEZA' as resultado,hasta as fin_escrituras from zh_privado.prueba_f6
 where unico and limpieza and not pausada and hasta>clock_timestamp()
 and exists(select from zh_privado.administradores where usuario=prueba and exigir_mfa);
