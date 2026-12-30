-- Retira exclusivamente la pausa creada por este paquete tras corregir la causa.
do $reanudar$
declare tabla text;
begin
  perform pg_advisory_xact_lock(619860110);
  if (select count(*) from pg_policies where schemaname='public' and policyname='zh_pausa_f6'
       and tablename in ('coberturas','directorio','cartelera','contacto') and permissive='RESTRICTIVE'
       and cmd='ALL' and qual='false' and with_check='false'
       and roles @> array['anon','authenticated']::name[]) <> 4
     or has_function_privilege('authenticated','public.es_editor()','EXECUTE')
  then raise exception 'DETENER. Estado distinto de la pausa prevista'; end if;
  foreach tabla in array array['coberturas','directorio','cartelera','contacto'] loop
    execute format('drop policy zh_pausa_f6 on public.%I',tabla);
  end loop;
end $reanudar$;
grant execute on function public.es_editor(), public.activacion_pendiente(),
  public.exigir_segundo_factor(), public.uso_fotos() to authenticated;
