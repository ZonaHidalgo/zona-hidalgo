-- Los errores interrumpen la transacción. No se consultan mensajes ni datos de cuenta.
do $control$
declare
  funcion regprocedure;
  editor constant text := '( SELECT es_editor() AS es_editor)';
  publicados constant text := $expr$(publicado AND ((tipo = 'video'::text) OR (inicio >= date_trunc('minute'::text, (now() AT TIME ZONE 'America/Mexico_City'::text)))))$expr$;
  reserva constant text := $expr$(bucket_id <> 'zh-coberturas'::text)$expr$;
  clientes constant text[] := array['anon','authenticated'];
  cuenta constant text[] := array['authenticated'];
begin
  if exists(select from public.chat_messages)
     or (select encode(sha256(convert_to(jsonb_agg(to_jsonb(s) order by id)::text,'UTF8')),'hex')
         from public.chat_settings s) is distinct from '__HUELLA__'
     or exists(select from pg_publication_tables where schemaname='public'
               and tablename in ('chat_messages','chat_settings'))
     or exists(select from pg_policies where schemaname='public'
               and tablename in ('chat_messages','chat_settings'))
  then raise exception 'DETENER. Revisar aislamiento o integridad del chat'; end if;

  if not exists(select from pg_constraint where conrelid='zh_privado.administradores'::regclass
        and conname='segundo_factor_obligatorio' and convalidated and contype='c'
        and pg_get_expr(conbin,conrelid)='exigir_mfa')
     or exists(select from zh_privado.administradores where exigir_mfa is not true)
     or exists(select from pg_roles where rolname in ('anon','authenticated')
            and (has_schema_privilege(rolname,'zh_privado','USAGE')
             or pg_has_role(rolname,'service_role','MEMBER')))
     or exists(select from pg_policies where schemaname='zh_privado')
  then raise exception 'DETENER. Revisar autorización individual y obligación de MFA'; end if;

  foreach funcion in array array['public.es_editor()'::regprocedure,
        'public.activacion_pendiente()'::regprocedure,
        'public.exigir_segundo_factor()'::regprocedure,'public.uso_fotos()'::regprocedure] loop
    if has_function_privilege('anon',funcion,'EXECUTE')
       or not has_function_privilege('authenticated',funcion,'EXECUTE')
       or not exists(select from pg_proc where oid=funcion and prosecdef
                          and 'search_path=""'=any(proconfig))
    then raise exception 'DETENER. Revisar permisos o ruta de búsqueda de %',funcion; end if;
  end loop;
  if not has_function_privilege('service_role','public.fotos_huerfanas()','EXECUTE')
     or (select count(*) from pg_policies where schemaname='public'
         and tablename in ('coberturas','directorio','cartelera','contacto')) <> 8
     or (select count(*) from pg_policies where schemaname='storage' and tablename='objects') <> 1
     or exists(
       select * from (values
        ('public','cartelera','cartelera_edicion','PERMISSIVE',cuenta,'ALL',editor,editor),
        ('public','cartelera','cartelera_publica','PERMISSIVE',clientes,'SELECT',publicados,null),
        ('public','coberturas','editores','PERMISSIVE',cuenta,'SELECT',editor,null),
        ('public','coberturas','lectores','PERMISSIVE',clientes,'SELECT','publicado',null),
        ('public','contacto','edicion','PERMISSIVE',cuenta,'UPDATE',editor,editor),
        ('public','contacto','lectura','PERMISSIVE',clientes,'SELECT','true',null),
        ('public','directorio','editores','PERMISSIVE',cuenta,'SELECT',editor,null),
        ('public','directorio','publicados','PERMISSIVE',clientes,'SELECT','publicado',null),
        ('storage','objects','zh_reserva','RESTRICTIVE',clientes,'ALL',reserva,reserva)
       ) esperadas
       except select schemaname::text,tablename::text,policyname::text,permissive,roles::text[],cmd,qual,with_check
       from pg_policies where schemaname in ('public','storage'))
     or (select count(*) from public.contacto) <> 1
  then raise exception 'DETENER. Revisar políticas editoriales, Storage o contacto'; end if;
end $control$;
