-- ============================================================================
-- Tharanithan Portfolio — Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again: every statement is idempotent.
--
-- What it creates
--   • public.admins        who may manage projects (you add yourself once)
--   • public.projects      every project shown on the site
--   • public.messages      contact-form submissions
--   • storage buckets      project-media (public)  and  project-zips (private)
--   • row-level security   visitors read published projects only;
--                          only admins can create, edit, delete or upload
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- admins ----
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- SECURITY DEFINER so policies can call it without exposing the admins table.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins can see themselves" on public.admins;
create policy "admins can see themselves" on public.admins
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: admins are added only from the SQL editor.

-- -------------------------------------------------------------- projects ----
create table if not exists public.projects (
  id                uuid primary key default gen_random_uuid(),
  title             text not null check (char_length(title) between 1 and 160),
  short_description text not null default '' check (char_length(short_description) <= 400),
  full_description  text not null default '' check (char_length(full_description) <= 20000),
  category          text not null default '' check (char_length(category) <= 60),
  languages         text[] not null default '{}',
  technologies      text[] not null default '{}',
  -- Storage paths inside the project-media bucket, or full https:// URLs.
  thumbnail_path    text,
  screenshot_paths  text[] not null default '{}',
  video_path        text,
  doc_path          text,
  -- Path inside the private project-zips bucket.
  zip_path          text,
  zip_public        boolean not null default false,
  github_url        text check (github_url is null or github_url ~* '^https://'),
  live_url          text check (live_url is null or live_url ~* '^https?://'),
  video_url         text check (video_url is null or video_url ~* '^https://'),
  start_date        date,
  end_date          date,
  status            text not null default 'in_progress'
                    check (status in ('completed', 'in_progress', 'upcoming')),
  featured          boolean not null default false,
  hidden            boolean not null default false,
  published         boolean not null default false,
  sort_order        integer not null default 0,
  github_meta       jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint projects_dates_ok check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists projects_public_idx on public.projects (published, hidden, sort_order);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

alter table public.projects enable row level security;

drop policy if exists "visitors read published projects" on public.projects;
create policy "visitors read published projects" on public.projects
  for select to anon, authenticated
  using ((published and not hidden) or public.is_admin());

drop policy if exists "admins insert projects" on public.projects;
create policy "admins insert projects" on public.projects
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admins update projects" on public.projects;
create policy "admins update projects" on public.projects
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete projects" on public.projects;
create policy "admins delete projects" on public.projects
  for delete to authenticated using (public.is_admin());

-- Save a new manual order in one call: ids in the order they should appear.
create or replace function public.reorder_projects(ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  update public.projects p
     set sort_order = o.ord
    from unnest(ids) with ordinality as o(id, ord)
   where p.id = o.id;
end $$;
revoke all on function public.reorder_projects(uuid[]) from public;
grant execute on function public.reorder_projects(uuid[]) to authenticated;

-- -------------------------------------------------------------- messages ----
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message    text not null check (char_length(message) between 1 and 5000),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;

drop policy if exists "anyone can send a message" on public.messages;
create policy "anyone can send a message" on public.messages
  for insert to anon, authenticated with check (is_read = false);

drop policy if exists "admins read messages" on public.messages;
create policy "admins read messages" on public.messages
  for select to authenticated using (public.is_admin());

drop policy if exists "admins update messages" on public.messages;
create policy "admins update messages" on public.messages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete messages" on public.messages;
create policy "admins delete messages" on public.messages
  for delete to authenticated using (public.is_admin());

-- --------------------------------------------------------------- storage ----
-- project-media: thumbnails, screenshots, demo videos, documentation PDFs (public read)
-- project-zips : source ZIPs (private; downloadable only when you enable it per project)
-- 50 MB is the largest single file the Supabase free plan accepts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-media', 'project-media', true, 52428800,
   array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
         'video/mp4', 'video/webm', 'application/pdf']),
  ('project-zips', 'project-zips', false, 52428800,
   array['application/zip', 'application/x-zip-compressed'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins manage project files" on storage.objects;
create policy "admins manage project files" on storage.objects
  for all to authenticated
  using (bucket_id in ('project-media', 'project-zips') and public.is_admin())
  with check (bucket_id in ('project-media', 'project-zips') and public.is_admin());

-- Visitors may create a short-lived download link for a ZIP only when that
-- project is published, visible, and has "Allow public ZIP download" ticked.
drop policy if exists "visitors download enabled zips" on storage.objects;
create policy "visitors download enabled zips" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'project-zips'
    and exists (
      select 1 from public.projects p
       where p.zip_path = storage.objects.name
         and p.zip_public and p.published and not p.hidden
    )
  );

-- ---------------------------------------------------------------- grants ----
-- Newer Supabase projects don't expose new tables to the API automatically.
-- These grants let the API reach the tables; row-level security above still
-- decides which rows each visitor or admin can actually read or change.
grant usage on schema public to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
grant insert on public.messages to anon, authenticated;
grant select, update, delete on public.messages to authenticated;
grant select on public.admins to authenticated;

-- ------------------------------------------------------------------ seed ----
-- Your existing project, so the site is not empty on day one. Edit it in /admin.html.
insert into public.projects (id, title, short_description, category, languages, technologies,
                             status, published, sort_order)
values ('6f0c2f1e-6a4d-4e0b-9a51-000000000001',
        'FoodieExpress Order Management System',
        'A desktop order management application for a food-ordering scenario, built with a Tkinter interface on top of a Microsoft SQL Server database.',
        'Coursework', array['Python', 'SQL'], array['Tkinter', 'Microsoft SQL Server'],
        'completed', true, 1)
on conflict (id) do nothing;

-- ------------------------------------------------------- make yourself admin ----
-- 1. Supabase → Authentication → Users → "Add user" (email + password, tick Auto Confirm).
-- 2. Then run this line with your email:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;
