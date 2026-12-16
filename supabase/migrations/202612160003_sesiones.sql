begin;
-- Un JWT anterior al cierre de sesión podría seguir firmado y no haber caducado.
create or replace function public.es_editor() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
   select from zh_privado.administradores a
   join auth.sessions s on s.user_id=a.usuario
   where a.usuario=auth.uid() and s.id::text=auth.jwt()->>'session_id'
     and (s.not_after is null or s.not_after>now())
     and (not a.exigir_mfa or auth.jwt()->>'aal'='aal2')
 )
$$;
revoke all on function public.es_editor() from public,anon,authenticated,service_role;
grant execute on function public.es_editor() to authenticated;
commit;
