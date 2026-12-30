begin;
-- La primera migración solo se probó localmente. Nunca convertir base64 a rutas a ciegas.
lock table public.coberturas in access exclusive mode;
do $$ begin
 if exists(select from public.coberturas where fotos<>0) then
   raise exception 'Exportar y verificar las fotos anteriores antes de continuar';
 end if;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('zh-coberturas','zh-coberturas',false,184320,array['image/webp']);
-- La función es el único intermediario. Ninguna política permisiva futura debe abrir el bucket.
create policy zh_reserva on storage.objects as restrictive for all to anon,authenticated
 using (bucket_id <> 'zh-coberturas') with check (bucket_id <> 'zh-coberturas');

revoke all on public.coberturas from public,anon,authenticated;
revoke all (titulo,fecha,lugar,descripcion,video,publicado,foto1,foto2) on public.coberturas from public,anon,authenticated;
grant select on public.coberturas to anon,authenticated;
grant select,delete,insert(id,titulo,fecha,lugar,descripcion,video,publicado,foto1,foto2),
 update(titulo,fecha,lugar,descripcion,video,publicado,foto1,foto2) on public.coberturas to service_role;
drop policy editores on public.coberturas;
create policy editores on public.coberturas for select to authenticated using ((select public.es_editor()));

alter table public.coberturas drop constraint coberturas_foto1_check,
 drop constraint coberturas_check,
 add constraint ruta_uno check (foto1 is null or foto1 ~ ('^'||id::text||'/[a-f0-9]{32}/1\.webp$')),
 add constraint ruta_dos check (foto2 is null or (foto1 is not null and foto2=replace(foto1,'/1.webp','/2.webp'))),
 add constraint sin_etiquetas check (titulo !~ '[<>]' and lugar !~ '[<>]' and descripcion !~ '[<>]');
create unique index evento_unico on public.coberturas(fecha,
 lower(regexp_replace(btrim(titulo),'\s+',' ','g')),lower(regexp_replace(btrim(lugar),'\s+',' ','g')));
drop function zh_privado.webp(text);

create function public.uso_fotos() returns bigint language sql stable security definer set search_path='' as $$
 select case when public.es_editor() then
  (select coalesce(sum((metadata->>'size')::bigint),0)::bigint from storage.objects where bucket_id='zh-coberturas')
 end
$$;
revoke all on function public.uso_fotos() from public,anon,authenticated,service_role;
grant execute on function public.uso_fotos() to authenticated;

-- Solo el proceso de limpieza puede obtener rutas descartadas. Los nombres nunca se reutilizan.
create function public.fotos_huerfanas() returns table(ruta text) language sql stable security definer set search_path='' as $$
 select o.name from storage.objects o where bucket_id='zh-coberturas'
 and o.created_at < now()-interval '24 hours'
 and o.name ~ '^[a-f0-9-]{36}/[a-f0-9]{32}/[12]\.webp$'
 and not exists (select from public.coberturas c where o.name=c.foto1 or o.name=c.foto2)
 order by o.created_at limit 20
$$;
revoke all on function public.fotos_huerfanas() from public,anon,authenticated,service_role;
grant execute on function public.fotos_huerfanas() to service_role;
commit;
