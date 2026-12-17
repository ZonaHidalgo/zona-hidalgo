-- Alta inicial. Sustituir solo el marcador por el UID de Authentication > Users.
-- Nunca introducir contraseñas, correo, enlaces ni códigos en este archivo.
do $alta$
declare titular uuid := 'PEGAR_UID_AQUI';
begin
  perform pg_advisory_xact_lock(619860110);
  if exists (select from zh_privado.administradores)
     or (select count(*) from auth.users) <> 1
     or not exists (select from auth.users where id=titular and email_confirmed_at is not null
           and email is not null and role='authenticated' and not coalesce(is_anonymous,false)
           and deleted_at is null and (banned_until is null or banned_until <= now())
           and last_sign_in_at is null)
     or exists (select from auth.sessions where user_id=titular)
     or exists (select from auth.mfa_factors where user_id=titular)
  then raise exception 'DETENER. Se requiere una única cuenta nueva, verificada y sin sesiones ni factores'; end if;
  insert into zh_privado.administradores(usuario,exigir_mfa) values(titular,true);
  if (select count(*) from zh_privado.administradores where exigir_mfa)<>1
  then raise exception 'DETENER. Alta sin garantía de MFA'; end if;
end $alta$;
