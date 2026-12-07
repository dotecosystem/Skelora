-- 005: separate PUBLIC website settings from PRIVATE admin settings.
-- Before: public.site_settings was readable by everyone (using true), so any key stored there (e.g. 'general' quotas) was public.
-- After:  anon/visitors can read only an explicit allowlist of keys; everything else lives in public.admin_settings (admin only).
create table if not exists public.admin_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.admin_settings enable row level security;
drop trigger if exists touch_admin_settings on public.admin_settings;
create trigger touch_admin_settings before update on public.admin_settings for each row execute function public.touch_updated_at();
drop policy if exists "admin only settings" on public.admin_settings;
create policy "admin only settings" on public.admin_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.admin_settings from public, anon;
grant select, insert, update, delete on public.admin_settings to authenticated;

-- move the private key(s)
insert into public.admin_settings (key, value) select key, value from public.site_settings where key = 'general' on conflict (key) do nothing;
delete from public.site_settings where key = 'general';

-- public read = allowlist only (these are rendered on the website anyway)
drop policy if exists "public read settings" on public.site_settings;
create policy "public read settings" on public.site_settings for select to anon, authenticated
  using (key in ('site_text', 'contact', 'social', 'brochure', 'managed'));
-- admins (who pass is_admin) keep full read/write through the existing "admin write settings" (FOR ALL) policy.

-- guard: the public table can never again hold a non-allowlisted key through the admin UI by accident
alter table public.site_settings drop constraint if exists site_settings_key_allowlist;
alter table public.site_settings add constraint site_settings_key_allowlist
  check (key in ('site_text', 'contact', 'social', 'brochure', 'managed')) not valid;
-- Rollback: drop the constraint, recreate "public read settings" with using (true), and move the row back from admin_settings.
