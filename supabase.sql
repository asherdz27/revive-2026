-- REVIVE 2026 tracker: database setup.
-- Run this whole file in Supabase -> SQL Editor. It is safe to run again after app updates.
-- (First time only: also run seed.sql afterwards.)

create table if not exists slots (
  id text primary key,
  start_min int not null default 0,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists event (
  id int primary key check (id = 1),
  data jsonb not null default '{}'::jsonb
);
create table if not exists admins (email text primary key);
create table if not exists secrets (key text primary key, value text not null);
-- Welcomers list and Refreshments (people in charge + snack boxes made) are stored here.
create table if not exists extras (id text primary key, data jsonb not null default '{}'::jsonb);

alter table slots   enable row level security;
alter table event   enable row level security;
alter table admins  enable row level security;
alter table secrets enable row level security;
alter table extras  enable row level security;

-- Who is an admin: a signed-in user whose email is listed in the admins table.
create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Admins can read and change everything. Nobody else can touch the tables directly.
drop policy if exists admin_slots   on slots;
drop policy if exists admin_event   on event;
drop policy if exists admin_admins  on admins;
drop policy if exists admin_secrets on secrets;
drop policy if exists admin_extras  on extras;
create policy admin_slots   on slots   for all to authenticated using (is_admin()) with check (is_admin());
create policy admin_event   on event   for all to authenticated using (is_admin()) with check (is_admin());
create policy admin_admins  on admins  for all to authenticated using (is_admin()) with check (is_admin());
create policy admin_secrets on secrets for all to authenticated using (is_admin()) with check (is_admin());
create policy admin_extras  on extras  for all to authenticated using (is_admin()) with check (is_admin());

-- Viewers have no table access. They can only call this function with the right passcode (read-only).
create or replace function viewer_schedule(passcode text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if passcode is null or passcode is distinct from (select value from secrets where key = 'viewer_passcode') then
    perform pg_sleep(1);  -- slows down passcode guessing
    raise exception 'invalid passcode';
  end if;
  return jsonb_build_object(
    'event', (select data from event where id = 1),
    'slots', coalesce((select jsonb_agg(s.data || jsonb_build_object('id', s.id) order by s.start_min) from slots s), '[]'::jsonb),
    'extras', coalesce((select jsonb_object_agg(e.id, e.data) from extras e), '{}'::jsonb)
  );
end $$;
revoke all on function viewer_schedule(text) from public;
grant execute on function viewer_schedule(text) to anon, authenticated;
-- Needed when "Grant API access to new tables automatically" is off in Supabase. Row Level Security above still decides who can do what.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on slots, event, admins, secrets, extras to authenticated;
grant execute on function is_admin() to authenticated;

-- File uploads for songs (PDF, PowerPoint, Word, images; max 25 MB each).
-- Files get a random, unguessable address that is only revealed to people who pass the viewer passcode.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('song-files', 'song-files', true, 26214400, array[
  'application/pdf','application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.presentation','image/png','image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 26214400, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins upload song files" on storage.objects;
drop policy if exists "admins update song files" on storage.objects;
drop policy if exists "admins delete song files" on storage.objects;
create policy "admins upload song files" on storage.objects for insert to authenticated with check (bucket_id = 'song-files' and is_admin());
create policy "admins update song files" on storage.objects for update to authenticated using (bucket_id = 'song-files' and is_admin());
create policy "admins delete song files" on storage.objects for delete to authenticated using (bucket_id = 'song-files' and is_admin());
