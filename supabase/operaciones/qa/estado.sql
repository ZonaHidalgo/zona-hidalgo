-- Solo lectura, entre 01 y 04. No extrae direcciones, UID, tokens ni rutas de fotos.
select q.pausada, q.limpieza, (clock_timestamp()<q.hasta and not q.pausada) as ventana,
 (select count(*) from zh_privado.administradores where usuario=q.prueba) as permisos_qa,
 (select count(*) from auth.sessions where user_id=q.prueba) as sesiones_qa,
 (select count(*) from auth.mfa_factors where user_id=q.prueba and status='verified' and factor_type='totp') as totp_qa,
 (select count(*) from public.coberturas where publicado) as publicadas,
 (select count(*) from public.coberturas where id=q.ficha and not publicado) as borradores_qa,
 (select count(*) from storage.objects where bucket_id='zh-coberturas') as objetos,
 (select count(*) from zh_privado.administradores a join auth.users u on u.id=a.usuario
   where a.usuario=q.titular and a.exigir_mfa and u.last_sign_in_at is null
   and not exists(select from auth.mfa_factors where user_id=q.titular)) as titular_pendiente,
 (select count(*) from auth.users where id=q.prueba) as cuentas_qa,
 (select public from storage.buckets where id='zh-coberturas') as bucket_publico
from zh_privado.prueba_f6 q;
