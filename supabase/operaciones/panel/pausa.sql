-- Contención posterior al COMMIT. Mantiene filas, fotos y el cierre del chat.
do $pausa$
declare tabla text;
begin
  perform pg_advisory_xact_lock(619860110);
  foreach tabla in array array['coberturas','directorio','cartelera','contacto'] loop
    execute format('create policy zh_pausa_f6 on public.%I as restrictive for all to anon,authenticated using(false) with check(false)',tabla);
  end loop;
end $pausa$;
revoke execute on function public.es_editor(), public.activacion_pendiente(),
  public.exigir_segundo_factor(), public.uso_fotos() from authenticated;
do $control$
begin
  if (select count(*) from pg_policies where schemaname='public' and policyname='zh_pausa_f6'
       and permissive='RESTRICTIVE' and cmd='ALL')<>4
     or has_function_privilege('authenticated','public.es_editor()','EXECUTE')
     or has_function_privilege('authenticated','public.activacion_pendiente()','EXECUTE')
  then raise exception 'DETENER. No se pudo confirmar la pausa'; end if;
end $control$;
