-- Control final sin identificadores ni códigos. Dejar 02a sin ejecutar.
select q.pausada,
 (select count(*) from zh_privado.administradores where usuario=q.prueba) permisos_qa,
 (select count(*) from zh_privado.administradores where usuario=q.titular and exigir_mfa) titular,
 (select count(*) from auth.sessions where user_id=q.prueba) sesiones_qa,
 (select count(*) from auth.mfa_factors where user_id=q.titular) factores_titular,
 f.*
from zh_privado.prueba_f6 q
cross join lateral (
 select count(*) total,
 count(*) filter(where friendly_name in ('Principal','Respaldo')) anteriores,
 count(*) filter(where status='unverified') pendientes,
 count(distinct friendly_name) filter(where status='verified'
   and factor_type='totp'
   and friendly_name in ('Principal QA 2','Respaldo QA 2')
   and created_at > timestamptz '2026-12-29 12:43:09-06') nuevos
 from auth.mfa_factors where user_id=q.prueba
) f;
