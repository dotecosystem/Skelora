// Prints image savings per source and an estimated first-load transfer (brotli) for the home route. Static estimate, not a browser trace.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
const dist = path.join(process.cwd(), "dist"), sz = (f) => fs.statSync(path.join(dist, f)).size;
const cfg = fs.readdirSync(path.join(dist, "static")).find((f) => f.startsWith("config."));
const IMG = JSON.parse(fs.readFileSync(path.join(dist, "static", cfg), "utf8").match(/SKELORA_IMG=(\{.*\});/)[1]);
let o = 0, w = 0, a = 0;
console.log("image".padEnd(52), "original  webp@800  avif@800");
for (const [src, m] of Object.entries(IMG)) { const x = m.v.filter((v) => v <= 800).pop() || m.v[0];
  const orig = sz(src), wb = sz("static/img/" + m.id + "-" + x + ".webp"), av = m.a ? sz("static/img/" + m.id + "-" + x + ".avif") : wb;
  if (m.a) { o += orig; w += wb; a += av; } console.log(src.padEnd(52), String(orig).padStart(8), String(wb).padStart(9), String(av).padStart(10)); }
console.log("photos total".padEnd(52), String(o).padStart(8), String(w).padStart(9), String(a).padStart(10));
const br = (f) => zlib.brotliCompressSync(fs.readFileSync(path.join(dist, f))).length;
const files = ["index.html", ...fs.readdirSync(path.join(dist, "static")).filter((f) => /^(main|config|defaults|app)\./.test(f) || f.endsWith(".woff2")).map((f) => "static/" + f)];
let t = 0; for (const f of files) { const b = f.endsWith(".woff2") ? sz(f) : br(f); t += b; }
console.log("\nHome first-load code+fonts (brotli, fonts as-is):", t, "bytes in", files.length, "files");
