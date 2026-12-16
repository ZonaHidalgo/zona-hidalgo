begin;

create schema zh_privado;
revoke all on schema zh_privado from public, anon, authenticated, service_role;
create table zh_privado.administradores (
  usuario uuid primary key references auth.users(id) on delete cascade,
  exigir_mfa boolean not null default false
);
alter table zh_privado.administradores enable row level security;
revoke all on zh_privado.administradores from public, anon, authenticated, service_role;

create function public.es_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from zh_privado.administradores
    where usuario = auth.uid() and (not exigir_mfa or auth.jwt()->>'aal' = 'aal2')
  )
$$;
revoke all on function public.es_editor() from public, anon, authenticated, service_role;
grant execute on function public.es_editor() to authenticated;

-- Solo WebP lossy simple (VP8). Sin EXIF, perfiles, animaciones ni chunks anexos.
create function zh_privado.webp(f text) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  b bytea;
  n integer;
  largo bigint;
begin
  if octet_length(f) > 245760 or f ~ '[^A-Za-z0-9+/=]' then return false; end if;
  b := decode(f, 'base64');
  n := octet_length(b);
  if n < 32 or n > 184320 then return false; end if;
  largo := get_byte(b,16) + 256*get_byte(b,17) + 65536*get_byte(b,18) + 16777216::bigint*get_byte(b,19);
  return substr(b,1,4) = '\x52494646'::bytea
    and substr(b,9,8) = '\x5745425056503820'::bytea
    and n = 8 + get_byte(b,4) + 256*get_byte(b,5) + 65536*get_byte(b,6) and get_byte(b,7)=0
    and largo + largo%2 + 20 = n and (get_byte(b,20)&1)=0
    and substr(b,24,3) = '\x9d012a'::bytea
    and get_byte(b,26)+256*get_byte(b,27) between 1 and 1440
    and get_byte(b,28)+256*get_byte(b,29) between 1 and 1440;
exception when data_exception then return false;
end $$;
revoke all on function zh_privado.webp(text) from public, anon, authenticated, service_role;
grant execute on function zh_privado.webp(text) to authenticated;

create table public.coberturas (
  id uuid primary key default gen_random_uuid(),
  cupo smallint unique not null check (cupo between 1 and 300),
  version integer not null default 1,
  titulo text not null check (length(titulo) between 1 and 120 and titulo ~ '[^[:space:]]'),
  fecha date not null check (fecha between '1900-01-01' and '2100-12-31'),
  lugar text not null check (length(lugar) between 1 and 140 and lugar ~ '[^[:space:]]'),
  descripcion text not null check (length(descripcion) between 1 and 3000 and descripcion ~ '[^[:space:]]'),
  video text not null check (video ~ '^[a-zA-Z0-9_-]{11}$'),
  publicado boolean not null default false,
  foto1 text check (zh_privado.webp(foto1)),
  foto2 text check (zh_privado.webp(foto2) and (foto2 is null or foto1 is not null)),
  fotos smallint generated always as ((case when foto2 is not null then 2 when foto1 is not null then 1 else 0 end)) stored
);
create function zh_privado.revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select i into new.cupo from generate_series(1,300) i
      where not exists (select from public.coberturas where cupo=i) order by i limit 1;
    if new.cupo is null then raise exception 'Límite de coberturas alcanzado'; end if;
  else
    new.version := old.version + 1;
  end if;
  return new;
end $$;
revoke all on function zh_privado.revision() from public, anon, authenticated, service_role;
create trigger revision before insert or update on public.coberturas
for each row execute function zh_privado.revision();

alter table public.coberturas enable row level security;
revoke all on public.coberturas from public, anon, authenticated, service_role;
grant select on public.coberturas to anon, authenticated;
grant insert(titulo,fecha,lugar,descripcion,video,publicado,foto1,foto2),
  update(titulo,fecha,lugar,descripcion,video,publicado,foto1,foto2), delete
  on public.coberturas to authenticated;
create policy lectores on public.coberturas for select to anon, authenticated using (publicado);
create policy editores on public.coberturas for all to authenticated
  using ((select public.es_editor())) with check ((select public.es_editor()));
commit;
