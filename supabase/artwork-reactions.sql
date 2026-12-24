create table if not exists public.artwork_reactions (
  artwork_id text not null check (char_length(artwork_id) between 1 and 120),
  visitor_id uuid not null,
  reaction text not null check (reaction in ('happy','neutral','sad')),
  created_at timestamptz not null default now(),
  primary key (artwork_id, visitor_id)
);

-- Migracja istniejącej tabeli: zachowaj wcześniejsze głosy, przypisując
-- polubienia do 😃, a negatywne oceny do 😢.
alter table public.artwork_reactions drop constraint if exists artwork_reactions_reaction_check;
update public.artwork_reactions set reaction = 'happy' where reaction = 'like';
update public.artwork_reactions set reaction = 'sad' where reaction = 'dislike';
alter table public.artwork_reactions
  add constraint artwork_reactions_reaction_check check (reaction in ('happy','neutral','sad'));

alter table public.artwork_reactions enable row level security;

drop policy if exists "Public can read artwork reactions" on public.artwork_reactions;
create policy "Public can read artwork reactions"
  on public.artwork_reactions for select
  to anon, authenticated
  using (true);

grant select on public.artwork_reactions to anon, authenticated;

-- Serwerowo odczytujemy IP klienta z nagłówka X-Forwarded-For ustawianego
-- przez bramę Supabase. Brak IP oznacza brak zgody na reakcję.
create or replace function public.can_react_from_this_ip()
returns boolean
language sql
stable
set search_path = ''
as $function$
  select coalesce(
    nullif(
      btrim(split_part(
        current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for',
        ',',
        1
      )),
      ''
    )::inet <> inet '46.227.240.65',
    false
  );
$function$;

revoke all on function public.can_react_from_this_ip() from public;
grant execute on function public.can_react_from_this_ip() to anon, authenticated;

-- Polubienia zapisuje wyłącznie funkcja SECURITY DEFINER poniżej.
-- Klient nie może ominąć blokady przez bezpośredni INSERT do tabeli.
revoke insert on table public.artwork_likes from public, anon, authenticated;
drop policy if exists "Visitors can like artworks" on public.artwork_likes;

create or replace function public.record_artwork_reaction(
  p_artwork_id text,
  p_visitor_id uuid,
  p_reaction text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_reaction text;
  v_client_ip inet;
begin
  v_client_ip := nullif(
    btrim(split_part(
      current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for',
      ',',
      1
    )),
    ''
  )::inet;

  if v_client_ip is null then
    raise exception 'Unable to verify client IP';
  end if;

  if v_client_ip = inet '46.227.240.65' then
    raise exception 'Reactions are disabled for this IP address';
  end if;

  if p_artwork_id is null or char_length(p_artwork_id) < 1
     or char_length(p_artwork_id) > 120
     or p_visitor_id is null
     or p_reaction not in ('happy', 'neutral', 'sad') then
    raise exception 'Invalid reaction';
  end if;

  insert into public.artwork_reactions (artwork_id, visitor_id, reaction)
  values (p_artwork_id, p_visitor_id, p_reaction)
  on conflict (artwork_id, visitor_id) do nothing;

  if found and p_reaction = 'happy' then
    insert into public.artwork_likes (artwork_id, visitor_id)
    values (p_artwork_id, p_visitor_id)
    on conflict (artwork_id, visitor_id) do nothing;
  end if;

  select r.reaction into v_reaction
  from public.artwork_reactions r
  where r.artwork_id = p_artwork_id
    and r.visitor_id = p_visitor_id;

  return v_reaction;
end;
$function$;

revoke all on function public.record_artwork_reaction(text, uuid, text) from public;
grant execute on function public.record_artwork_reaction(text, uuid, text) to anon, authenticated;
