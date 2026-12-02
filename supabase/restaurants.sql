-- ============================================================================
--  ¿Dónde cenamos? — restaurantes editables desde la app (con código de grupo)
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Se puede ejecutar varias veces sin perder datos.
--
--  Después, fija el código del grupo en otra consulta (NO lo guardes en el repo):
--      select private.set_edit_code('tu-codigo');
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Esquema privado: no se expone en la API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  key   text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;
-- Capa extra: sin políticas, nadie puede leerla por la API (las funciones del código sí, como propietarias).
alter table private.settings enable row level security;

-- ---------------------------------------------------------------------------
-- Restaurantes
-- ---------------------------------------------------------------------------
create table if not exists public.restaurants (
  -- id estable generado del nombre ("Viña de Tito" → "vina-de-tito"); no cambia al renombrar.
  id           text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  categories   text[] not null default '{}' check (
                 categories <@ array['hamburguesas','bocadillos','pizzas','tapas','mexicanos','asiaticos','carne','kebab','variada']::text[]),
  neighborhood text not null default '' check (char_length(neighborhood) <= 80),
  address      text not null default '' check (char_length(address) <= 160),
  price        numeric(6,2) check (price >= 0 and price < 500),
  maps_url     text not null default '' check (maps_url = '' or (maps_url ~ '^https://' and char_length(maps_url) <= 500)),
  pending      boolean not null default false,
  notes        text not null default '' check (char_length(notes) <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   text not null default '' check (char_length(updated_by) <= 40)
);

-- Sin nombres repetidos (ignorando mayúsculas y espacios).
create unique index if not exists restaurants_name_unique on public.restaurants (lower(btrim(name)));

-- Historial de cambios para poder deshacer (solo visible desde el panel).
create table if not exists public.restaurant_history (
  id            bigint generated always as identity primary key,
  restaurant_id text not null,
  action        text not null check (action in ('create', 'update', 'delete')),
  before        jsonb,
  after         jsonb,
  changed_by    text not null default '',
  changed_at    timestamptz not null default now()
);
create index if not exists restaurant_history_restaurant_idx on public.restaurant_history (restaurant_id, changed_at desc);

-- RLS: la web solo puede LEER restaurantes. Crear, editar y borrar va por las funciones
-- de abajo, que exigen el código del grupo. El historial no es accesible desde la web.
alter table public.restaurants enable row level security;
alter table public.restaurant_history enable row level security;

drop policy if exists "restaurants_select_public" on public.restaurants;
create policy "restaurants_select_public" on public.restaurants
  for select to anon, authenticated using (true);

revoke all on public.restaurants from anon, authenticated;
grant select on public.restaurants to anon, authenticated;
revoke all on public.restaurant_history from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Código del grupo (se guarda solo su hash bcrypt)
-- ---------------------------------------------------------------------------
create or replace function private.set_edit_code(p_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(coalesce(p_code, '')) < 4 then
    raise exception 'El código debe tener al menos 4 caracteres';
  end if;
  insert into private.settings (key, value)
  values ('edit_code_hash', extensions.crypt(p_code, extensions.gen_salt('bf', 10)))
  on conflict (key) do update set value = excluded.value;
end $$;

create or replace function private.check_edit_code(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.settings s
    where s.key = 'edit_code_hash'
      and s.value = extensions.crypt(coalesce(p_code, ''), s.value)
  );
$$;

create or replace function private.require_edit_code(p_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.check_edit_code(p_code) then
    perform pg_sleep(1); -- frena los intentos a ciegas
    raise exception 'Código incorrecto' using errcode = '28000';
  end if;
end $$;

revoke all on function private.set_edit_code(text) from public, anon, authenticated;
revoke all on function private.check_edit_code(text) from public, anon, authenticated;
revoke all on function private.require_edit_code(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- API para la app (POST /rest/v1/rpc/<función>)
-- ---------------------------------------------------------------------------

-- ¿Es correcto el código? (para desbloquear la edición en el móvil)
create or replace function public.verify_edit_code(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if private.check_edit_code(p_code) then
    return true;
  end if;
  perform pg_sleep(1);
  return false;
end $$;

-- Crea (p_create = true) o edita un restaurante.
create or replace function public.save_restaurant(
  p_code   text,
  p_id     text,
  p_data   jsonb,
  p_author text default '',
  p_create boolean default false
) returns public.restaurants
language plpgsql security definer set search_path = '' as $$
declare
  v_old    public.restaurants;
  v_new    public.restaurants;
  v_id     text := p_id;
  v_n      int := 1;
  v_author text := left(btrim(coalesce(p_author, '')), 40);
  v_cats   text[] := coalesce(array(select distinct jsonb_array_elements_text(coalesce(p_data -> 'categories', '[]'::jsonb))), '{}');
  v_price  numeric := nullif(p_data ->> 'price', '')::numeric;
begin
  perform private.require_edit_code(p_code);

  if p_create then
    -- Si el id ya existe, añade sufijo: goiko → goiko-2.
    while exists (select 1 from public.restaurants r where r.id = v_id) loop
      v_n := v_n + 1;
      v_id := p_id || '-' || v_n;
    end loop;

    insert into public.restaurants (id, name, categories, neighborhood, address, price, maps_url, pending, notes, updated_by)
    values (
      v_id,
      btrim(p_data ->> 'name'),
      v_cats,
      btrim(coalesce(p_data ->> 'neighborhood', '')),
      btrim(coalesce(p_data ->> 'address', '')),
      v_price,
      btrim(coalesce(p_data ->> 'maps_url', '')),
      coalesce((p_data ->> 'pending')::boolean, false),
      btrim(coalesce(p_data ->> 'notes', '')),
      v_author
    )
    returning * into v_new;

    insert into public.restaurant_history (restaurant_id, action, before, after, changed_by)
    values (v_new.id, 'create', null, to_jsonb(v_new), v_author);
  else
    select * into v_old from public.restaurants r where r.id = p_id for update;
    if not found then
      raise exception 'Ese restaurante ya no existe' using errcode = 'P0002';
    end if;

    update public.restaurants r set
      name         = btrim(p_data ->> 'name'),
      categories   = v_cats,
      neighborhood = btrim(coalesce(p_data ->> 'neighborhood', '')),
      address      = btrim(coalesce(p_data ->> 'address', '')),
      price        = v_price,
      maps_url     = btrim(coalesce(p_data ->> 'maps_url', '')),
      pending      = coalesce((p_data ->> 'pending')::boolean, false),
      notes        = btrim(coalesce(p_data ->> 'notes', '')),
      updated_at   = now(),
      updated_by   = v_author
    where r.id = p_id
    returning * into v_new;

    insert into public.restaurant_history (restaurant_id, action, before, after, changed_by)
    values (v_new.id, 'update', to_jsonb(v_old), to_jsonb(v_new), v_author);
  end if;

  return v_new;
end $$;

-- Borra un restaurante (queda una copia en restaurant_history para recuperarlo).
create or replace function public.delete_restaurant(p_code text, p_id text, p_author text default '')
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_old public.restaurants;
begin
  perform private.require_edit_code(p_code);
  delete from public.restaurants r where r.id = p_id returning * into v_old;
  if not found then
    return false;
  end if;
  insert into public.restaurant_history (restaurant_id, action, before, after, changed_by)
  values (v_old.id, 'delete', to_jsonb(v_old), null, left(btrim(coalesce(p_author, '')), 40));
  return true;
end $$;

revoke all on function public.verify_edit_code(text) from public;
revoke all on function public.save_restaurant(text, text, jsonb, text, boolean) from public;
revoke all on function public.delete_restaurant(text, text, text) from public;
grant execute on function public.verify_edit_code(text) to anon, authenticated;
grant execute on function public.save_restaurant(text, text, jsonb, text, boolean) to anon, authenticated;
grant execute on function public.delete_restaurant(text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Restaurantes iniciales (solo se insertan si no existen)
-- ---------------------------------------------------------------------------
insert into public.restaurants (id, name, categories, neighborhood) values
  ('goiko',             'Goiko',             '{hamburguesas}',            ''),
  ('nola',              'Nola',              '{hamburguesas}',            ''),
  ('freddies',          'Freddies',          '{hamburguesas}',            ''),
  ('mai-tai',           'Mai Tai',           '{hamburguesas}',            ''),
  ('dalay',             'Dalay',             '{hamburguesas,bocadillos}', 'Valdespartera'),
  ('nomada',            'Nomada',            '{bocadillos}',              ''),
  ('vina-de-tito',      'Viña de Tito',      '{bocadillos}',              ''),
  ('cebrian',           'Cebrian',           '{bocadillos}',              ''),
  ('grosso-napoletano', 'Grosso Napoletano', '{pizzas}',                  ''),
  ('la-mafia',          'La Mafia',          '{pizzas}',                  ''),
  ('pizzeria-bruno',    'Pizzeria Bruno',    '{pizzas}',                  ''),
  ('la-amiga-lyn',      'La Amiga (Lyn)',    '{}',                        ''),
  ('suspiros-de-maxi',  'Suspiros de Maxi',  '{}',                        ''),
  ('zizpizape',         'Zizpizape',         '{}',                        '')
on conflict (id) do nothing;

-- Que la API vea las tablas y funciones nuevas al momento.
notify pgrst, 'reload schema';
