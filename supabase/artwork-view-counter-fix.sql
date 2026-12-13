-- SMACZKI24h: trwała naprawa licznika odsłon i prywatnej historii odwiedzin.
-- Bez kasowania ani zerowania dotychczasowych liczników.
-- Odsłona danego obrazka z danego IP jest naliczana maksymalnie raz na 2 minuty.
-- Surowe adresy IP nie są zapisywane; używany jest skrót SHA-256.

alter table private.artwork_ip_views
  add column if not exists last_seen_at timestamptz;

update private.artwork_ip_views
set last_seen_at = first_seen_at
where last_seen_at is null;

create table if not exists public.artwork_view_events (
  id bigint generated always as identity primary key,
  artwork_id text not null,
  artwork_title text not null default '',
  viewer_hash text not null,
  viewed_at timestamptz not null default now(),
  user_agent text null
);

create index if not exists artwork_view_events_viewed_at_idx
  on public.artwork_view_events (viewed_at desc);
create index if not exists artwork_view_events_artwork_id_idx
  on public.artwork_view_events (artwork_id, viewed_at desc);

alter table public.artwork_view_events enable row level security;
revoke all on public.artwork_view_events from public, anon, authenticated;
grant all on public.artwork_view_events to service_role;

create or replace function public.register_artwork_view(
  p_artwork_id text,
  p_ip_hash text,
  p_artwork_title text default '',
  p_user_agent text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_ip_count integer;
  v_counted boolean;
  v_total bigint;
begin
  if p_artwork_id is null or length(btrim(p_artwork_id)) < 1 or length(p_artwork_id) > 120
     or p_ip_hash is null or length(p_ip_hash) <> 64 then
    raise exception 'Invalid input';
  end if;

  insert into private.artwork_ip_views (artwork_id, ip_hash, first_seen_at, last_seen_at, view_count)
  values (p_artwork_id, p_ip_hash, v_now, v_now, 1)
  on conflict (artwork_id, ip_hash) do update
    set view_count = case
          when private.artwork_ip_views.last_seen_at <= v_now - interval '2 minutes'
            then private.artwork_ip_views.view_count + 1
          else private.artwork_ip_views.view_count
        end,
        last_seen_at = case
          when private.artwork_ip_views.last_seen_at <= v_now - interval '2 minutes'
            then v_now
          else private.artwork_ip_views.last_seen_at
        end
  returning view_count, (last_seen_at = v_now)
  into v_ip_count, v_counted;

  if v_counted then
    insert into public.artwork_view_counts (artwork_id, views)
    values (p_artwork_id, 1)
    on conflict (artwork_id) do update
      set views = public.artwork_view_counts.views + 1
    returning views into v_total;

    insert into public.artwork_view_events (artwork_id, artwork_title, viewer_hash, viewed_at, user_agent)
    values (p_artwork_id, left(coalesce(p_artwork_title, ''), 300), p_ip_hash, v_now, left(coalesce(p_user_agent, ''), 500));
  else
    select coalesce(c.views, 0) into v_total
    from public.artwork_view_counts c
    where c.artwork_id = p_artwork_id;
    v_total := coalesce(v_total, 0);
  end if;

  return jsonb_build_object(
    'viewCount', v_ip_count,
    'counted', v_counted,
    'totalViews', coalesce(v_total, 0)
  );
end;
$function$;

revoke all on function public.register_artwork_view(text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_artwork_view(text, text, text, text) to service_role;

create or replace function public.admin_list_artwork_view_events(p_limit integer default 200)
returns table (
  event_id bigint,
  artwork_id text,
  artwork_title text,
  viewed_at timestamptz,
  viewer_email text,
  viewer_type text,
  user_agent text
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not coalesce(public.is_site_admin(), false) then
    raise exception 'Administrator access required';
  end if;
  return query
    select e.id, e.artwork_id, e.artwork_title, e.viewed_at,
           null::text,
           ('Odwiedzający #' || upper(substr(e.viewer_hash, 1, 6)))::text,
           e.user_agent
    from public.artwork_view_events e
    order by e.viewed_at desc
    limit greatest(1, least(coalesce(p_limit, 200), 1000));
end;
$function$;

revoke all on function public.admin_list_artwork_view_events(integer) from public, anon;
grant execute on function public.admin_list_artwork_view_events(integer) to authenticated;

-- Wyłącz stary, publicznie dostępny zapis licznika, który omijał kontrolę IP.
revoke all on function public.record_public_artwork_view(text) from public, anon, authenticated;
