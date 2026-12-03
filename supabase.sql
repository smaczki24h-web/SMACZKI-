-- SMACZEK: uruchom cały skrypt w Supabase SQL Editor.
create table if not exists public.artworks (
 id uuid primary key default gen_random_uuid(), title text not null, description text default '', image_url text not null, image_path text, publish_at timestamptz not null default now(), published boolean not null default true, views integer not null default 0, created_at timestamptz not null default now()
);
alter table public.artworks enable row level security;
drop policy if exists "Public can view published artworks" on public.artworks;
create policy "Public can view published artworks" on public.artworks for select to anon, authenticated using (published = true);
drop policy if exists "Admins manage artworks" on public.artworks;
create policy "Admins manage artworks" on public.artworks for all to authenticated using (true) with check (true);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('artworks','artworks',true,10485760,array['image/jpeg','image/png','image/webp','image/gif']) on conflict (id) do nothing;
drop policy if exists "Public read artwork images" on storage.objects;
create policy "Public read artwork images" on storage.objects for select using (bucket_id='artworks');
drop policy if exists "Authenticated upload artwork images" on storage.objects;
create policy "Authenticated upload artwork images" on storage.objects for insert to authenticated with check (bucket_id='artworks');
drop policy if exists "Authenticated delete artwork images" on storage.objects;
create policy "Authenticated delete artwork images" on storage.objects for delete to authenticated using (bucket_id='artworks');
create or replace function public.increment_artwork_views(p_id uuid) returns void language sql security definer set search_path=public as $$ update public.artworks set views=views+1 where id=p_id and published=true and publish_at<=now(); $$;
grant execute on function public.increment_artwork_views(uuid) to anon, authenticated;
