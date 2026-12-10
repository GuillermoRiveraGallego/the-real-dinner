-- ============================================================================
--  ¿Dónde cenamos? — planes por hacer (con mapa)
--  Requiere haber ejecutado antes supabase/restaurants.sql y supabase/group.sql.
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Solo crea una tabla nueva; no toca nada de lo que ya existe.
--  Se puede ejecutar varias veces sin perder datos.
-- ============================================================================

create table if not exists public.plans (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 1 and 80),
  emoji      text not null default '📍' check (char_length(emoji) <= 16),
  place      text not null default '' check (char_length(place) <= 200),
  lat        double precision check (lat between -90 and 90),
  lng        double precision check (lng between -180 and 180),
  plan_date  date,
  link       text not null default '' check (char_length(link) <= 500),
  note       text not null default '' check (char_length(note) <= 500),
  people     text[] not null default '{}' check (cardinality(people) <= 40),
  done       boolean not null default false,
  done_at    date,
  created_by text not null default '' check (char_length(created_by) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);

create or replace function private.touch_plan()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists plans_touch on public.plans;
create trigger plans_touch before update on public.plans for each row execute function private.touch_plan();

-- Leer todos; crear, editar o borrar solo con el código del grupo. Cada cambio queda en el historial.
alter table public.plans enable row level security;
drop policy if exists plans_read on public.plans;
drop policy if exists plans_insert on public.plans;
drop policy if exists plans_update on public.plans;
drop policy if exists plans_delete on public.plans;
create policy plans_read on public.plans for select to anon, authenticated using (true);
create policy plans_insert on public.plans for insert to anon, authenticated with check ((select public.group_code_ok()));
create policy plans_update on public.plans for update to anon, authenticated using ((select public.group_code_ok())) with check ((select public.group_code_ok()));
create policy plans_delete on public.plans for delete to anon, authenticated using ((select public.group_code_ok()));
revoke all on public.plans from anon, authenticated;
grant select, insert, update, delete on public.plans to anon, authenticated;

drop trigger if exists plans_history on public.plans;
create trigger plans_history after insert or update or delete on public.plans
  for each row execute function private.log_change();

notify pgrst, 'reload schema';
