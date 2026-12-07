# SKELORA V6: security audit, deployment and testing report

## 1. Audit findings (source review; nothing here was run against a live Supabase project)
| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Medium | SVG allowed in the PUBLIC `site-media` bucket: an SVG can carry script and runs on the storage origin when opened directly (stored XSS by a compromised/careless admin account) | Fixed in `001_security_hardening.sql` |
| 2 | Medium | `enquiries` / `page_views` accepted any insert with `check (true)`; client-side throttling (localStorage, 2.5 s timer) is not a control | DB triggers cap per email/phone/visitor; server endpoint added |
| 3 | Medium | No security headers / CSP (GitHub Pages cannot set them) | `_headers` (CSP, HSTS, nosniff, frame-ancestors none, Permissions-Policy) |
| 4 | Low | Email and analytics path had weak DB checks | `NOT VALID` check constraints (old rows untouched) |
| 5 | Low | Service worker cache name was hand-bumped | Now derived from a build hash |
| 6 | Info | Supabase URL + publishable key in `config.js`: public by design; protected by RLS (`is_admin()` on every write policy, admin-only reads of enquiries/analytics) | OK |
| 7 | Info | No `service_role` key, DB password or token found in any source file | OK |
| 9 | Medium | Admin-editable link/media fields could carry `javascript:`, `data:text/html` or `//host` URLs (stored XSS / open redirect) | Fixed: `resolveHref`, `resolveMedia` and admin `mediaSrc` now allow only http(s), mailto, tel, relative paths and `data:image/*`; everything else becomes `#` / empty |
| 10 | Medium | Admin session stayed alive indefinitely while the tab was open | Fixed: 30-minute idle sign-out |
| 11 | Low | Enquiry endpoint had no bot challenge | Cloudflare Turnstile wired end to end (site key in build env `TURNSTILE_SITE_KEY`, secret `TURNSTILE_SECRET` in the Function) |
| 12 | Medium | Admin login was password-only | Added authenticator-app (TOTP) two-factor: enrol in Admin > Settings; login then asks for a code. `004_require_mfa_for_admin.sql` makes the DATABASE refuse admin writes without it (run only after all admins enrolled). Admin password minimum raised to 12 characters |
| 8 | Info | Output encoding: site and admin escape via `esc()` before `innerHTML`; no `eval`, no inline event handlers (so the CSP can be strict) | OK, re-check on every new feature |
Not reviewed in depth: every one of the 42 `innerHTML` sites in `admin/admin.js` (spot-checked, all values pass through `esc()`); third-party library CVEs beyond `npm audit` (0 known in the build tools; `admin/vendor/supabase.js` is a vendored copy, update it periodically).

## 2. Architecture
Browser → **Cloudflare Pages** (static `dist/`, headers) · `POST /api/enquiry` → **Pages Function** (origin check, size/format validation, honeypot, optional Turnstile) → Supabase RPC `submit_enquiry` guarded by a secret token held only in Cloudflare. Reads, admin login and media uploads still go browser → Supabase and are enforced by RLS and storage policies.

## 3. Environment variables
| Name | Where | Secret? |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ENQUIRY_ENDPOINT`, `GA_ID` | Pages **build** env (end up in the frontend on purpose) | No: publishable key only. The build aborts if it sees a `service_role`/`sb_secret_` key |
| `ALLOWED_ORIGIN`, `SUPABASE_URL` | `wrangler.toml` / Function env | No |
| `TURNSTILE_SITE_KEY` | Pages build env (public site key) | No |
| `ENQUIRY_TOKEN`, `TURNSTILE_SECRET` | Function **secrets** | **Yes**, never in the repo or the build |

## 4. Deploy (nothing is deployed automatically)
1. Supabase SQL editor: run `schema.sql` (if new), then `supabase/migrations/001_security_hardening.sql`.
2. `openssl rand -hex 32` → token. Store its SHA-256 in `private.config` (SQL at the bottom of 001); store the token itself as the Pages secret `ENQUIRY_TOKEN`.
3. Cloudflare Pages → connect repo. Build command `npm ci && npm run build && npm run verify`, output `dist`. Set the variables above; set `ALLOWED_ORIGIN` to your pages.dev URL (no custom domain needed).
4. Submit a test enquiry on the live site. Only then run `002_lock_direct_enquiry_insert.sql`.
5. Admin: sign in, Settings > Two-factor > Set up, scan the QR code, then run `004_require_mfa_for_admin.sql`. Also run `003_enquiry_optional_fields.sql` (the form no longer asks for email or qualification).
6. Cloudflare dashboard (best extra admin protection: put `/admin/*` behind **Cloudflare Access** with your email): WAF rate-limiting rule on `/api/enquiry` (e.g. 5 requests/10 min/IP) and on `/admin/*`; SSL/TLS "Full (strict)"; Supabase Auth: enable CAPTCHA and short JWT expiry; turn off public sign-ups.
Local: `npm i && npm run build` (set `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` first). Use the unminified source folder for debugging.

## 5. Testing report (v6.5, ACTUAL results from this build session)
| Suite | Result |
|---|---|
| `npm test`: enquiry Function with mocked fetch/Cache (Turnstile fail-closed paths, origins, validation, limiter, no secrets in bodies) | 28 passed, 0 failed |
| `python3 scripts/db-test.py`: schema + migrations 001-005 on a real local PostgreSQL with STUBBED Supabase auth/storage (RLS, rate limits, token RPC, settings split, MFA enforcement incl. refusal/emergency disable) | 40 passed, 0 failed. This found and fixed a real bug in 001 |
| Production build guards (no site key / test key / secret key all abort) and `verify-dist` | Pass |
| jsdom page smoke tests (home order, certifications, gallery + lightbox navigation) | Pass |
The DB suite proves the SQL logic only; it does NOT exercise hosted Supabase (real JWTs/PostgREST/Auth/Storage). Nothing has been tested against live Cloudflare. See `docs/SECURITY-TEST-CHECKLIST.md`.

### Earlier results (v6.0 to v6.4)
| Test | Result |
|---|---|
| Production build runs; obfuscated bundle executes in jsdom; homepage renders hire → software → simulators → FAQ → enquiry form | **Pass** |
| `verify-dist`: no `.map`, no `sourceMappingURL`, no secret-like strings, no non-anon JWT, no SQL/README in `dist` | **Pass** |
| Enquiry Function with a mocked Supabase: wrong/missing Origin 403, non-JSON 415, >8 KB 413, bad JSON 400, bad email 422, bad mode 422, honeypot not forwarded, valid → RPC called with server-side token | **Pass** (10 checks) |
| Link sanitiser: `javascript:`, `JavaScript:` with spaces, `//evil.com`, `data:text/html` all become `#`; https/tel/relative kept | **Pass** |
| `npm audit` on build tools | 0 vulnerabilities |
| Unauthenticated admin access, unauthorized DB writes/uploads/deletes, RLS behaviour, real rate limits, Turnstile, CSP in a real browser, Cloudflare secret handling | **NOT TESTED**: need your Supabase project and a Cloudflare deployment. Run them after step 4 (e.g. `curl` the REST API with the publishable key and confirm writes return 401/403) |

## 6. Remaining risks / limits
- The TOTP enrolment and the 2-step login were written against the vendored supabase-js API but NOT run against a live Supabase project. Test with a spare admin account before running 004.
- Banner video: autoplay is muted (browser rule); some phones in battery-saver mode show only the poster photo.
- The full-navy theme was checked by reading the CSS and loading the page in jsdom, not by a real browser screenshot: check every page visually (especially forms, the About intro and the course pages).
- Liquid-glass look (blur, morphing blobs) was written from CSS knowledge and not seen in a real browser; older phones without `backdrop-filter` show plain translucent tiles.
- The theme toggle is hidden because light and dark are now identical.
- Obfuscation only slows reading; browser code can always be reverse-engineered. Security rests on RLS, not hiding.
- CSP keeps `style-src 'unsafe-inline'` (the UI uses inline style attributes).
- Until you run `002`, the anon key can still insert enquiries directly (limited by DB constraints/triggers only).
- Per-email/phone/visitor limits are bypassable with many identities; Cloudflare rate limiting + Turnstile reduce this. `page_views` stays anon-insertable by design.
- Admin security depends on a strong password + MFA on the Supabase account; the admin URL is not a control.
- Existing `.svg` media keep working but new SVG uploads are blocked.
