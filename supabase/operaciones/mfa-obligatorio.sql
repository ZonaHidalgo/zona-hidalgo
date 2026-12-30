-- Política de preproducción tras las seis migraciones. Solo antes del primer alta.
alter table zh_privado.administradores alter column exigir_mfa set default true;
alter table zh_privado.administradores add constraint segundo_factor_obligatorio check(exigir_mfa);

-- Responde solo para la propia sesión. No concede derechos de edición.
create function public.activacion_pendiente() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from zh_privado.administradores a
      join auth.sessions s on s.user_id=a.usuario
    where a.usuario=auth.uid() and a.exigir_mfa
      and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after>now())
      and not exists (select from auth.mfa_factors f where f.user_id=a.usuario and f.status='verified')
  )
$$;
revoke all on function public.activacion_pendiente() from public,anon,authenticated,service_role;
grant execute on function public.activacion_pendiente() to authenticated;
