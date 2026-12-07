// Finds missing files: every assets/..., static/... and relative script/link reference in dist must exist.
import fs from "node:fs"; import path from "node:path";
const dist = path.join(process.cwd(), "dist"), missing = new Set(); let checked = 0;
const exists = (rel, base) => fs.existsSync(path.join(base, rel));
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), s = fs.statSync(p);
  if (s.isDirectory()) { walk(p); continue; }
  if (!/\.(html|css|js)$/.test(n)) continue;
  const t = fs.readFileSync(p, "utf8"), base = path.dirname(p);
  const refs = [...t.matchAll(/(?:src|href)="((?:\.\.\/)?(?:static|assets)\/[^"?#]+)"/g)].map((m) => [m[1], base]);
  for (const m of t.matchAll(/["'(]((?:\.\.\/)?assets\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp|avif|svg|ico|woff2|mp4|pdf))/g)) refs.push([m[1], n.endsWith(".css") ? base : dist]);
  for (const m of t.matchAll(/url\(([A-Za-z0-9_.-]+\.woff2)\)/g)) refs.push([m[1], base]);
  for (const [r, b] of refs) { checked++; const rel = r.replace(/^\.\.\//, ""); if (!exists(r, b) && !exists(rel, dist)) missing.add(path.relative(dist, p) + " -> " + r); } } })(dist);
// responsive image variants are built at runtime from the manifest, so verify every variant file exists
{ const cfg = fs.readdirSync(path.join(dist, "static")).find((f) => f.startsWith("config."));
  const IMG = JSON.parse(fs.readFileSync(path.join(dist, "static", cfg), "utf8").match(/SKELORA_IMG=(\{.*\});/)[1]);
  for (const [src, m] of Object.entries(IMG)) { if (!exists(src, dist)) missing.add("original " + src); for (const w of m.v) for (const ext of m.a ? ["webp", "avif"] : ["webp"]) { checked++; if (!exists("static/img/" + m.id + "-" + w + "." + ext, dist)) missing.add("variant " + m.id + "-" + w + "." + ext + " of " + src); } } }
if (missing.size) { console.error("MISSING REFERENCES:\n" + [...missing].join("\n")); process.exit(1); }
console.log("assets ok: " + checked + " references checked, none missing");
