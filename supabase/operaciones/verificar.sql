-- Solo lectura. Ejecutar como operador después de cerrar el chat y de las seis migraciones.
-- Inventario de políticas para cotejar contra la revisión aprobada, sin consultar contenido.
begin read only;
set local statement_timeout='10s';
select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
from pg_policies where schemaname in ('public','zh_privado','storage')
order by 1,2,3;
do $$
declare rol text; tabla regclass;
begin
 foreach tabla in array array['public.chat_messages'::regclass,'public.chat_settings'::regclass,
 'public.directorio'::regclass,'public.coberturas'::regclass,'public.cartelera'::regclass,
 'public.contacto'::regclass,'zh_privado.administradores'::regclass,'storage.objects'::regclass] loop
  if not (select relrowsecurity from pg_class where oid=tabla) then
    raise exception 'Sin RLS en %',tabla;
  end if;
  foreach rol in array array['anon','authenticated'] loop
    if has_table_privilege(rol,tabla,'TRUNCATE,TRIGGER,REFERENCES')
      or (tabla in ('public.chat_messages'::regclass,'public.chat_settings'::regclass,
                 'zh_privado.administradores'::regclass)
          and has_any_column_privilege(rol,tabla,'SELECT'))
      or (tabla <> 'storage.objects'::regclass
          and (rol='anon' or tabla <> 'public.cartelera'::regclass)
          and (has_table_privilege(rol,tabla,'DELETE') or has_any_column_privilege(rol,tabla,'INSERT')))
      or (tabla <> 'storage.objects'::regclass
          and (rol='anon' or tabla not in ('public.cartelera'::regclass,'public.contacto'::regclass))
          and has_any_column_privilege(rol,tabla,'UPDATE'))
    then raise exception 'Revisar privilegios de % en %',rol,tabla; end if;
  end loop;
 end loop;
 if exists(select from pg_publication_tables where schemaname='public' and tablename in
     ('chat_messages','chat_settings','coberturas','cartelera','contacto','directorio') and pubname='supabase_realtime')
   or exists(select from pg_roles where rolname in ('anon','authenticated') and (rolbypassrls or rolsuper))
   or has_function_privilege('anon','public.es_editor()','EXECUTE')
   or has_function_privilege('authenticated','public.fotos_huerfanas()','EXECUTE')
   or has_function_privilege('anon','public.fotos_huerfanas()','EXECUTE')
   or not exists(select from storage.buckets where id='zh-coberturas' and not public
       and file_size_limit=184320 and allowed_mime_types=array['image/webp'])
   or not exists(select from pg_policies where schemaname='storage' and tablename='objects'
       and policyname='zh_reserva' and permissive='RESTRICTIVE')
 then raise exception 'Revisar publicación, roles, funciones y bucket'; end if;
end $$;
rollback;
