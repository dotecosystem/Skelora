// Unit tests for functions/api/enquiry.js with a mocked fetch (no network, no Supabase). Run: npm test
import { onRequestPost } from "../functions/api/enquiry.js";
let pass = 0, fail = 0, calls;
const base = { ALLOWED_ORIGIN: "https://x.pages.dev,https://www.x.com", SUPABASE_URL: "https://p.supabase.co", SUPABASE_PUBLISHABLE_KEY: "pk", ENQUIRY_TOKEN: "tok", TURNSTILE_SECRET: "sec", ENVIRONMENT: "production" };
const good = { name: "A B", phone: "+91 7736071200", course: "Tally", mode: "Online", message: "hi", turnstile: "tok123" };
const req = (b, h = {}) => ({ headers: new Headers({ Origin: "https://x.pages.dev", "Content-Type": "application/json", "CF-Connecting-IP": "1.2.3.4", ...h }), text: async () => typeof b === "string" ? b : JSON.stringify(b) });
function mock({ ts = { success: true }, tsStatus = 200, tsThrow = false, rpc = 204 } = {}) {
  calls = [];
  globalThis.fetch = async (u, o) => {
    calls.push(String(u));
    if (String(u).includes("turnstile")) { if (tsThrow) throw new Error("net"); return new Response(JSON.stringify(ts), { status: tsStatus }); }
    return new Response(rpc === 204 ? null : "{}", { status: rpc });
  };
}
async function t(name, r, env, expect, opts, extra) {
  mock(opts); const x = await onRequestPost({ request: r, env });
  const ok = x.status === expect && (!extra || extra()); ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + " -> " + x.status + (ok ? "" : " (expected " + expect + ")"));
}
const rpcCalled = () => calls.some((c) => c.endsWith("/rpc/submit_enquiry")), noRpc = () => !rpcCalled();
await t("prod: valid + Turnstile ok -> forwarded", req(good), base, 200, {}, rpcCalled);
await t("prod: secret missing -> 503 fail closed", req(good), { ...base, TURNSTILE_SECRET: "" }, 503, {}, noRpc);
await t("prod: token missing -> 403", req({ ...good, turnstile: "" }), base, 403, {}, noRpc);
await t("prod: Turnstile says fail -> 403", req(good), base, 403, { ts: { success: false } }, noRpc);
await t("prod: Turnstile HTTP 500 -> 503 fail closed", req(good), base, 503, { tsStatus: 500 }, noRpc);
await t("prod: Turnstile network error -> 503 fail closed", req(good), base, 503, { tsThrow: true }, noRpc);
await t("prod: hostname mismatch -> 403", req(good), { ...base, TURNSTILE_HOSTNAME: "x.pages.dev" }, 403, { ts: { success: true, hostname: "evil.com" } }, noRpc);
await t("ENVIRONMENT='Development' (wrong case) is still production", req({ ...good, turnstile: "" }), { ...base, ENVIRONMENT: "Development" }, 403, {}, noRpc);
await t("ENVIRONMENT unset is production", req({ ...good, turnstile: "" }), { ...base, ENVIRONMENT: undefined }, 403, {}, noRpc);
await t("dev without secret: skips Turnstile, forwarded", req({ ...good, turnstile: "" }), { ...base, ENVIRONMENT: "development", TURNSTILE_SECRET: "" }, 200, {}, () => rpcCalled() && !calls.some((c) => c.includes("turnstile")));
await t("dev with test secret: still verifies", req({ ...good, turnstile: "" }), { ...base, ENVIRONMENT: "development" }, 403, {}, noRpc);
await t("second allowed origin accepted", req(good, { Origin: "https://www.x.com" }), base, 200);
await t("wrong origin -> 403", req(good, { Origin: "https://evil.com" }), base, 403, {}, noRpc);
await t("missing origin -> 403", req(good, { Origin: "" }), base, 403);
await t("no ALLOWED_ORIGIN -> 403", req(good), { ...base, ALLOWED_ORIGIN: "" }, 403);
await t("missing ENQUIRY_TOKEN -> 503", req(good), { ...base, ENQUIRY_TOKEN: "" }, 503);
await t("non-JSON -> 415", req(good, { "Content-Type": "text/plain" }), base, 415);
await t("oversize -> 413", req("x".repeat(9000)), base, 413);
await t("bad JSON -> 400", req("{"), base, 400);
await t("bad mode -> 422", req({ ...good, mode: "Hack" }), base, 422, {}, noRpc);
await t("bad phone -> 422", req({ ...good, phone: "abc" }), base, 422);
await t("honeypot: 200 but nothing forwarded", req({ ...good, website: "bot" }), base, 200, {}, () => calls.length === 0);
await t("DB rate limit (400) -> 429", req(good), base, 429, { rpc: 400 });
await t("DB error -> 502", req(good), base, 502, { rpc: 500 });
for (const [n, env, o] of [["ok", base, {}], ["fail", base, { ts: { success: false } }], ["503", { ...base, TURNSTILE_SECRET: "" }, {}]]) {
  mock(o); const x = await onRequestPost({ request: req(good), env }); const body = await x.text();
  const ok = !body.includes("sec") && !body.includes("tok") && !body.includes("pk"); ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + "no secret/token/key in response body (" + n + ")");
}
// per-IP soft limiter with a fake Cache API
{ const store = new Map(); globalThis.caches = { default: { match: async (k) => store.get(k.url) && new Response(store.get(k.url)), put: async (k, r) => { store.set(k.url, await r.text()); } } };
  const codes = []; for (let i = 0; i < 7; i++) { mock(); const x = await onRequestPost({ request: req(good), env: base }); codes.push(x.status); }
  const ok = codes.slice(0, 5).every((c) => c === 200) && codes[5] === 429 && codes[6] === 429; ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + "per-IP limiter: 5 allowed, then 429 (" + codes.join(",") + ")"); delete globalThis.caches; }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
