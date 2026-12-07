-- IBfy Supabase Schema & Row-Level Security (RLS)
-- Run this in your Supabase Project -> SQL Editor.

-- 1. Public User & Creator Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  role text not null default 'user' check (role in ('admin', 'user')),
  bio text not null default '',
  contact text not null default '',
  avatar_url text,
  banner_url text,
  links jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are publicly readable"
on public.profiles for select
to anon, authenticated
using (true);

create policy "Users can insert their own profile"
on public.profiles for insert
to authenticated
with check ((select auth.uid()) = id and role = 'user');

create policy "Users can update their own profile without escalating role"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check (
  (select auth.uid()) = id
  and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
);

-- Automatically create profile on signup and assign admin role to pteyra@gmail.com (YaBoiPolygon)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base_username text;
  assigned_role text;
begin
  assigned_role := case when lower(new.email) = 'pteyra@gmail.com' then 'admin' else 'user' end;
  base_username := case
    when lower(new.email) = 'pteyra@gmail.com' then 'yaboipolygon'
    else lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), '[^a-z0-9_-]', '', 'g'))
  end;
  if base_username = '' or (base_username = 'yaboipolygon' and assigned_role <> 'admin') then
    base_username := 'user_' || substr(new.id::text, 1, 8);
  end if;
  insert into public.profiles (id, username, display_name, role, bio, contact, links)
  values (
    new.id,
    base_username,
    coalesce(new.raw_user_meta_data->>'display_name', case when assigned_role = 'admin' then 'YaBoiPolygon' else base_username end),
    assigned_role,
    case when assigned_role = 'admin' then 'Creator of IBfy — IB HL audio revision playlists, question banks & past papers.' else '' end,
    case when assigned_role = 'admin' then 'pteyra@gmail.com' else '' end,
    '[]'::jsonb
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Per-User Private Library State (pins, custom covers, progress, question marks)
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  library jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;

create policy "Users can read their own state"
on public.user_state for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can upsert their own state"
on public.user_state for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own state"
on public.user_state for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- 3. Public & Private User Playlists
create table if not exists public.playlists (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  owner_username text not null,
  owner_display_name text not null,
  name text not null,
  description text not null default '',
  track_ids jsonb not null default '[]'::jsonb,
  color text not null default '#ff8a1f',
  cover_url text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.playlists enable row level security;
create index if not exists playlists_user_id_idx on public.playlists(user_id);
create index if not exists playlists_is_public_idx on public.playlists(is_public);

create policy "Public or own playlists are viewable"
on public.playlists for select
to anon, authenticated
using (is_public = true or (select auth.uid()) = user_id);

create policy "Users can insert their own playlists"
on public.playlists for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own playlists"
on public.playlists for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own playlists"
on public.playlists for delete
to authenticated
using ((select auth.uid()) = user_id);

grant select on public.profiles, public.playlists to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select, insert, update on public.user_state to authenticated;
grant insert, update, delete on public.playlists to authenticated;
