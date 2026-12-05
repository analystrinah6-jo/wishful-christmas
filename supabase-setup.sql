-- Run this in your Supabase project's SQL Editor.
create table if not exists public.christmas_rooms (
  id text primary key,
  name text not null,
  theme text not null default 'classic',
  created_at timestamptz not null default now()
);

create table if not exists public.christmas_wishes (
  id text primary key,
  room_id text not null references public.christmas_rooms(id) on delete cascade,
  author_name text not null,
  message text not null,
  emoji text default '⭐',
  created_at timestamptz not null default now()
);

alter table public.christmas_rooms enable row level security;
alter table public.christmas_wishes enable row level security;

-- Public demo policies: anyone with the project URL/key can read rooms and add wishes.
-- For a production site, add authentication, rate limiting and stricter validation.
create policy "Public can read rooms" on public.christmas_rooms for select using (true);
create policy "Public can create rooms" on public.christmas_rooms for insert with check (true);
create policy "Public can update rooms" on public.christmas_rooms for update using (true) with check (true);
create policy "Public can read wishes" on public.christmas_wishes for select using (true);
create policy "Public can add wishes" on public.christmas_wishes for insert with check (true);
