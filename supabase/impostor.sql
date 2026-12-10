-- ============================================================================
--  ¿Dónde cenamos? — palabras del grupo para El Impostor
--  Requiere haber ejecutado antes supabase/restaurants.sql y supabase/group.sql.
--  Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
--  Solo crea una tabla nueva; no toca nada de lo que ya existe.
--  Se puede ejecutar varias veces sin perder datos.
-- ============================================================================

create table if not exists public.impostor_words (
  id         uuid primary key default gen_random_uuid(),
  word       text not null check (char_length(btrim(word)) between 1 and 40),
  hint       text not null default '' check (char_length(hint) <= 40),
  created_by text not null default '' check (char_length(created_by) <= 40),
  created_at timestamptz not null default now()
);
create unique index if not exists impostor_words_word_unique on public.impostor_words (lower(btrim(word)));

-- Leer todos; añadir, editar o borrar solo con el código del grupo. Cada cambio queda en el historial.
alter table public.impostor_words enable row level security;
drop policy if exists impostor_words_read on public.impostor_words;
drop policy if exists impostor_words_insert on public.impostor_words;
drop policy if exists impostor_words_update on public.impostor_words;
drop policy if exists impostor_words_delete on public.impostor_words;
create policy impostor_words_read on public.impostor_words for select to anon, authenticated using (true);
create policy impostor_words_insert on public.impostor_words for insert to anon, authenticated with check ((select public.group_code_ok()));
create policy impostor_words_update on public.impostor_words for update to anon, authenticated using ((select public.group_code_ok())) with check ((select public.group_code_ok()));
create policy impostor_words_delete on public.impostor_words for delete to anon, authenticated using ((select public.group_code_ok()));
revoke all on public.impostor_words from anon, authenticated;
grant select, insert, update, delete on public.impostor_words to anon, authenticated;

drop trigger if exists impostor_words_history on public.impostor_words;
create trigger impostor_words_history after insert or update or delete on public.impostor_words
  for each row execute function private.log_change();

notify pgrst, 'reload schema';
