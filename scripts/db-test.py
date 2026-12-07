"""Runs schema.sql + migrations against a REAL local PostgreSQL (pgserver) with STUBBED Supabase pieces
(auth.uid/jwt/users/mfa_factors, storage.buckets/objects, anon/authenticated roles, pgcrypto).
It proves the SQL and RLS logic. It does NOT prove Supabase's hosted behaviour (real JWT issuance, PostgREST, Auth, Storage API).
Usage: pip install pgserver psycopg2-binary ; python3 scripts/db-test.py"""
import json, os, sys, tempfile, uuid, pgserver, psycopg2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = pgserver.get_server(tempfile.mkdtemp(), cleanup_mode="stop")
uri = srv.get_uri()
conn = psycopg2.connect(uri); conn.autocommit = True
cur = conn.cursor()
def run(sql): cur.execute(sql)
def file(p): run(open(os.path.join(ROOT, p)).read())

STUB = """
create schema if not exists extensions; create or replace function extensions.digest(t text, a text) returns bytea language sql as $$ select sha256(convert_to(t, 'UTF8')) $$;   -- stands in for pgcrypto
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text);
create table if not exists auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, factor_type text, status text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to authenticated; grant select on storage.objects to anon;
"""
run(STUB)
file("supabase/schema.sql")
file("supabase/migrations/001_security_hardening.sql")
file("supabase/migrations/003_enquiry_optional_fields.sql")
file("supabase/migrations/004_require_mfa_for_admin.sql")
run("insert into site_settings(key,value) values ('general','{\"storage_quota_mb\":900}')")   # legacy private row (pre-005)
file("supabase/migrations/005_public_private_settings.sql")
# grants Supabase gives by default on public tables/functions to API roles (schema.sql adds its own explicit ones)
run("grant usage on schema public to anon, authenticated")

TOKEN = "t0ken-for-tests"
run(f"insert into private.config(key,value) values ('enquiry_token_sha256', encode(extensions.digest('{TOKEN}','sha256'),'hex'))")
admin1, admin2, plain = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
for u, e in ((admin1, "a1@x.in"), (admin2, "a2@x.in"), (plain, "user@x.in")): run(f"insert into auth.users(id,email) values ('{u}','{e}')")
run(f"insert into public.admins(user_id) values ('{admin1}'),('{admin2}')")

res = []
def as_(role, sub=None, aal=None):
    run("reset role")
    claims = {} if not sub else {"sub": sub, "role": role, **({"aal": aal} if aal else {})}
    run(f"select set_config('request.jwt.claims', '{json.dumps(claims)}', false), set_config('request.jwt.claim.sub', '{sub or ''}', false)")
    run(f"set role {role}")
def check(name, fn, expect):
    """expect: True = succeeds, False = must raise, or a callable(result)->bool"""
    try:
        out = fn()
        ok = (expect is True) or (callable(expect) and expect(out))
        if expect is False: ok = False
    except psycopg2.Error as e:
        ok = expect is False
        out = type(e).__name__ + ": " + str(e).splitlines()[0][:70]
    run("reset role"); run("select set_config('request.jwt.claims','',false), set_config('request.jwt.claim.sub','',false)")   # like the SQL editor: no JWT
    res.append(ok); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"   [got: {out}]"))
def q(sql):
    cur.execute(sql)
    try: return cur.fetchall()
    except psycopg2.ProgrammingError: return None
ENQ = "insert into public.enquiries(name,phone,course,mode,message) values ('A B','+917736071200','Tally','Online','hi')"
def rpc(token, phone="+917736071200"): return q(f"select public.submit_enquiry({('%r' % token) if token else 'null'}, jsonb_build_object('name','A B','phone','{phone}','course','Tally','mode','Online','message','m'))")

print("== baseline (before 002) ==")
as_("anon"); check("anon direct enquiry insert works before 002 (baseline)", lambda: q(ENQ), True)

PV = "insert into public.page_views(visitor_id, path) values ('v1','/index.html')"
as_("anon"); check("anon page-view insert works (rate-limit trigger runs as owner)", lambda: q(PV), True)
as_("anon"); check("anon cannot read page_views", lambda: q("select * from public.page_views"), False)
as_("anon"); check("anon page-view with bad path is rejected", lambda: q("insert into public.page_views(visitor_id, path) values ('v1','<script>')"), False)
file("supabase/migrations/002_lock_direct_enquiry_insert.sql")
print("== 002: enquiry lock ==")
as_("anon");          check("anon direct insert is DENIED", lambda: q(ENQ), False)
as_("authenticated", plain, "aal1"); check("logged-in non-admin direct insert is DENIED", lambda: q(ENQ), False)
as_("authenticated", admin1, "aal1"); check("even an admin cannot insert via the table", lambda: q(ENQ), False)
as_("anon");          check("RPC with correct token works", lambda: rpc(TOKEN, "+919000000001"), True)
as_("anon");          check("RPC with wrong token is rejected", lambda: rpc("nope"), False)
as_("anon");          check("RPC with null token is rejected", lambda: rpc(None), False)
as_("anon");          check("anon cannot read enquiries", lambda: q("select * from public.enquiries"), False)
as_("authenticated", plain, "aal1"); check("non-admin sees 0 enquiries", lambda: q("select count(*) from public.enquiries"), lambda o: o[0][0] == 0)
as_("authenticated", admin1, "aal1"); check("admin can read enquiries", lambda: q("select count(*) from public.enquiries"), lambda o: o[0][0] >= 1)
for i in range(3):
    as_("anon"); 
    try: rpc(TOKEN, "+919000000002")
    except psycopg2.Error: pass
as_("anon");          check("4th enquiry from same phone within an hour is rate-limited", lambda: rpc(TOKEN, "+919000000002"), False)
as_("anon");          check("enquiry without email/qualification accepted (003)", lambda: rpc(TOKEN, "+919000000003"), True)
as_("anon");          check("no INSERT policy for anon remains", lambda: q("select count(*) from pg_policies where tablename='enquiries' and cmd='INSERT'"), lambda o: o[0][0] == 0)

print("== 005: public vs private settings ==")
run("insert into site_settings(key,value) values ('site_text','{\"a\":1}'),('contact','{}') on conflict do nothing")
run("alter table site_settings drop constraint site_settings_key_allowlist"); run("insert into site_settings(key,value) values ('leak_test','{\"x\":1}')")
as_("anon"); check("anon reads only allowlisted keys (leak_test hidden)", lambda: q("select key from site_settings order by key"), lambda o: {r[0] for r in o} <= {"site_text","contact","social","brochure","managed"} and ("leak_test",) not in o)
as_("anon"); check("anon cannot read admin_settings", lambda: q("select * from admin_settings"), False)
as_("authenticated", plain, "aal1"); check("non-admin gets 0 rows from admin_settings", lambda: q("select count(*) from admin_settings"), lambda o: o[0][0] == 0)
as_("authenticated", admin1, "aal1"); check("admin reads 'general' from admin_settings", lambda: q("select key from admin_settings"), lambda o: ("general",) in o)
as_("anon"); check("'general' no longer exposed publicly", lambda: q("select count(*) from site_settings where key='general'"), lambda o: o[0][0] == 0)
run("delete from site_settings where key='leak_test'"); run("alter table site_settings add constraint site_settings_key_allowlist check (key in ('site_text','contact','social','brochure','managed')) not valid")
as_("authenticated", admin1, "aal1"); check("admin cannot store a non-allowlisted key in public settings", lambda: q("insert into site_settings(key,value) values ('secret_api','{}')"), False)
as_("anon"); check("anon cannot write settings", lambda: q("update site_settings set value='{}'"), False)

print("== 004: MFA enforcement ==")
ITEM = "insert into public.content_items(coll, data) values ('banners','{}')"
cols = [r[0] for r in q("select column_name from information_schema.columns where table_name='content_items'")]
if "coll" not in cols: ITEM = "insert into public.content_items default values"
as_("authenticated", admin1, "aal1"); check("enforcement OFF: aal1 admin is_admin() true (no surprise lock-out)", lambda: q("select public.is_admin()"), lambda o: o[0][0] is True)
as_("authenticated", admin1, "aal1"); check("authenticated user cannot call enable_mfa_enforcement()", lambda: q("select public.enable_mfa_enforcement()"), False)
as_("anon"); check("anon cannot call disable_mfa_enforcement()", lambda: q("select public.disable_mfa_enforcement()"), False)
run("reset role"); check("enable refuses while admins lack a verified factor", lambda: q("select public.enable_mfa_enforcement()"), False)
run(f"insert into auth.mfa_factors(user_id,factor_type,status) values ('{admin1}','totp','verified'),('{admin2}','totp','unverified')")
check("enable still refuses when one admin's factor is unverified", lambda: q("select public.enable_mfa_enforcement()"), False)
run(f"update auth.mfa_factors set status='verified' where user_id='{admin2}'")
check("enable succeeds once all admins are enrolled", lambda: q("select public.enable_mfa_enforcement()"), lambda o: "ON" in o[0][0])
as_("authenticated", admin1, "aal1"); check("enforced: admin with password only (aal1) -> is_admin() false", lambda: q("select public.is_admin()"), lambda o: o[0][0] is False)
as_("authenticated", admin1, "aal1"); check("enforced: aal1 admin cannot read enquiries", lambda: q("select count(*) from public.enquiries"), lambda o: o[0][0] == 0)
as_("authenticated", admin1, "aal1"); check("enforced: aal1 admin cannot write settings", lambda: q("insert into site_settings(key,value) values ('site_text','{}') on conflict (key) do update set value='{}'"), False)
as_("authenticated", admin1, "aal1"); check("enforced: aal1 admin cannot upload to storage", lambda: q("insert into storage.objects(bucket_id,name) values ('site-media','x.png')"), False)
as_("authenticated", admin1, "aal2"); check("enforced: aal2 admin is_admin() true", lambda: q("select public.is_admin()"), lambda o: o[0][0] is True)
as_("authenticated", admin1, "aal2"); check("enforced: aal2 admin can write settings", lambda: q("insert into site_settings(key,value) values ('site_text','{\"b\":2}') on conflict (key) do update set value=excluded.value"), True)
as_("authenticated", admin1, "aal2"); check("enforced: aal2 admin can upload to storage", lambda: q("insert into storage.objects(bucket_id,name) values ('site-media','x.png')"), True)
as_("authenticated", admin1, "aal2"); check("enforced: aal2 admin reads admin_settings", lambda: q("select count(*) from admin_settings"), lambda o: o[0][0] == 1)
as_("authenticated", plain, "aal2"); check("non-admin with aal2 is still not admin", lambda: q("select public.is_admin()"), lambda o: o[0][0] is False)
run("reset role"); check("emergency disable works from SQL editor", lambda: q("select public.disable_mfa_enforcement()"), lambda o: "OFF" in o[0][0])
as_("authenticated", admin1, "aal1"); check("after disable: aal1 admin works again", lambda: q("select public.is_admin()"), lambda o: o[0][0] is True)

print("== 006: indexes match real query shapes ==")
file("supabase/migrations/006_performance_indexes.sql"); file("supabase/migrations/006_performance_indexes.sql")   # twice = idempotent
run("reset role"); run("truncate public.content_items")
cols = {r[0] for r in q("select column_name from information_schema.columns where table_name='content_items'")}
run("insert into public.content_items(collection, data, published, sort_order) select (array['banners','gallery','testimonials','articles','software','simulators','hiring'])[g%7+1], '{}'::jsonb, g%10 <> 0, g%50 from generate_series(1,30000) g")
run("analyze public.content_items")
def plan(sql, seq_off=False):
    if seq_off: run("set enable_seqscan = off")
    out = " ".join(r[0] for r in q("explain " + sql)); run("reset enable_seqscan"); return out
p1 = plan("select id, collection, data, sort_order, published, created_at from public.content_items where published order by sort_order, created_at", True)
res.append("content_items_published_order_idx" in p1); print(("PASS " if res[-1] else "FAIL ") + "public content query can use the partial index (no sort node):", "Sort" not in p1)
run("insert into public.enquiries(name,phone,course,mode,created_at) select 'n'||g, '+91900000'||g, 'c', 'Online', now() - (g||' minutes')::interval from generate_series(1,20000) g")
run("analyze public.enquiries")
p2 = plan("select * from public.enquiries order by created_at desc limit 50")
res.append("enquiries_created_idx" in p2); print(("PASS " if res[-1] else "FAIL ") + "admin enquiries list uses enquiries_created_idx without a seq scan")
print(f"\n{sum(res)} passed, {len(res) - sum(res)} failed"); sys.exit(0 if all(res) else 1)
