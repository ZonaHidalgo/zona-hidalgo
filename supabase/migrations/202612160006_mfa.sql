begin;
-- Una sesión de contraseña abierta antes de verificar el factor también pierde acceso.
create or replace function public.es_editor() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
   select from zh_privado.administradores a
   join auth.sessions s on s.user_id=a.usuario
   where a.usuario=auth.uid() and s.id::text=auth.jwt()->>'session_id'
     and (s.not_after is null or s.not_after>now())
     and (
       (auth.jwt()->>'aal'='aal2' and s.aal::text='aal2' and exists
        (select from auth.mfa_factors f where f.user_id=a.usuario and f.status='verified' and f.factor_type='totp'))
       or (not a.exigir_mfa and not exists
        (select from auth.mfa_factors f where f.user_id=a.usuario and f.status='verified'))
     )
 )
$$;
-- El titular solo puede reforzar su propia cuenta. No se concede una operación inversa al navegador.
create function public.exigir_segundo_factor() returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.jwt()->>'aal' is distinct from 'aal2' or not public.es_editor() then return false; end if;
 update zh_privado.administradores set exigir_mfa=true where usuario=auth.uid();
 return found;
end $$;
revoke all on function public.exigir_segundo_factor() from public,anon,authenticated,service_role;
grant execute on function public.exigir_segundo_factor() to authenticated;
commit;
