-- ============================================================================
--  ¿Dónde cenamos? — app privada + miembros del grupo
--  Requiere haber ejecutado antes schema.sql, restaurants.sql, group.sql, impostor.sql y plans.sql.
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--
--  Qué hace:
--   1. Crea la lista de miembros del grupo (y mete a los 9 de ahora).
--   2. A partir de aquí, para LEER cualquier dato también hace falta el código del grupo
--      (antes solo hacía falta para escribir). Sin código, la base de datos no devuelve nada.
--   3. Los comentarios también pasan a pedir el código para añadirse.
--  No borra ni modifica ningún dato. Se puede ejecutar varias veces.
--
--  Para deshacer el punto 2 (volver a lectura libre), mira el bloque comentado del final.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 👥 Miembros del grupo
-- ---------------------------------------------------------------------------
create table if not exists public.members (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index if not exists members_name_unique on public.members (lower(btrim(name)));

insert into public.members (name) values
  ('Guille'), ('Ioana'), ('Elena'), ('Cristina'), ('Adrián'), ('Lucía'), ('Marco'), ('Nacho'), ('Marta')
on conflict do nothing;

alter table public.members enable row level security;
drop policy if exists members_insert on public.members;
drop policy if exists members_update on public.members;
drop policy if exists members_delete on public.members;
create policy members_insert on public.members for insert to anon, authenticated with check ((select public.group_code_ok()));
create policy members_update on public.members for update to anon, authenticated using ((select public.group_code_ok())) with check ((select public.group_code_ok()));
create policy members_delete on public.members for delete to anon, authenticated using ((select public.group_code_ok()));
revoke all on public.members from anon, authenticated;
grant select, insert, update, delete on public.members to anon, authenticated;
drop trigger if exists members_history on public.members;
create trigger members_history after insert or update or delete on public.members
  for each row execute function private.log_change();

-- ---------------------------------------------------------------------------
-- 🔒 Leer también exige el código del grupo
-- ---------------------------------------------------------------------------
drop policy if exists "notes_select_public" on public.notes;
drop policy if exists "restaurants_select_public" on public.restaurants;

do $$
declare t text;
begin
  foreach t in array array['notes', 'restaurants', 'members', 'tabs', 'tab_expenses', 'bets', 'bet_picks', 'rank_games', 'rank_matches', 'impostor_words', 'plans'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using ((select public.group_code_ok()))', t || '_read', t);
  end loop;
end $$;

-- Comentarios: añadir también pide el código (antes era libre).
drop policy if exists "notes_insert_public" on public.notes;
drop policy if exists notes_insert on public.notes;
create policy notes_insert on public.notes for insert to anon, authenticated with check ((select public.group_code_ok()));

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Para DESHACER la lectura privada (todo el mundo vuelve a poder leer), ejecuta:
--
-- do $$
-- declare t text;
-- begin
--   foreach t in array array['notes', 'restaurants', 'members', 'tabs', 'tab_expenses', 'bets', 'bet_picks', 'rank_games', 'rank_matches', 'impostor_words', 'plans'] loop
--     execute format('drop policy if exists %I on public.%I', t || '_read', t);
--     execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_read', t);
--   end loop;
-- end $$;
-- notify pgrst, 'reload schema';
-- ---------------------------------------------------------------------------
