-- ==========================================================================
-- SKELORA website + admin app: Supabase schema (run ONCE in Supabase > SQL editor)
-- Safe to re-run: every statement is idempotent.
--
--   * Visitors may READ published content and INSERT enquiries / page views only.
--   * Only users listed in public.admins can change anything (Row Level Security).
--   * Never put a service_role key in the website or admin front-end.
--
-- After running this file:
--   1. Authentication > Users > Add user (email + password) = your admin login.
--   2. Run:  insert into public.admins (user_id) select id from auth.users where email = 'YOUR-ADMIN-EMAIL';
-- ==========================================================================

-- ---------- admins ----------
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- singleton settings (site_text, contact, social, brochure, general, managed) ----------
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- content items: one row per banner / photo / video / course / testimonial / article ... ----------
create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('banners','gallery','programmes','software','simulators','hiring','testimonials','articles','announcements')),
  data jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists content_items_collection_idx on public.content_items (collection, sort_order);

-- ---------- media library (files live in Storage; this table keeps size / dimensions / dates) ----------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  url text not null,
  name text not null,
  mime text not null,
  kind text not null check (kind in ('image','document','video')),
  size_bytes bigint not null default 0,
  original_bytes bigint,
  width int,
  height int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- visitor analytics ----------
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text not null check (length(path) <= 200),
  visitor_id text not null check (length(visitor_id) <= 64),
  referrer text check (referrer is null or length(referrer) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views (created_at);

-- ---------- enquiries (website form) ----------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  phone text not null check (phone ~ '^\+?[0-9 ()-]{7,20}$'),
  email text check (email is null or length(email) <= 255),
  course text not null check (length(course) between 1 and 120),
  qualification text check (qualification is null or length(qualification) between 1 and 100),
  mode text not null check (mode in ('Online','Offline','Hybrid')),
  message text not null default '' check (length(message) <= 2000),
  created_at timestamptz not null default now()
);

-- ---------- updated_at trigger ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists touch_site_settings on public.site_settings;
create trigger touch_site_settings before update on public.site_settings for each row execute function public.touch_updated_at();
drop trigger if exists touch_content_items on public.content_items;
create trigger touch_content_items before update on public.content_items for each row execute function public.touch_updated_at();
drop trigger if exists touch_media on public.media;
create trigger touch_media before update on public.media for each row execute function public.touch_updated_at();

-- ---------- Row Level Security ----------
alter table public.site_settings enable row level security;
alter table public.content_items enable row level security;
alter table public.media enable row level security;
alter table public.page_views enable row level security;
alter table public.enquiries enable row level security;

-- public website: read settings + published content
drop policy if exists "public read settings" on public.site_settings;
create policy "public read settings" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "public read content" on public.content_items;
create policy "public read content" on public.content_items for select to anon, authenticated using (published or public.is_admin());

-- admin: full control
drop policy if exists "admin write settings" on public.site_settings;
create policy "admin write settings" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin write content" on public.content_items;
create policy "admin write content" on public.content_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all media" on public.media;
create policy "admin all media" on public.media for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- visitors may only INSERT page views and enquiries (CHECK constraints validate the data); admins may read / delete
drop policy if exists "visitors insert page views" on public.page_views;
create policy "visitors insert page views" on public.page_views for insert to anon, authenticated with check (true);
drop policy if exists "admin read page views" on public.page_views;
create policy "admin read page views" on public.page_views for select to authenticated using (public.is_admin());
drop policy if exists "public insert enquiries" on public.enquiries;
create policy "public insert enquiries" on public.enquiries for insert to anon, authenticated with check (true);
drop policy if exists "admin read enquiries" on public.enquiries;
create policy "admin read enquiries" on public.enquiries for select to authenticated using (public.is_admin());
drop policy if exists "admin delete enquiries" on public.enquiries;
create policy "admin delete enquiries" on public.enquiries for delete to authenticated using (public.is_admin());

-- table privileges (RLS above is what actually restricts rows)
grant select on public.site_settings, public.content_items to anon, authenticated;
grant insert, update, delete on public.site_settings, public.content_items, public.media to authenticated;
grant select on public.media to authenticated;
grant insert on public.page_views, public.enquiries to anon, authenticated;
grant select on public.page_views to authenticated;
grant select, delete on public.enquiries to authenticated;

-- ---------- analytics for the admin dashboard (admin only) ----------
create or replace function public.analytics_overview() returns jsonb
language plpgsql stable security definer set search_path = public as
$$
declare
  tz constant text := 'Asia/Kolkata';
  today date := (now() at time zone 'Asia/Kolkata')::date;
  res jsonb;
begin
  if not public.is_admin() then raise exception 'not authorised' using errcode = '42501'; end if;
  select jsonb_build_object(
    'total_views',  (select count(*) from page_views),
    'total_unique', (select count(distinct visitor_id) from page_views),
    'today_views',  (select count(*) from page_views where (created_at at time zone tz)::date = today),
    'today_unique', (select count(distinct visitor_id) from page_views where (created_at at time zone tz)::date = today),
    'month_views',  (select count(*) from page_views where date_trunc('month', created_at at time zone tz) = date_trunc('month', today::timestamp)),
    'month_unique', (select count(distinct visitor_id) from page_views where date_trunc('month', created_at at time zone tz) = date_trunc('month', today::timestamp)),
    'year_views',   (select count(*) from page_views where date_trunc('year', created_at at time zone tz) = date_trunc('year', today::timestamp)),
    'year_unique',  (select count(distinct visitor_id) from page_views where date_trunc('year', created_at at time zone tz) = date_trunc('year', today::timestamp)),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', g::date, 'views', coalesce(c.v, 0), 'unique', coalesce(c.u, 0)) order by g), '[]'::jsonb)
              from generate_series(today::timestamp - interval '29 days', today::timestamp, interval '1 day') g
              left join (select (created_at at time zone tz)::date d, count(*) v, count(distinct visitor_id) u from page_views group by 1) c on c.d = g::date),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('d', g::date, 'views', coalesce(c.v, 0), 'unique', coalesce(c.u, 0)) order by g), '[]'::jsonb)
              from generate_series(date_trunc('month', today::timestamp) - interval '11 months', date_trunc('month', today::timestamp), interval '1 month') g
              left join (select date_trunc('month', created_at at time zone tz) d, count(*) v, count(distinct visitor_id) u from page_views group by 1) c on c.d = g),
    'yearly', (select coalesce(jsonb_agg(jsonb_build_object('d', g::date, 'views', coalesce(c.v, 0), 'unique', coalesce(c.u, 0)) order by g), '[]'::jsonb)
              from generate_series(date_trunc('year', today::timestamp) - interval '4 years', date_trunc('year', today::timestamp), interval '1 year') g
              left join (select date_trunc('year', created_at at time zone tz) d, count(*) v, count(distinct visitor_id) u from page_views group by 1) c on c.d = g),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', v, 'unique', u) order by v desc), '[]'::jsonb)
              from (select path, count(*) v, count(distinct visitor_id) u from page_views group by path order by count(*) desc limit 10) t)
  ) into res;
  return res;
end
$$;
revoke all on function public.analytics_overview() from public;
grant execute on function public.analytics_overview() to authenticated;

-- ---------- storage + database usage for the Settings page (admin only) ----------
create or replace function public.storage_stats() returns jsonb
language plpgsql stable security definer set search_path = public, storage as
$$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'not authorised' using errcode = '42501'; end if;
  select jsonb_build_object(
    'storage_bytes', coalesce((select sum((metadata ->> 'size')::bigint) from storage.objects where bucket_id = 'site-media'), 0),
    'object_count',  (select count(*) from storage.objects where bucket_id = 'site-media'),
    'db_bytes',      pg_database_size(current_database())
  ) into res;
  return res;
end
$$;
revoke all on function public.storage_stats() from public;
grant execute on function public.storage_stats() to authenticated;

-- ---------- Storage bucket for images, PDFs and videos (public read, admin write) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml','image/avif','application/pdf','video/mp4','video/webm'])
on conflict (id) do update set public = true, file_size_limit = 52428800,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml','image/avif','application/pdf','video/mp4','video/webm'];

drop policy if exists "site-media admin select" on storage.objects;
create policy "site-media admin select" on storage.objects for select to authenticated using (bucket_id = 'site-media' and public.is_admin());
drop policy if exists "site-media admin insert" on storage.objects;
create policy "site-media admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'site-media' and public.is_admin());
drop policy if exists "site-media admin update" on storage.objects;
create policy "site-media admin update" on storage.objects for update to authenticated using (bucket_id = 'site-media' and public.is_admin()) with check (bucket_id = 'site-media' and public.is_admin());
drop policy if exists "site-media admin delete" on storage.objects;
create policy "site-media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'site-media' and public.is_admin());
