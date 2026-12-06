-- SMACZKI: historia wyświetleń obrazów
-- Uruchom jednorazowo w Supabase SQL Editor.
create table if not exists public.artwork_view_events (
  id bigint generated always as identity primary key,
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  viewer_user_id uuid null references auth.users(id) on delete set null,
  viewed_at timestamptz not null default now(),
  user_agent text null
);

create index if not exists artwork_view_events_viewed_at_idx
  on public.artwork_view_events (viewed_at desc);
create index if not exists artwork_view_events_artwork_id_idx
  on public.artwork_view_events (artwork_id, viewed_at desc);

alter table public.artwork_view_events enable row level security;
revoke all on public.artwork_view_events from anon, authenticated;

create or replace function public.record_artwork_view_event(p_artwork_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_agent text;
begin
  -- Nie rejestruj odsłon zalogowanego administratora.
  if auth.uid() is not null and coalesce(public.is_site_admin(), false) then
    return;
  end if;
  if not exists (select 1 from public.artworks a where a.id = p_artwork_id) then
    return;
  end if;
  begin
    v_user_agent := left(
      coalesce((nullif(current_setting('request.headers', true), '')::jsonb ->> 'user-agent'), ''),
      500
    );
  exception when others then
    v_user_agent := null;
  end;
  insert into public.artwork_view_events (artwork_id, viewer_user_id, user_agent)
  values (p_artwork_id, auth.uid(), v_user_agent);
end;
$$;

create or replace function public.admin_list_artwork_view_events(p_limit integer default 200)
returns table (
  event_id bigint,
  artwork_id uuid,
  artwork_title text,
  viewed_at timestamptz,
  viewer_email text,
  viewer_type text,
  user_agent text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_site_admin(), false) then
    raise exception 'Administrator access required';
  end if;
  return query
    select e.id, e.artwork_id, a.title::text, e.viewed_at,
           u.email::text,
           case when e.viewer_user_id is null then 'Anonimowy odwiedzający'
                else 'Zalogowany użytkownik' end,
           e.user_agent
    from public.artwork_view_events e
    join public.artworks a on a.id = e.artwork_id
    left join auth.users u on u.id = e.viewer_user_id
    order by e.viewed_at desc
    limit greatest(1, least(coalesce(p_limit, 200), 1000));
end;
$$;

revoke all on function public.record_artwork_view_event(uuid) from public;
grant execute on function public.record_artwork_view_event(uuid) to anon, authenticated;
revoke all on function public.admin_list_artwork_view_events(integer) from public, anon;
grant execute on function public.admin_list_artwork_view_events(integer) to authenticated;
