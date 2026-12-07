# Environment variables
| Name | Used by | Secret? | Where to set | Notes |
|---|---|---|---|---|
| `SUPABASE_URL` | build + Function | No | Pages build env + `wrangler.toml` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | build + Function | No (public by design, protected by RLS) | Pages build env + Function variable | The build **aborts** on a `service_role` / `sb_secret_` key |
| `TURNSTILE_SITE_KEY` | build | No (public) | Pages **build** env | Production build **fails** if missing or a Cloudflare test key |
| `TURNSTILE_SECRET` | Function | **YES** | Pages secret (encrypted) | Without it production returns 503 (fail closed) |
| `ENQUIRY_TOKEN` | Function | **YES** | Pages secret (encrypted) | Its SHA-256 goes into `private.config` (see 001) |
| `ENVIRONMENT` | Function | No | `wrangler.toml` / dashboard | Exactly `development` skips Turnstile when no secret is set; ANYTHING else = production |
| `ALLOWED_ORIGIN` | Function | No | `wrangler.toml` / dashboard | Comma list of exact origins |
| `TURNSTILE_HOSTNAME` | Function | No (optional) | dashboard | If set, the Turnstile response hostname must match |
| `ENQUIRY_ENDPOINT` | build | No | build env | Defaults to `/api/enquiry` |
| `GA_ID` | build | No | build env | Optional; the CSP would also need Google's domains |
Never put `service_role` keys, the DB password, `CF_API_TOKEN`, `ENQUIRY_TOKEN` or `TURNSTILE_SECRET` in the repo, the build env or any frontend file.
## Local development
`cp .dev.vars.example .dev.vars` → `npm i` → `npm run build:dev` → `npx wrangler pages dev dist`. Uses Cloudflare's public dummy Turnstile keys; nothing real needed. Without wrangler, `index.html` can be served with `npx serve .` (direct insert path, no Function).
