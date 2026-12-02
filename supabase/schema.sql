-- ============================================================================
--  ¿Dónde cenamos? — esquema de Supabase
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Se puede ejecutar varias veces sin romper nada.
-- ============================================================================

-- Comentarios y valoraciones de los restaurantes.
create table if not exists public.notes (
  id            uuid primary key default gen_random_uuid(),
  -- id del restaurante en la app (se genera del nombre: "Viña de Tito" → "vina-de-tito")
  restaurant_id text not null check (restaurant_id ~ '^[a-z0-9-]{1,80}$'),
  author        text not null check (char_length(btrim(author)) between 1 and 40),
  body          text not null default '' check (char_length(body) <= 500),
  rating        smallint check (rating between 1 and 5),
  created_at    timestamptz not null default now(),
  -- Cada nota necesita texto o estrellas (o ambas).
  constraint notes_has_content check (rating is not null or char_length(btrim(body)) > 0)
);

create index if not exists notes_restaurant_created_idx on public.notes (restaurant_id, created_at desc);

-- Row Level Security: la clave pública de la web solo puede LEER y AÑADIR.
-- No hay políticas de UPDATE ni DELETE: editar o borrar solo desde el panel de Supabase
-- (Table Editor), así nadie puede vaciar la tabla desde la web.
alter table public.notes enable row level security;

drop policy if exists "notes_select_public" on public.notes;
create policy "notes_select_public" on public.notes
  for select to anon, authenticated using (true);

drop policy if exists "notes_insert_public" on public.notes;
create policy "notes_insert_public" on public.notes
  for insert to anon, authenticated with check (true);

-- Permisos de la API: leer todo y añadir solo estas columnas (id y fecha los pone la base de datos).
revoke all on public.notes from anon, authenticated;
grant select on public.notes to anon, authenticated;
grant insert (restaurant_id, author, body, rating) on public.notes to anon, authenticated;
