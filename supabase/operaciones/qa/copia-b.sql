-- Solo lectura. Exportar la celda completa en privado. Sin contraseñas, correos ni factores.
select encode(sha256(convert_to(datos::text,'UTF8')),'hex') || '.' ||
       replace(encode(convert_to(datos::text,'UTF8'),'base64'),E'\n','') as copia_qa
from (
 select jsonb_build_object('uid',q.prueba,'ficha',to_jsonb(c),
    'objetos',jsonb_agg(jsonb_build_object('ruta',o.name,'bytes',o.metadata->>'size',
     'id',o.id,'etag',o.metadata->>'eTag') order by o.name)) datos
 from zh_privado.prueba_f6 q
 join public.coberturas c on c.id=q.ficha
 join storage.objects o on o.bucket_id='zh-coberturas' and o.name in(c.foto1,c.foto2)
 where q.unico and q.pausada and not q.limpieza and q.prueba<>q.titular
   and not c.publicado and c.titulo='QA-F6' and c.fotos=2
   and (select count(*) from auth.users)=2
   and exists(select from auth.users where id=q.prueba and deleted_at is null)
   and (select count(*) from zh_privado.administradores)=1
   and exists(select from zh_privado.administradores where usuario=q.titular and exigir_mfa)
   and not exists(select from auth.sessions)
   and (select count(*) from public.coberturas)=1
   and (select count(*) from storage.objects where bucket_id='zh-coberturas')=2
   and exists(select from storage.buckets where id='zh-coberturas' and not public)
 group by q.prueba,c.id having count(*)=2
) control;
