-- Operación manual exclusiva de psql después de comprobar la restauración.
\set ON_ERROR_STOP on
\if :{?respaldo_verificado}
\else
  \set respaldo_verificado false
\endif
begin;
\if :respaldo_verificado
  lock table public.chat_messages, public.chat_settings in access exclusive mode nowait;
  revoke all on public.chat_messages, public.chat_settings from public, anon, authenticated, service_role;
  alter table public.chat_messages enable row level security;
  alter table public.chat_settings enable row level security;
  drop policy if exists "Anyone can send messages" on public.chat_messages;
  drop policy if exists "Anyone can view messages" on public.chat_messages;
  drop policy if exists "Anyone can view chat settings" on public.chat_settings;
  update public.chat_settings set is_active=false, updated_at=now() where is_active;
  alter publication supabase_realtime drop table public.chat_messages, public.chat_settings;
  do $$ begin
    if exists (select from pg_policies where schemaname='public' and tablename in ('chat_messages','chat_settings'))
      or exists (select from unnest(array['anon','authenticated','service_role']) as r(rol)
      cross join unnest(array['public.chat_messages','public.chat_settings']) as t(tabla)
      where has_any_column_privilege(rol,tabla,'SELECT, INSERT, UPDATE, REFERENCES')
         or has_table_privilege(rol,tabla,'DELETE, TRUNCATE, TRIGGER'))
    then raise exception 'Revisar políticas o permisos residuales del chat'; end if;
  end $$;
  commit;
\else
  rollback;
  \echo 'Sin restauración verificada. Operación cancelada.'
  \quit
\endif
