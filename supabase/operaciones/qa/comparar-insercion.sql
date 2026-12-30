-- Solo lectura. Comparar con el esquema de prueba sin revelar usuarios ni filas.
select
 (select md5(string_agg(concat_ws('|',a.attname,a.atttypid::regtype,
    a.atttypmod,a.attnotnull,a.attgenerated,pg_get_expr(d.adbin,d.adrelid)),
    ';' order by a.attnum))
  from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
  where a.attrelid='public.coberturas'::regclass and a.attnum>0 and not a.attisdropped) columnas,
 (select md5(string_agg(pg_get_constraintdef(oid),';' order by conname collate "C"))
  from pg_constraint where conrelid='public.coberturas'::regclass) restricciones,
 (select string_agg(t.tgname||'='||t.tgenabled::text||'/'||t.tgtype||'/'||
    md5(regexp_replace(trim(p.prosrc),'[[:space:]]+',' ','g'))||
    '/'||p.prosecdef::text||'/'||coalesce(array_to_string(p.proconfig,','),''),';'
    order by t.tgname collate "C")
  from pg_trigger t join pg_proc p on p.oid=t.tgfoid
  where t.tgrelid='public.coberturas'::regclass and not t.tgisinternal) triggers,
 (select bool_and(has_column_privilege('service_role','public.coberturas',c,'INSERT'))
  from unnest(array['id','titulo','fecha','lugar','descripcion','video','publicado','foto1','foto2']) c) insercion;
