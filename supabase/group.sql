-- ============================================================================
--  ¿Dónde cenamos? — cuentas, porras y rankings del grupo
--  Requiere haber ejecutado antes supabase/restaurants.sql (código del grupo).
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Se puede ejecutar varias veces sin perder datos.
--
--  Seguridad: cualquiera puede LEER; para crear, editar o borrar, la app manda el código
--  del grupo en la cabecera `x-group-code` y las reglas RLS lo comprueban (bcrypt).
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ¿La petición trae el código del grupo correcto? (cabecera x-group-code)
create or replace function public.group_code_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.check_edit_code(nullif(current_setting('request.headers', true), '')::json ->> 'x-group-code');
$$;
revoke all on function public.group_code_ok() from public;
grant execute on function public.group_code_ok() to anon, authenticated;

-- Historial de todos los cambios (solo visible desde el panel), para poder deshacer.
create table if not exists public.app_history (
  id         bigint generated always as identity primary key,
  tbl        text not null,
  row_id     text not null,
  action     text not null,
  before     jsonb,
  after      jsonb,
  changed_at timestamptz not null default now()
);
alter table public.app_history enable row level security;
revoke all on public.app_history from anon, authenticated;

create or replace function private.log_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_history (tbl, row_id, action, before, after)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', ''),
    lower(tg_op),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 💸 Cuentas (tipo Tricount)
-- ---------------------------------------------------------------------------
create table if not exists public.tabs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  emoji      text not null default '🧾' check (char_length(emoji) <= 16),
  members    text[] not null default '{}' check (cardinality(members) <= 40),
  archived   boolean not null default false,
  created_by text not null default '' check (char_length(created_by) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tab_expenses (
  id           uuid primary key default gen_random_uuid(),
  tab_id       uuid not null references public.tabs (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 80),
  amount_cents integer not null check (amount_cents > 0 and amount_cents < 10000000),
  payer        text not null check (char_length(btrim(payer)) between 1 and 40),
  -- Lo que le toca a cada uno, en céntimos: {"Guille": 334, "Nacho": 333, ...}
  shares       jsonb not null,
  kind         text not null default 'expense' check (kind in ('expense', 'transfer')),
  spent_at     timestamptz not null default now(),
  created_by   text not null default '' check (char_length(created_by) <= 40),
  created_at   timestamptz not null default now()
);
create index if not exists tab_expenses_tab_idx on public.tab_expenses (tab_id, spent_at desc);

-- Los repartos tienen que cuadrar al céntimo y ser de gente de la cuenta.
create or replace function private.check_expense()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_members text[];
  v_sum     bigint := 0;
  v_key     text;
  v_val     jsonb;
begin
  select t.members into v_members from public.tabs t where t.id = new.tab_id;
  if jsonb_typeof(new.shares) <> 'object' or new.shares = '{}'::jsonb then
    raise exception 'El gasto tiene que repartirse entre alguien';
  end if;
  if not (new.payer = any (v_members)) then
    raise exception '% no está en esta cuenta', new.payer;
  end if;
  for v_key, v_val in select * from jsonb_each(new.shares) loop
    if not (v_key = any (v_members)) then
      raise exception '% no está en esta cuenta', v_key;
    end if;
    if jsonb_typeof(v_val) <> 'number' or (v_val #>> '{}')::numeric < 0 or (v_val #>> '{}')::numeric <> trunc((v_val #>> '{}')::numeric) then
      raise exception 'Reparto no válido';
    end if;
    v_sum := v_sum + (v_val #>> '{}')::bigint;
  end loop;
  if v_sum <> new.amount_cents then
    raise exception 'El reparto (% céntimos) no cuadra con el total (%)', v_sum, new.amount_cents;
  end if;
  return new;
end $$;

drop trigger if exists tab_expenses_check on public.tab_expenses;
create trigger tab_expenses_check before insert or update on public.tab_expenses
  for each row execute function private.check_expense();

-- No se puede quitar de la cuenta a alguien que ya tiene gastos.
create or replace function private.check_tab_members()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_missing text;
begin
  new.updated_at := now();
  select x into v_missing from (
    select e.payer as x from public.tab_expenses e where e.tab_id = new.id
    union
    select jsonb_object_keys(e.shares) from public.tab_expenses e where e.tab_id = new.id
  ) s where not (s.x = any (new.members)) limit 1;
  if v_missing is not null then
    raise exception 'No se puede quitar a % porque tiene gastos en la cuenta', v_missing;
  end if;
  return new;
end $$;

drop trigger if exists tabs_members_check on public.tabs;
create trigger tabs_members_check before update on public.tabs
  for each row execute function private.check_tab_members();

-- ---------------------------------------------------------------------------
-- 🎯 Porras
-- ---------------------------------------------------------------------------
create table if not exists public.bets (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(btrim(title)) between 1 and 120),
  details        text not null default '' check (char_length(details) <= 500),
  kind           text not null default 'options' check (kind in ('options', 'number')),
  options        text[] not null default '{}' check (cardinality(options) <= 12),
  stake          text not null default '' check (char_length(stake) <= 80),
  closes_at      timestamptz,
  status         text not null default 'open' check (status in ('open', 'closed', 'resolved')),
  result_option  integer,
  result_number  numeric,
  created_by     text not null default '' check (char_length(created_by) <= 40),
  created_at     timestamptz not null default now(),
  resolved_at    timestamptz,
  constraint bets_options_ok check (kind <> 'options' or cardinality(options) >= 2),
  constraint bets_result_ok check (
    status <> 'resolved'
    or (kind = 'options' and result_option between 0 and cardinality(options) - 1)
    or (kind = 'number' and result_number is not null))
);

create table if not exists public.bet_picks (
  id           uuid primary key default gen_random_uuid(),
  bet_id       uuid not null references public.bets (id) on delete cascade,
  author       text not null check (char_length(btrim(author)) between 1 and 40),
  author_key   text generated always as (lower(btrim(author))) stored,
  option_index integer,
  number_value numeric,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint bet_picks_one_per_person unique (bet_id, author_key)
);

-- Solo se puede apostar en porras abiertas, y la apuesta tiene que encajar con la porra.
create or replace function private.check_pick()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_bet public.bets;
begin
  select * into v_bet from public.bets b where b.id = new.bet_id;
  if v_bet.status <> 'open' or (v_bet.closes_at is not null and v_bet.closes_at < now()) then
    raise exception 'La porra ya está cerrada';
  end if;
  if v_bet.kind = 'options' and (new.option_index is null or new.option_index not between 0 and cardinality(v_bet.options) - 1) then
    raise exception 'Elige una de las opciones';
  end if;
  if v_bet.kind = 'number' and new.number_value is null then
    raise exception 'Pon un número';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists bet_picks_check on public.bet_picks;
create trigger bet_picks_check before insert or update on public.bet_picks
  for each row execute function private.check_pick();

-- ---------------------------------------------------------------------------
-- 🏆 Rankings
-- ---------------------------------------------------------------------------
create table if not exists public.rank_games (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  emoji      text not null default '🎮' check (char_length(emoji) <= 16),
  created_by text not null default '' check (char_length(created_by) <= 40),
  created_at timestamptz not null default now()
);
create unique index if not exists rank_games_name_unique on public.rank_games (lower(btrim(name)));

create table if not exists public.rank_matches (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.rank_games (id) on delete cascade,
  -- [{"name": "Guille", "place": 1}, {"name": "Nacho", "place": 2}, ...] (empates = mismo puesto)
  results    jsonb not null check (jsonb_typeof(results) = 'array' and jsonb_array_length(results) between 2 and 30),
  note       text not null default '' check (char_length(note) <= 200),
  played_at  timestamptz not null default now(),
  created_by text not null default '' check (char_length(created_by) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists rank_matches_game_idx on public.rank_matches (game_id, played_at);

insert into public.rank_games (name, emoji) values
  ('Impostor', '🕵️'), ('FIFA', '⚽'), ('Pádel', '🎾'), ('Mus', '🃏')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Permisos: leer todos; escribir solo con el código del grupo
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['tabs', 'tab_expenses', 'bets', 'bet_picks', 'rank_games', 'rank_matches'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_read', t);
    -- (select …) hace que el código se compruebe una vez por petición, no por fila.
    execute format('create policy %I on public.%I for insert to anon, authenticated with check ((select public.group_code_ok()))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to anon, authenticated using ((select public.group_code_ok())) with check ((select public.group_code_ok()))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to anon, authenticated using ((select public.group_code_ok()))', t || '_delete', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('drop trigger if exists %I on public.%I', t || '_history', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.log_change()', t || '_history', t);
  end loop;
end $$;


notify pgrst, 'reload schema';
