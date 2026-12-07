-- SMACZKI: 2-minutowe okno wyświetlania obrazka na adres IP.
-- Czas rozpoczyna się przy pierwszym wyświetleniu danego obrazka z danego IP.
-- Zachowujemy istniejące first_seen_at, więc odświeżenia nie resetują limitu.

create or replace function public.claim_artwork_ip_view_window(p_artwork_id text, p_ip_hash text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_expires_at timestamptz;
begin
  if p_artwork_id is null or length(p_artwork_id) < 1 or length(p_artwork_id) > 120
     or p_ip_hash is null or length(p_ip_hash) <> 64 then
    raise exception 'Invalid input';
  end if;

  insert into private.artwork_ip_views (artwork_id, ip_hash)
  values (p_artwork_id, p_ip_hash)
  on conflict (artwork_id, ip_hash) do nothing;

  select first_seen_at + interval '2 minutes'
    into v_expires_at
  from private.artwork_ip_views
  where artwork_id = p_artwork_id and ip_hash = p_ip_hash;

  return v_expires_at;
end;
$function$;

revoke all on function public.claim_artwork_ip_view_window(text, text) from public, anon, authenticated;
grant execute on function public.claim_artwork_ip_view_window(text, text) to service_role;
