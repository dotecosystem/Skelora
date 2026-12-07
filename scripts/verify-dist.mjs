// Post-build checks: no source maps, no private keys, no dev files, no service_role/secret strings.
import fs from "node:fs"; import path from "node:path";
const dist = path.join(process.cwd(), "dist"), bad = [];
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), s = fs.statSync(p);
  if (s.isDirectory()) { walk(p); continue; }
  if (/\.map$/.test(n) || /^(README|schema)/i.test(n) || n.endsWith(".sql")) bad.push("dev/map file: " + p);
  if (/\.(js|html|css|json|webmanifest)$/.test(n) || n === "_headers") { const t = fs.readFileSync(p, "utf8");
    if (/sourceMappingURL/.test(t)) bad.push("sourceMappingURL in " + p);
    if (/sb_secret_[A-Za-z0-9_-]{20,}|ENQUIRY_TOKEN|TURNSTILE_SECRET\b/.test(t)) bad.push("secret-like value in " + p);   // the bare words "service_role" appear in UI help text and in supabase-js itself; real service_role JWTs are caught below
    for (const j of t.match(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g) || []) { try { const r = JSON.parse(Buffer.from(j.split(".")[1], "base64url").toString()).role; if (r !== "anon") bad.push("non-anon JWT in " + p); } catch {} } } } })(dist);
if (bad.length) { console.error("VERIFY FAILED\n" + bad.join("\n")); process.exit(1); }
console.log("verify ok: no maps, no secret-like strings, no dev files");
