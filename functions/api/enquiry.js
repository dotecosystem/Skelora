/* Cloudflare Pages Function: POST /api/enquiry
   FAILS CLOSED: unless ENVIRONMENT is exactly "development", Turnstile verification is mandatory.
   Env (plain vars):   SUPABASE_URL, ALLOWED_ORIGIN (comma list), ENVIRONMENT ("production" or "development"), SUPABASE_PUBLISHABLE_KEY
   Env (encrypted secrets): ENQUIRY_TOKEN, TURNSTILE_SECRET   (never in the repo, never in the frontend build) */
const H = { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const clip = (v, n) => String(v == null ? "" : v).trim().slice(0, n);

async function verifyTurnstile(env, token, ip) {
  if (!token) return { ok: false, status: 403, error: "challenge required" };
  const f = new FormData();
  f.set("secret", env.TURNSTILE_SECRET); f.set("response", token); if (ip) f.set("remoteip", ip);
  f.set("idempotency_key", crypto.randomUUID());
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: f, signal: ctl.signal });
    if (!r.ok) return { ok: false, status: 503, error: "verification unavailable" };      // fail closed
    const t = await r.json();
    if (t.success !== true) return { ok: false, status: 403, error: "challenge failed" };
    const host = env.TURNSTILE_HOSTNAME;                                                   // optional extra binding
    if (host && t.hostname && t.hostname !== host) return { ok: false, status: 403, error: "challenge failed" };
    return { ok: true };
  } catch (e) { return { ok: false, status: 503, error: "verification unavailable" }; }  // network error/timeout: fail closed
  finally { clearTimeout(timer); }
}

/* Best-effort per-IP limiter (Cache API, per data centre): 5 enquiries / 10 min. It works on *.pages.dev, where no Cloudflare
   WAF/rate-limiting zone exists. It is a backstop, NOT a replacement for the zone rate-limiting rules in /cloudflare. */
async function overLimit(ip) {
  if (typeof caches === "undefined" || !caches.default || !ip) return false;
  const c = caches.default, k = new Request("https://rl.skelora.internal/enquiry/" + encodeURIComponent(ip));
  const hit = await c.match(k), n = hit ? parseInt(await hit.text(), 10) || 0 : 0;
  if (n >= 5) return true;
  await c.put(k, new Response(String(n + 1), { headers: { "Cache-Control": "max-age=600" } }));
  return false;
}

export async function onRequestPost({ request, env }) {
  const dev = env.ENVIRONMENT === "development";
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.ENQUIRY_TOKEN) return J({ error: "service unavailable" }, 503);
  if (!dev && !env.TURNSTILE_SECRET) return J({ error: "service unavailable" }, 503);      // production without the secret: refuse everything
  const allowed = String(env.ALLOWED_ORIGIN || "").split(",").map((x) => x.trim()).filter(Boolean);
  const origin = request.headers.get("Origin") || "";
  if (!allowed.length || !allowed.includes(origin)) return J({ error: "forbidden" }, 403);
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return J({ error: "bad request" }, 415);
  const raw = await request.text();
  if (raw.length > 8192) return J({ error: "too large" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return J({ error: "bad request" }, 400); }
  if (b.website) return J({ ok: true });                                                    // honeypot: pretend success
  const e = { name: clip(b.name, 100), phone: clip(b.phone, 20), course: clip(b.course, 120), mode: clip(b.mode, 10), message: clip(b.message, 2000) };
  if (!e.name || !/^\+?[0-9 ()-]{7,20}$/.test(e.phone) || !e.course || !["Online", "Offline", "Hybrid"].includes(e.mode)) return J({ error: "invalid" }, 422);
  if (await overLimit(request.headers.get("CF-Connecting-IP"))) return J({ error: "too many" }, 429);
  if (!dev || env.TURNSTILE_SECRET) {                                                       // mandatory in production; optional locally
    const v = await verifyTurnstile(env, clip(b.turnstile, 2048), request.headers.get("CF-Connecting-IP"));
    if (!v.ok) return J({ error: v.error }, v.status);
  }
  let r;
  try {
    r = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/rpc/submit_enquiry", {
      method: "POST",
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + env.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_token: env.ENQUIRY_TOKEN, p: e })
    });
  } catch { return J({ error: "failed" }, 502); }
  if (r.ok) return J({ ok: true });
  return J({ error: r.status === 400 ? "too many" : "failed" }, r.status === 400 ? 429 : 502);
}
export const onRequest = () => J({ error: "method not allowed" }, 405);
