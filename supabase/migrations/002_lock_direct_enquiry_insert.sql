-- 002: close direct public enquiry insertion. Run ONLY after the Pages Function (/api/enquiry) is live and a real
-- test enquiry has arrived through it, because after this the anon key alone can no longer write enquiries.
-- Requires 001 (submit_enquiry RPC + private.config token hash). Idempotent.
do $$
declare r record;
begin
  -- Drop every INSERT policy that applies to anon/public on enquiries (name-independent). Admin policies are not touched.
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'enquiries' and cmd = 'INSERT'
             and (roles && array['anon','public']::name[] or 'authenticated' = any(roles)) loop
    execute format('drop policy %I on public.enquiries', r.policyname);
  end loop;
end $$;
revoke insert on public.enquiries from anon, authenticated, public;

-- the only write path is the token-gated function from 001
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'submit_enquiry') then
    raise exception 'Run 001_security_hardening.sql first: public.submit_enquiry is missing';
  end if;
  if not exists (select 1 from private.config where key = 'enquiry_token_sha256') then
    raise exception 'Store the enquiry token hash first (see the bottom of 001), otherwise nobody can submit enquiries';
  end if;
end $$;
-- Verify (expect 0 rows):  select * from pg_policies where tablename='enquiries' and cmd='INSERT';
-- Rollback: create policy "public insert enquiries" on public.enquiries for insert to anon, authenticated with check (true);
--           grant insert on public.enquiries to anon, authenticated;
