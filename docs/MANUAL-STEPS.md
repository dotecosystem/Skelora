# Items that need manual dashboard configuration (nothing here is active until YOU do it)
**GitHub Pages alone is NOT enough for the new protections.** GitHub Pages cannot run the Function, cannot set the CSP/HSTS headers and cannot hold secrets. Host `dist/` on **Cloudflare Pages** (you may keep the code on GitHub and connect that repo to Cloudflare Pages).
## Supabase (SQL editor, in this order, once)
1. New project only: `supabase/schema.sql`. Existing project: skip.
2. `migrations/001_security_hardening.sql`, then store the token hash (SQL at the bottom of 001).
3. `migrations/003_enquiry_optional_fields.sql`, `migrations/005_public_private_settings.sql`, `migrations/006_performance_indexes.sql`.
4. Deploy to Cloudflare (below), submit one real enquiry through the live site, confirm it appears in Admin > Enquiries, THEN run `migrations/002_lock_direct_enquiry_insert.sql`.
5. Every admin: Admin app > Settings > Two-factor > set up, sign out, sign in with a code. THEN in the SQL editor: `select public.enable_mfa_enforcement();` (it refuses and names anyone not enrolled; `select public.disable_mfa_enforcement();` is the emergency switch).
6. Auth settings: disable public sign-ups; enable CAPTCHA on Auth if offered; set a short JWT expiry; check the Auth rate limits (the admin login talks to Supabase directly, so Cloudflare cannot rate-limit it); Storage: confirm bucket `site-media` has no SVG in allowed types.
## Cloudflare Pages
1. Create the Pages project from the repo. Build command `npm ci && npm run build && npm run check`, output directory `dist`.
2. Build variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `TURNSTILE_SITE_KEY`.
3. Turnstile: Cloudflare dashboard > Turnstile > add widget (hostname = your pages.dev / domain) to get a site key and secret.
4. Runtime variables: `ENVIRONMENT=production`, `ALLOWED_ORIGIN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`; encrypted secrets: `ENQUIRY_TOKEN`, `TURNSTILE_SECRET` (set for Production AND Preview).
5. Confirm headers on the live site (see the checklist). Only after everything works, consider HSTS `preload`.
## Cloudflare zone (needs a custom domain on Cloudflare; *.pages.dev has no zone)
1. Security > WAF > Rate limiting rules: create the rules from `cloudflare/rate-limiting-rules.json` (adjust to your plan's limits).
2. Security > WAF > Custom rules: create the rules from `cloudflare/waf-custom-rules.json`.
3. Strongly recommended: Zero Trust > Access > protect `yourdomain/admin/*` with your email (one-time PIN). SSL/TLS mode **Full (strict)**; enable Always Use HTTPS.
Until a zone exists, the in-function limiter (5 enquiries / 10 min / IP per data centre, best effort) is the only rate limit on `/api/enquiry`.
