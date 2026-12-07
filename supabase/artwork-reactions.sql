create table if not exists public.artwork_reactions (
  artwork_id text not null check (char_length(artwork_id) between 1 and 120),
  visitor_id uuid not null,
  reaction text not null check (reaction in ('like','dislike')),
  created_at timestamptz not null default now(),
  primary key (artwork_id, visitor_id)
);

alter table public.artwork_reactions enable row level security;

drop policy if exists "Public can read artwork reactions" on public.artwork_reactions;
create policy "Public can read artwork reactions"
  on public.artwork_reactions for select
  to anon, authenticated
  using (true);

grant select on public.artwork_reactions to anon, authenticated;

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
begin
  if p_artwork_id is null or char_length(p_artwork_id) < 1
     or char_length(p_artwork_id) > 120
     or p_visitor_id is null
     or p_reaction not in ('like', 'dislike') then
    raise exception 'Invalid reaction';
  end if;

  insert into public.artwork_reactions (artwork_id, visitor_id, reaction)
  values (p_artwork_id, p_visitor_id, p_reaction)
  on conflict (artwork_id, visitor_id) do nothing;

  select r.reaction into v_reaction
  from public.artwork_reactions r
  where r.artwork_id = p_artwork_id
    and r.visitor_id = p_visitor_id;

  return v_reaction;
end;
$function$;

revoke all on function public.record_artwork_reaction(text, uuid, text) from public;
grant execute on function public.record_artwork_reaction(text, uuid, text) to anon, authenticated;
