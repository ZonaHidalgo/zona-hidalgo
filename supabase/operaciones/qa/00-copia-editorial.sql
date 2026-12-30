-- Solo lectura. Guardar una vez fuera de Git y de carpetas compartidas.
-- Es una copia de las cuatro tablas editoriales. Excluye Auth, chat y archivos.
with datos as (
 select jsonb_build_object(
  'contacto',(select jsonb_agg(c) from public.contacto c),
  'directorio',(select jsonb_agg(d order by id) from public.directorio d),
  'cartelera',coalesce((select jsonb_agg(a order by id) from public.cartelera a),'[]'::jsonb),
  'coberturas',coalesce((select jsonb_agg(b order by id) from public.coberturas b),'[]'::jsonb)
 ) as copia
)
select case when (select count(*) from auth.users)=1
 and (select count(*) from zh_privado.administradores where exigir_mfa)=1
 and (select count(*) from public.directorio where publicado)=3
 and jsonb_array_length(copia->'directorio')=3
 and jsonb_array_length(copia->'contacto')=1
 and jsonb_array_length(copia->'cartelera')=0
 and jsonb_array_length(copia->'coberturas')=0
 and not exists(select from storage.objects where bucket_id='zh-coberturas')
 then 'BASE_OK' else 'DETENER' end as resultado,
 encode(sha256(convert_to(copia::text,'UTF8')),'hex') as sha256, copia
from datos;
