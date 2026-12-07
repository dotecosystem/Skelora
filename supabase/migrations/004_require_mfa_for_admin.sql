-- 004: database-level two-factor for every admin operation, with a SAFE switch so nobody is locked out by surprise.
-- Every admin RLS policy and admin RPC/storage policy goes through public.is_admin(), so this covers writes, reads, deletes and uploads.
create schema if not exists private;
create table if not exists private.config (key text primary key, value text not null);
revoke all on schema private from public, anon, authenticated;
revoke all on private.config from public, anon, authenticated;

-- is_admin(): listed admin AND (enforcement off OR the JWT's assurance level is aal2, i.e. a TOTP code was verified in this session).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, private as
$$ select exists (select 1 from public.admins where user_id = auth.uid())
       and (coalesce((select value from private.config where key = 'require_mfa'), 'off') <> 'on'
            or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Turn enforcement ON. Refuses (and lists the culprits) unless EVERY admin already has a verified authenticator-app factor.
-- Only callable from the SQL editor / service role (auth.uid() must be null), never through the public API.
create or replace function public.enable_mfa_enforcement() returns text
language plpgsql security definer set search_path = public, private, auth as $$
declare missing text;
begin
  if auth.uid() is not null then raise exception 'Run this from the Supabase SQL editor only' using errcode = '42501'; end if;
  select string_agg(coalesce(u.email, a.user_id::text), ', ') into missing
    from public.admins a left join auth.users u on u.id = a.user_id
   where not exists (select 1 from auth.mfa_factors f where f.user_id = a.user_id and f.factor_type = 'totp' and f.status = 'verified');
  if missing is not null then raise exception 'Not enabled. These admins have no verified authenticator app yet: %', missing; end if;
  if not exists (select 1 from public.admins) then raise exception 'Not enabled: there are no admins'; end if;
  insert into private.config (key, value) values ('require_mfa', 'on') on conflict (key) do update set value = 'on';
  return 'MFA enforcement is ON for all admin operations';
end $$;

-- Emergency switch (SQL editor only): turns enforcement off again.
create or replace function public.disable_mfa_enforcement() returns text
language plpgsql security definer set search_path = public, private as $$
begin
  if auth.uid() is not null then raise exception 'Run this from the Supabase SQL editor only' using errcode = '42501'; end if;
  insert into private.config (key, value) values ('require_mfa', 'off') on conflict (key) do update set value = 'off';
  return 'MFA enforcement is OFF';
end $$;
revoke all on function public.enable_mfa_enforcement(), public.disable_mfa_enforcement() from public, anon, authenticated;

-- Running this file changes NOTHING for existing admins (enforcement starts OFF). To enforce:
--   1) every admin: Admin app > Settings > Two-factor > set up, then sign out and in once with a code
--   2) SQL editor:  select public.enable_mfa_enforcement();      -- refuses if any admin is not enrolled
-- Emergency:        select public.disable_mfa_enforcement();
