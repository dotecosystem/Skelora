# Changes in v6.6 (performance)
See `docs/PERFORMANCE-REPORT.md` for the audit, measurements, files changed and limits. Highlights: cached-first loading, AVIF/WebP responsive images, content-hashed static files with correct immutable caching, balanced obfuscation (-45% JS), index migration 006, asset/lint/benchmark scripts.

# Changes in v6.5
**Security**
- `functions/api/enquiry.js`: Turnstile mandatory unless `ENVIRONMENT` is exactly `development`; server-side verify, fail closed (missing secret 503, verify error/timeout 503, bad/missing token 403), optional hostname binding, origin allowlist, per-IP soft limiter, no secrets in responses.
- `scripts/build.mjs`: production build fails without a real `TURNSTILE_SITE_KEY` (and rejects Cloudflare test keys and secret Supabase keys); `npm run build:dev` for local.
- `001` FIXED a bug in the rate-limit triggers (they must be SECURITY DEFINER or anonymous inserts are refused).
- `002` rewritten: drops every INSERT policy for anon/authenticated by catalog lookup, revokes INSERT, refuses to run unless the RPC and token hash exist.
- `004` rewritten: `is_admin()` requires `aal2` when enforcement is ON; enforcement starts OFF; `enable_mfa_enforcement()` refuses unless every admin has a verified TOTP factor; `disable_mfa_enforcement()` for emergencies; both only from the SQL editor.
- `005` new: public `site_settings` readable only for an allowlist of keys (+ check constraint); private settings moved to admin-only `admin_settings`; the admin app routes `general` there.
- `_headers`: HSTS 2y, Permissions-Policy, COOP, stricter admin CSP, `/api/*` no-store. `cloudflare/*.json` rule definitions, `wrangler.toml` environments, `.dev.vars.example`.
**Site**
- Enquiry form: email and highest qualification removed (done in v6.4; migration 003).
- Gallery: phone-style tight square grid, tagline on each tile, lightbox with description, previous/next, swipe and arrow keys. Admin photos have Tagline + Description fields.
- Certifications: premium gold-on-navy cards and an illustrative certificate specimen (labelled as a specimen).
