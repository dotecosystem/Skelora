# Security testing checklist (run AFTER deployment; the "automated" column shows what has already been run offline)
| # | Test | How | Automated offline? |
|---|---|---|---|
| 1 | Enquiry without Turnstile token is refused | `curl -i -X POST https://SITE/api/enquiry -H "Origin: https://SITE" -H "Content-Type: application/json" -d '{"name":"T","phone":"9000000000","course":"Tally","mode":"Online"}'` expect 403 | Yes (mock) |
| 2 | Wrong Origin refused | same with `Origin: https://evil.com` expect 403 | Yes (mock) |
| 3 | Secret missing => 503 | remove `TURNSTILE_SECRET` in a preview deployment, expect 503 | Yes (mock) |
| 4 | Direct REST insert blocked after 002 | `curl -X POST "$SUPABASE_URL/rest/v1/enquiries" -H "apikey: $PUBLISHABLE" -H "Content-Type: application/json" -d '{"name":"x","phone":"9000000000","course":"x","mode":"Online"}'` expect 401/403 | Yes (local Postgres) |
| 5 | Real enquiry via the site arrives in admin | browser | No |
| 6 | Anon cannot read enquiries / admin_settings / page_views | `curl "$SUPABASE_URL/rest/v1/enquiries?select=*" -H "apikey: $PUBLISHABLE"` expect `[]` or 401 | Yes (local Postgres) |
| 7 | Anon sees only allowlisted `site_settings` keys | `curl "$SUPABASE_URL/rest/v1/site_settings?select=key"` | Yes (local Postgres) |
| 8 | Admin without MFA cannot write once enforced | sign in as admin without a code, try to save content: expect failure | Yes (local Postgres, stubbed JWT `aal`) |
| 9 | Real TOTP enrolment + login prompts for a code | browser, spare admin account | No |
| 10 | Headers present | `curl -sI https://SITE/` and `/admin/`: CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy | No |
| 11 | CSP does not break the site | browser console on every page (home, courses, gallery, contact, certifications, admin) | No |
| 12 | `dist` contains no secrets / maps | `npm run verify` | Yes |
| 13 | Production build refuses missing/test Turnstile key and secret keys | `npm run build` variants | Yes |
| 14 | Rate limit | 6 quick valid POSTs to `/api/enquiry` from one IP: the 6th returns 429 (function limiter); zone rule returns 429/block when active | Function limiter: Yes (mock); zone rules: No |
| 15 | Idle admin session signs out after 30 min | browser | No |
Run offline suites: `npm test` (28 checks), `python3 scripts/db-test.py` (40 checks; needs `pip install pgserver psycopg2-binary`).
