begin;
-- Minutos de la semana local, incluyendo el cruce sábado/domingo.
create function zh_privado.intervalos(dias smallint[],inicio text,fin text) returns int4multirange
language plpgsql immutable strict set search_path='' as $$
declare
  a int := extract(epoch from inicio::time)::int/60;
  b int := extract(epoch from fin::time)::int/60;
  d int;
  r int4multirange := '{}';
begin
  if b<a then b:=b+1440; end if;
  foreach d in array dias loop
    r:=r+int4multirange(int4range(d*1440+a,least(10080,d*1440+b)));
    if d*1440+b>10080 then r:=r+int4multirange(int4range(0,d*1440+b-10080)); end if;
  end loop;
  return r;
end $$;
revoke all on function zh_privado.intervalos(smallint[],text,text) from public,anon,authenticated;
grant execute on function zh_privado.intervalos(smallint[],text,text) to service_role;

create table public.directorio(
 id uuid primary key default gen_random_uuid(),
 clase text not null check(clase in ('programa','persona','patrocinador')),
 origen text unique check(origen in ('argel','jonatan','cotorreando-y-anime')),
 espacio smallint not null check(espacio between 1 and 30),
 version integer not null default 1,
 nombre text not null check(length(nombre) between 1 and 100 and nombre ~ '\S' and nombre !~ '[<>[:cntrl:]]'),
 descripcion text not null check(length(descripcion) between 1 and 800 and descripcion ~ '\S' and descripcion !~ '[<>]'),
 dias smallint[] not null default '{}',
 inicio text, fin text,
 enlace text,
 foto1 text check(foto1 ~ ('^'||id::text||'/[a-f0-9]{32}/1\.webp$')),
 publicado boolean not null default false,
 unique(clase,espacio),
 check((clase='programa' and cardinality(dias) between 1 and 7 and array_ndims(dias)=1
   and dias <@ array[0,1,2,3,4,5,6]::smallint[]
   and inicio is not null and fin is not null and inicio<>fin
   and inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and fin ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
   or (clase<>'programa' and cardinality(dias)=0 and inicio is null and fin is null)),
 check(enlace is null or (clase='patrocinador' and length(enlace)<=512
   and enlace ~ '^https://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(/[A-Za-z0-9_./?&=%#~-]*)?$')),
 exclude using gist (zh_privado.intervalos(dias,inicio,fin) with &&) where (publicado and clase='programa')
);
create unique index nombre_directorio on public.directorio(clase,lower(regexp_replace(btrim(nombre),'\s+',' ','g')));
create function zh_privado.revision_directorio() returns trigger language plpgsql set search_path='' as $$
begin
 if cardinality(new.dias)<>(select count(distinct d) from unnest(new.dias) d) then raise exception 'Días inválidos'; end if;
 if tg_op='INSERT' then
   select n into new.espacio from generate_series(1,30) n
    where not exists(select from public.directorio where clase=new.clase and espacio=n) order by n limit 1;
 else
   new.version:=old.version+1;
 end if;
 return new;
end $$;
revoke all on function zh_privado.revision_directorio() from public,anon,authenticated,service_role;
create trigger revision before insert or update on public.directorio
 for each row execute function zh_privado.revision_directorio();
alter table public.directorio enable row level security;
revoke all on public.directorio from public,anon,authenticated,service_role;
grant select on public.directorio to anon,authenticated,service_role;
grant delete,insert(id,clase,nombre,descripcion,dias,inicio,fin,enlace,foto1,publicado),
 update(nombre,descripcion,dias,inicio,fin,enlace,foto1,publicado) on public.directorio to service_role;
create policy publicados on public.directorio for select to anon,authenticated using(publicado);
create policy editores on public.directorio for select to authenticated using((select public.es_editor()));
insert into public.directorio(clase,origen,nombre,descripcion,dias,inicio,fin,publicado) values
('programa','cotorreando-y-anime','Cotorreando y Anime','Argel, Mariana y Darmer comparten noticias, recomendaciones y debates sobre anime, manga y cultura geek, con invitados y mucho cotorreo.','{6,0}','20:00','21:30',true),
('persona','argel','Argel Jovanny Zamora Lozano','Director de Zona Hidalgo Radio. Su trayectoria reúne la programación, el teatro, la locución y el doblaje.','{}',null,null,true),
('persona','jonatan','Jonatan Espinoza Fernández','Ingeniero en electrónica y telecomunicaciones con experiencia en radio y televisión. Le gustan el anime y los videojuegos.','{}',null,null,true);

create or replace function public.fotos_huerfanas() returns table(ruta text) language sql stable security definer set search_path='' as $$
 select o.name from storage.objects o where bucket_id='zh-coberturas'
 and o.created_at < now()-interval '24 hours'
 and o.name ~ '^[a-f0-9-]{36}/[a-f0-9]{32}/[12]\.webp$'
 and not exists (select from public.coberturas c where o.name=c.foto1 or o.name=c.foto2)
 and not exists (select from public.directorio d where o.name=d.foto1)
 order by o.created_at limit 20
$$;

create table public.contacto(
 id boolean primary key default true check(id),
 version integer not null default 1,
 telefono text not null check(telefono ~ '^[1-9][0-9]{7,14}$'),
 whatsapp text not null check(whatsapp ~ '^[1-9][0-9]{7,14}$'),
 correo text not null check(length(correo)<=254 and correo ~* '^[a-z0-9_+%-]+(\.[a-z0-9_+%-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'),
 youtube text not null check(length(youtube)<=256 and youtube ~ '^https://(www\.)?youtube\.com/(@[a-zA-Z0-9._-]+|channel/UC[a-zA-Z0-9_-]{22})/?$'),
 instagram text check(instagram ~ '^https://(www\.)?instagram\.com/[a-zA-Z0-9._]{1,30}/?$'),
 facebook text check(facebook ~ '^https://(www\.)?facebook\.com/([a-zA-Z0-9._-]{1,100}/?|profile\.php\?id=[0-9]{1,25})$'),
 tiktok text check(tiktok ~ '^https://(www\.)?tiktok\.com/@[a-zA-Z0-9._]{1,32}/?$'),
 twitch text check(twitch ~ '^https://(www\.)?twitch\.tv/[a-zA-Z0-9_]{1,25}/?$')
);
insert into public.contacto(telefono,whatsapp,correo,youtube,instagram,facebook,tiktok,twitch)
values('527751641031','527751641031','zonahidalgo38@gmail.com','https://www.youtube.com/@ZonaHidalgoRadio',
 'https://www.instagram.com/zonahidalgoradio/','https://www.facebook.com/profile.php?id=61579811332106',
 'https://www.tiktok.com/@zona.hidalgo','https://www.twitch.tv/zona_hidalgo');
create function zh_privado.version_contacto() returns trigger language plpgsql set search_path='' as $$
begin new.version:=old.version+1;return new;end $$;
revoke all on function zh_privado.version_contacto() from public,anon,authenticated,service_role;
create trigger revision before update on public.contacto for each row execute function zh_privado.version_contacto();
alter table public.contacto enable row level security;
revoke all on public.contacto from public,anon,authenticated,service_role;
grant select on public.contacto to anon,authenticated;
grant update(telefono,whatsapp,correo,youtube,instagram,facebook,tiktok,twitch) on public.contacto to authenticated;
create policy lectura on public.contacto for select to anon,authenticated using(true);
create policy edicion on public.contacto for update to authenticated using((select public.es_editor())) with check((select public.es_editor()));

alter table public.cartelera add constraint minutos_validos check(inicio is null or (inicio < '2101-01-01' and inicio=date_trunc('minute',inicio)));
create unique index agenda_normalizada on public.cartelera(inicio,lower(regexp_replace(btrim(titulo),'\s+',' ','g')),lower(regexp_replace(btrim(lugar),'\s+',' ','g'))) where tipo='agenda';
commit;
