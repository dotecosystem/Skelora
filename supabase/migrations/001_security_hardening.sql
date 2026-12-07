-- SKELORA security hardening, step 1 (safe to run on the live database; re-runnable).
-- Changes: (a) remove SVG from the PUBLIC media bucket (SVG can carry scripts: stored XSS when opened directly),
--          (b) stricter data checks, (c) abuse limits inside the database, (d) token-gated enquiry RPC.
-- Existing rows are not rewritten; new checks are NOT VALID so old data cannot block the migration.

-- (a) storage: no SVG uploads. Existing .svg files keep working only if you re-upload them as PNG/WebP.
update storage.buckets set allowed_mime_types =
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','application/pdf','video/mp4','video/webm']
where id = 'site-media';

-- (b) data checks
alter table public.enquiries drop constraint if exists enquiries_email_format;
alter table public.enquiries add constraint enquiries_email_format
  check (email ~* '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$') not valid;
alter table public.page_views drop constraint if exists page_views_path_format;
alter table public.page_views add constraint page_views_path_format
  check (path ~ '^[A-Za-z0-9/#._~?=&%:@+-]*$') not valid;

-- (c) abuse limits (a client-side check is not a control; these run on every insert, whatever the client)
-- SECURITY DEFINER is required: visitors (anon) have no SELECT on these tables, so the trigger must count rows as the owner.
create or replace function public.limit_enquiry_rate() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.enquiries
      where created_at > now() - interval '1 hour'
        and (lower(email) = lower(new.email) or regexp_replace(phone,'\D','','g') = regexp_replace(new.phone,'\D','','g'))) >= 3 then
    raise exception 'too many enquiries' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists enquiries_rate on public.enquiries;
create trigger enquiries_rate before insert on public.enquiries for each row execute function public.limit_enquiry_rate();

create or replace function public.limit_pageview_rate() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.page_views
      where visitor_id = new.visitor_id and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many views' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists page_views_rate on public.page_views;
create trigger page_views_rate before insert on public.page_views for each row execute function public.limit_pageview_rate();
revoke all on function public.limit_enquiry_rate(), public.limit_pageview_rate() from public, anon, authenticated;
create index if not exists page_views_visitor_idx on public.page_views (visitor_id, created_at);

-- (d) token-gated enquiry RPC, used by the Cloudflare Pages Function (functions/api/enquiry.js).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.config (key text primary key, value text not null);
revoke all on private.config from public, anon, authenticated;

create or replace function public.submit_enquiry(p_token text, p jsonb) returns void
language plpgsql security definer set search_path = public, private, extensions as $$
begin
  if p_token is null or encode(digest(p_token, 'sha256'), 'hex') is distinct from
     (select value from private.config where key = 'enquiry_token_sha256') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.enquiries (name, phone, email, course, qualification, mode, message)
  values (p->>'name', p->>'phone', p->>'email', p->>'course', p->>'qualification', p->>'mode', coalesce(p->>'message',''));
end $$;
revoke all on function public.submit_enquiry(text, jsonb) from public;
grant execute on function public.submit_enquiry(text, jsonb) to anon, authenticated;

-- AFTER this file: generate a long random token (e.g. `openssl rand -hex 32`), store it ONLY as a Cloudflare secret
-- (ENQUIRY_TOKEN) and put its SHA-256 here (run once in the SQL editor, replace the placeholder):
--   insert into private.config(key,value) values ('enquiry_token_sha256', '<sha256-hex-of-your-token>')
--   on conflict (key) do update set value = excluded.value;
