-- Se ejecuta con las tablas del chat bloqueadas, antes del primer cambio.
do $previo$
begin
  if current_user <> 'postgres' or current_setting('server_version_num')::int / 10000 <> 17
    or to_regnamespace('zh_privado') is not null
    or to_regprocedure('auth.uid()') is null or to_regprocedure('auth.jwt()') is null
    or exists (select from pg_policies where schemaname='storage')
    or exists (select from pg_class where relnamespace='public'::regnamespace
               and (relkind in ('S','m','f') or (relkind='r' and
                    (not relrowsecurity or relforcerowsecurity or relowner<>'postgres'::regrole))))
    or exists (select from pg_trigger where tgrelid in ('public.chat_messages'::regclass,
                     'public.chat_settings'::regclass) and not tgisinternal)
    or exists (select from pg_attribute where attrelid in ('public.chat_messages'::regclass,
                     'public.chat_settings'::regclass) and attacl is not null)
  then raise exception 'DETENER. Revisar versión, rol, esquema, permisos o políticas antes de intervenir'; end if;

  if (select count(*) from pg_class c cross join lateral aclexplode(c.relacl) a
      where c.oid in ('public.chat_messages'::regclass,'public.chat_settings'::regclass)
      and a.grantor='postgres'::regrole) <> 64
    or (select array_agg(c.relname||'.'||a.attname||':'||format_type(a.atttypid,a.atttypmod)
              ||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'') order by c.relname collate "C", a.attnum)
        from pg_class c join pg_attribute a on a.attrelid=c.oid
        left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
        where c.oid in ('public.chat_messages'::regclass,'public.chat_settings'::regclass)
          and a.attnum>0 and not a.attisdropped and a.attnotnull)
       is distinct from array['chat_messages.id:uuid:gen_random_uuid()','chat_messages.nickname:text:',
           'chat_messages.message:text:','chat_messages.created_at:timestamp with time zone:now()',
           'chat_settings.id:uuid:gen_random_uuid()','chat_settings.is_active:boolean:false',
           'chat_settings.updated_at:timestamp with time zone:now()']
    or (select count(*) from pg_attribute where attrelid in ('public.chat_messages'::regclass,
        'public.chat_settings'::regclass) and attnum>0 and not attisdropped)<>7
  then raise exception 'DETENER. Revisar columnas y privilegios originales del chat'; end if;

  if (select count(*) from pg_policies where schemaname='public' and permissive='PERMISSIVE'
      and roles=array['public']::name[] and (
        (tablename='chat_messages' and policyname='Anyone can send messages'
           and cmd='INSERT' and with_check='true')
        or (tablename='chat_messages' and policyname='Anyone can view messages'
           and cmd='SELECT' and qual='true')
        or (tablename='chat_settings' and policyname='Anyone can view chat settings'
           and cmd='SELECT' and qual='true'))) <> 3
    or exists (select from pg_publication_tables where schemaname='public'
          and tablename in ('chat_messages','chat_settings')
          and (pubname<>'supabase_realtime' or rowfilter is not null))
    or exists (select from pg_class c cross join lateral aclexplode(c.relacl) a
          where c.oid in ('public.chat_messages'::regclass,'public.chat_settings'::regclass)
          and (a.is_grantable or a.grantee not in ('postgres'::regrole,'anon'::regrole,
               'authenticated'::regrole,'service_role'::regrole)))
  then raise exception 'DETENER. El acceso al chat difiere del respaldo'; end if;
end $previo$;
