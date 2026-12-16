begin;
create table public.cartelera (
 id uuid primary key default gen_random_uuid(),
 tipo text not null check(tipo in ('agenda','video')),
 espacio smallint not null,
 version integer not null default 1,
 titulo text not null check(length(titulo) between 1 and 120 and titulo ~ '[^[:space:]]' and titulo !~ '[<>]'),
 inicio timestamp(0),
 lugar text,
 video text unique,
 publicado boolean not null default false,
 unique(tipo,espacio),
 check(espacio between 1 and (case tipo when 'video' then 3 else 60 end)),
 check((tipo='agenda' and video is null and inicio is not null and inicio between '2000-01-01' and '2101-01-01'
       and lugar is not null and length(lugar) between 1 and 140 and lugar ~ '[^[:space:]]' and lugar !~ '[<>]')
    or (tipo='video' and video is not null and video ~ '^[a-zA-Z0-9_-]{11}$' and inicio is null and lugar is null))
);
create unique index cartelera_evento on public.cartelera(inicio,lower(btrim(titulo)),lower(btrim(lugar))) where tipo='agenda';
create function zh_privado.revision_cartelera() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
   select n into new.espacio from generate_series(1,case new.tipo when 'video' then 3 else 60 end) n
   where not exists(select from public.cartelera where tipo=new.tipo and espacio=n) order by n limit 1;
   if new.espacio is null then raise exception 'Sin espacio'; end if;
 else
   new.version:=old.version+1;
 end if;
 return new;
end $$;
revoke all on function zh_privado.revision_cartelera() from public,anon,authenticated,service_role;
create trigger revision before insert or update on public.cartelera
 for each row execute function zh_privado.revision_cartelera();
alter table public.cartelera enable row level security;
revoke all on public.cartelera from public,anon,authenticated,service_role;
grant select on public.cartelera to anon,authenticated;
grant insert(tipo,titulo,inicio,lugar,video,publicado),update(titulo,inicio,lugar,video,publicado),delete on public.cartelera to authenticated;
create policy cartelera_publica on public.cartelera for select to anon,authenticated
 using (publicado and (tipo='video' or inicio>=date_trunc('minute',now() at time zone 'America/Mexico_City')));
create policy cartelera_edicion on public.cartelera for all to authenticated
 using ((select public.es_editor())) with check ((select public.es_editor()));
commit;
