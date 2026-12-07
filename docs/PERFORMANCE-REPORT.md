# SKELORA v6.6 performance report

## Honest scope
- **No browser exists in the build environment, so Lighthouse, real LCP/INP/CLS, device and network-throttle tests were NOT run.** There are no Lighthouse scores or Core Web Vitals numbers in this report, and none are claimed. Run Lighthouse / PageSpeed Insights on the deployed URL (mobile + desktop) and compare with the targets (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1).
- What WAS measured: transfer sizes (raw/gzip/brotli), image bytes and quality (PSNR), request/reference integrity, and a **jsdom boot simulation** (time until header + page content are in the DOM with a fake Supabase latency). jsdom is not a browser; use the numbers only to compare v6.5 with v6.6.
- No background video exists in the code; none was added. The optional *banner video* field (admin feature from v6.4) is untouched and only loads a video if an admin sets one.

## Audit: actual bottlenecks found in v6.5
| # | Finding | Evidence |
|---|---|---|
| 1 | **The whole page (header included) waited for Supabase** before painting; unreachable Supabase meant ~4.7 s of nothing. Cache was `sessionStorage`, 60 s | boot simulation below |
| 2 | JavaScript bundle inflated by heavy obfuscation (string-array base64 + string splitting): `app.js` 270 KB raw / 77 KB brotli vs 112 KB / 31 KB minified | size table |
| 3 | Images: 1.54 MB of JPEG banners/covers/gallery and 370 KB of transparent PNG logos served as-is to every device; no `srcset`; header logo (83 KB PNG, shown at ~160 px) on every page; hero image not prioritised (loaded by JS via `data-src`) | `report-sizes` |
| 4 | **`Cache-Control: immutable` was applied to `/assets/*`, whose filenames are NOT content-hashed** (a replaced image would stay stale for a year) and JS/CSS had 1 h with no versioning | `_headers` v6.5 |
| 5 | Hard-coded wrong `width/height` on banners; no reserved space for header/main while loading | source |
| 6 | Supabase: single deduplicated parallel request already (good); no covering index for the public query; admin media list unpaginated | source / schema |
| 7 | CSS 86 KB source (60 KB min, 13 KB brotli): only ~16 selectors / 1.4 % unused (PurgeCSS report), not worth the regression risk | purge report |
| 8 | `skelora-reel.mp4` is 9.2 MB (gallery video, not a background); it is only fetched when a visitor opens it because a poster exists | assets |

## What changed
- **Loading**: stale-while-revalidate cache of PUBLIC content in `localStorage` (≤ 7 days old paints instantly; ≥ 60 s old refreshes in the background and applies on the next navigation, so the current view never jumps). First visit waits at most 3.5 s (was ~5 s). No user data is cached. Built-in fallback content still shows if Supabase is down.
- **Images** (`scripts/build.mjs`, sharp): AVIF + WebP at 480/800/1200/1600 px (never above the original width), content-hashed and de-duplicated, written to `static/img/`; `<picture srcset sizes>` through one helper (`X.pic`); real `width`/`height` from the manifest; first hero slide `fetchpriority="high"` and never lazy, later slides still lazy via the carousel script; below-the-fold images `loading="lazy"`. Transparent logos get **lossless** WebP only (no AVIF, no quality loss). Originals stay as the `<img>` fallback. Uploads stored in Supabase are not in the manifest and stay plain `<img>` with lazy loading (the admin already resizes/compresses uploads on the client).
- **JavaScript**: obfuscation default changed to `balanced` (`BUILD_OBFUSCATION=full` restores the old settings, `off` disables). Scripts are `defer` (no parser-blocking JS). Single-file architecture: there are no ES modules to split, and every route lives in one bundle of ~43 KB brotli, so route-level code splitting was NOT done (would need a rewrite).
- **CSS**: unchanged (see finding 7). Fonts: local, `font-display` already set, both still preloaded (hashed names), nothing removed.
- **Cloudflare**: all JS/CSS/fonts/AVIF/WebP now have content hashes (`static/…`) and get `immutable`; HTML always revalidates; remaining `/assets/*` (stable names) get 1 day + stale-while-revalidate; admin and `/api` stay `no-store`. Rules were checked so none overlap (Cloudflare merges headers from all matching rules). `<link rel=preconnect>` to Supabase added to the HTML. Brotli, HTTP/2 and HTTP/3 are applied by Cloudflare automatically; nothing to configure.
- **CLS**: `#site-header` and `#main-content` reserve space before content arrives.
- **Supabase**: migration `006_performance_indexes.sql` (additive, idempotent; RLS and grants untouched).
- **Security re-check**: no service-role/secret keys in `dist` (`npm run verify`), no private responses cached, RLS/migrations 001-005 unchanged and their 40 DB tests still pass. Note: `balanced` obfuscation is lighter than before; obfuscation was never a security control.

## Measurements (before = v6.5 build, after = v6.6 build)
**Code transfer (brotli), home route:** `app.js` 77.2 KB → 42.7 KB (−45 %); admin `admin.js` 51.7 → 31.2 KB; home HTML+CSS+JS+fonts 171 KB → 138 KB (7 files each). No JS is render-blocking any more.

**Images (original → at ≤ 800 px):** photos total 1,538,811 B → WebP 547,794 B (−64 %) → AVIF 360,096 B (−77 %). Header logo PNG 83 KB → lossless WebP 320 px variant for 1× screens. Quality: PSNR vs original 37.5–45.1 dB (WebP) and 37.9–45.1 dB (AVIF); one AVIF viewed by eye, no visible artefacts. Mobile phones now receive the 480/800 px files rather than the 1280–1600 px originals.

**Boot simulation (jsdom, 3 runs, median ms to header + content in DOM):**
| scenario | v6.5 | v6.6 |
|---|---|---|
| first visit, Supabase 300 ms | 614 | 598 |
| first visit, Supabase 1500 ms | 1724 | 1639 |
| first visit, Supabase unreachable | 4670 | 3656 |
| **return visit, cache 10 min old, Supabase 1500 ms** | **1673** | **127** |

## Tests actually run (in this environment)
`npm run lint` (syntax check of 19 source files): pass · production build: pass · `npm run verify` and `npm run check` (163 references, every image variant exists): pass · `npm test` (28): pass · `scripts/db-test.py` (42, incl. index plans): pass · jsdom smoke: home section order, 38 discovered routes render without error, gallery lightbox, certifications, admin login page loads, banner/hero markup (first image `fetchpriority=high`, AVIF+WebP sources, all images have width/height) · build guards (no site key / test key / secret key abort).
**Not run:** Lighthouse/PageSpeed, real-browser console check, INP/CLS/LCP, mobile device and throttled-network tests, admin panel actions against live Supabase, authentication against live Supabase, Cloudflare header verification on a live URL.

## Files changed vs v6.5
Modified: `_headers.template`, `js/components/components.js`, `js/main.js`, `js/pages/pages.js`, `js/services/api.js`, `package.json`, `scripts/build.mjs`, `scripts/verify-dist.mjs`, `scripts/db-test.py`. Added: `supabase/migrations/006_performance_indexes.sql`, `scripts/{check-assets,lint,report-sizes}.mjs`, `scripts/bench-boot.cjs`, `docs/PERFORMANCE-REPORT.md`.

## Removed assets
**None removed.** Every file under `assets/` is referenced or is a licence file. Two pairs of source images are byte-identical (`banners/banner-vizhinjam-group.jpg` = `gallery/industrial-visit-vizhinjam-group.jpg`, and the two Vizhinjam posters) but are referenced from different paths; the optimized variants are content-hashed so they are stored once.

## Remaining bottlenecks / recommendations
1. Measure on the real deployment (Lighthouse mobile) before further tuning; the hero image and the 3.5 s first-visit wait are the two things to watch.
2. First-visit render still depends on Supabase because the header, contact details and announcements come from it. A build-time snapshot of the public content (pre-rendered into the HTML) would remove this entirely; that needs a deeper change and was not done.
3. `skelora-reel.mp4` (9.2 MB): re-encode (e.g. H.264 720p ≈ 2-3 MB) or move to YouTube; it is not loaded until opened.
4. Remote (Supabase-stored) images are not responsive; enable Supabase image transformations (paid) or upload smaller variants.
5. Admin media list loads all rows; add pagination if the library grows beyond a few hundred items.
6. Admin app ships the 222 KB supabase-js (48 KB brotli); fine for an admin tool.
7. Hash-routing (`#/page`) means each page is not separately crawlable/cacheable by Google; SEO would need pre-rendered pages.

## Cloudflare Pages deployment
Build command `npm ci && npm run build && npm run check`, output `dist`, variables as in `docs/ENVIRONMENT.md` (`SITE_URL` optional, makes `og:image` absolute). Then run migration `006` in Supabase. After deploy: check `curl -sI https://SITE/static/<file>` shows `immutable`, `curl -sI https://SITE/` shows `max-age=0, must-revalidate`, and run Lighthouse. Nothing in Cloudflare DNS/account settings is changed by this repo.

## Supabase compatibility
Same REST calls, same tables, no schema or RLS change; only additive indexes. Verified by the DB suite against a local PostgreSQL with stubbed Supabase auth, not against hosted Supabase.
