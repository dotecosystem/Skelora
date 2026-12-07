// Reproducible production build -> dist/. Reads ONLY public values from env (never secrets).
//   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TURNSTILE_SITE_KEY, ENQUIRY_ENDPOINT (default /api/enquiry), GA_ID,
//   SITE_URL (optional, makes og:image absolute), BUILD_OBFUSCATION = balanced (default) | full | off
// Output uses content-hashed filenames under dist/static and dist/assets/img, so those can be cached as immutable.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { minify } from "terser"; import { minify as minCss } from "csso"; import { minify as minHtml } from "html-minifier-terser"; import JO from "javascript-obfuscator"; import sharp from "sharp";
const root = process.cwd(), dist = path.join(root, "dist"), rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
const env = process.env, key = env.SUPABASE_PUBLISHABLE_KEY || "";
const DEV = process.argv.includes("--dev");
if (!DEV) {   // production builds fail closed: no Turnstile site key, no build
  for (const n of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "TURNSTILE_SITE_KEY"]) if (!env[n]) throw new Error("Production build needs " + n + " (use `npm run build:dev` for local development).");
  if (/^1x0{20,}|^2x0{20,}|^3x0{20,}/.test(env.TURNSTILE_SITE_KEY)) throw new Error("TURNSTILE_SITE_KEY is a Cloudflare TEST key; use a real site key for production.");
}
if (/^sb_secret_/.test(key)) throw new Error("Refusing to build: SUPABASE_PUBLISHABLE_KEY looks like a SECRET key.");
if (key.split(".").length === 3) { try { const r = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role; if (r && r !== "anon") throw new Error("role=" + r); } catch (e) { if (String(e.message).startsWith("role=")) throw new Error("Refusing to build: key is not an anon key (" + e.message + ")."); } }

const MODE = env.BUILD_OBFUSCATION || "balanced";
const OBF = { full: { compact: true, simplify: true, stringArray: true, stringArrayThreshold: 0.75, stringArrayEncoding: ["base64"], stringArrayRotate: true, stringArrayShuffle: true, renameGlobals: false, identifierNamesGenerator: "hexadecimal", splitStrings: true, splitStringsChunkLength: 12, controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, sourceMap: false, target: "browser" },
  balanced: { compact: true, simplify: true, stringArray: true, stringArrayThreshold: 0.5, stringArrayEncoding: [], stringArrayRotate: true, stringArrayShuffle: true, renameGlobals: false, identifierNamesGenerator: "mangled-shuffled", splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, sourceMap: false, target: "browser" } }[MODE];
const js = async (code, obf) => { const m = await minify(code, { compress: { passes: 2 }, mangle: true, format: { comments: false }, sourceMap: false }); return obf && OBF ? JO.obfuscate(m.code, OBF).getObfuscatedCode() : m.code; };

fs.rmSync(dist, { recursive: true, force: true });
const wr = (f, d) => { fs.mkdirSync(path.dirname(path.join(dist, f)), { recursive: true }); fs.writeFileSync(path.join(dist, f), d); };
const H = (d) => crypto.createHash("sha256").update(d).digest("hex").slice(0, 10);
const MAP = {};   // source path -> hashed output path (relative to dist)
const emit = (srcRel, content, ext) => { const out = "static/" + path.basename(srcRel).replace(/\.[^.]+$/, "") + "." + H(content) + "." + (ext || path.extname(srcRel).slice(1)); wr(out, content); MAP[srcRel] = out; return out; };

// ---------- images: AVIF + WebP responsive variants (content-hashed, de-duplicated), originals kept as the <img> fallback ----------
const IMG = {}, PHOTO_DIRS = ["assets/banners", "assets/gallery", "assets/covers"], LOGOS = ["assets/images/skelora-logo-gold-sm.png", "assets/brand/logo-word.png", "assets/brand/logo-mark.png", "assets/brand/logo-institute.png"];
const write = (name, buf) => { const f = "static/img/" + name; if (!fs.existsSync(path.join(dist, f))) wr(f, buf); };
for (const dir of PHOTO_DIRS) for (const f of fs.readdirSync(path.join(root, dir)).filter((x) => /\.jpe?g$/i.test(x))) {
  const rel = dir + "/" + f, buf = fs.readFileSync(path.join(root, rel)), id = H(buf), m = await sharp(buf).metadata();
  const ws = [...new Set([480, 800, 1200, 1600].filter((w) => w < m.width).concat([m.width]))];
  for (const w of ws) { const r = sharp(buf).rotate().resize({ width: w, withoutEnlargement: true });
    write(id + "-" + w + ".webp", await r.clone().webp({ quality: 80, effort: 5 }).toBuffer());
    write(id + "-" + w + ".avif", await r.clone().avif({ quality: 52, effort: 4 }).toBuffer()); }
  IMG[rel] = { w: m.width, h: m.height, id, v: ws, a: 1 };
}
for (const rel of LOGOS) {   // transparent logos: lossless WebP only (no AVIF), so quality is unchanged
  const buf = fs.readFileSync(path.join(root, rel)), id = H(buf), m = await sharp(buf).metadata();
  const ws = [...new Set([Math.round(m.width / 2), m.width])];
  for (const w of ws) write(id + "-" + w + ".webp", await sharp(buf).resize({ width: w, withoutEnlargement: true }).webp({ lossless: true, effort: 5 }).toBuffer());
  IMG[rel] = { w: m.width, h: m.height, id, v: ws, a: 0 };
}

// ---------- fonts (local, content-hashed) ----------
const fonts = fs.readdirSync(path.join(root, "assets/fonts")).filter((x) => x.endsWith(".woff2"));
for (const f of fonts) emit("assets/fonts/" + f, fs.readFileSync(path.join(root, "assets/fonts", f)));

// ---------- css ----------
let css = minCss(rd("css/main.css")).css;
for (const f of fonts) css = css.split("../assets/fonts/" + f).join(path.basename(MAP["assets/fonts/" + f]));
emit("css/main.css", css);
let acss = minCss(rd("admin/admin.css")).css;
for (const f of fonts) acss = acss.split("../assets/fonts/" + f).join(path.basename(MAP["assets/fonts/" + f]));
emit("admin/admin.css", acss);

// ---------- js ----------
const cfg = `window.SKELORA_CONFIG=${JSON.stringify({ supabaseUrl: env.SUPABASE_URL || "", supabaseKey: key, enquiryEndpoint: env.ENQUIRY_ENDPOINT ?? "/api/enquiry", turnstileSiteKey: env.TURNSTILE_SITE_KEY || (DEV ? "1x00000000000000000000AA" : ""), bucket: "site-media", timeoutMs: 4500, gaId: env.GA_ID || "" })};`;
emit("js/services/config.js", cfg + "window.SKELORA_IMG=" + JSON.stringify(IMG) + ";");
emit("js/data/defaults.js", await js(rd("js/data/defaults.js"), false));
const parts = ["js/data/logos.js", "js/services/api.js", "js/components/components.js", "js/components/navigation.js", "js/components/about-intro.js", "js/pages/pages.js", "js/main.js"];
emit("js/app.js", await js(parts.map(rd).join(";\n"), true));
emit("admin/vendor/supabase.js", await js(rd("admin/vendor/supabase.js"), false));
emit("admin/admin.js", await js(rd("admin/admin.js"), true));

// ---------- html ----------
const supaOrigin = env.SUPABASE_URL ? new URL(env.SUPABASE_URL).origin : "";
let html = rd("index.html");
html = html.replace(/<script src="js\/(data\/logos|services\/api|components\/[a-z-]+|pages\/pages|main)\.js"><\/script>\s*/g, "");
html = html.replace('<script src="js/services/config.js"></script>', '<script src="' + MAP["js/services/config.js"] + '" defer></script>')
  .replace('<script src="js/data/defaults.js"></script>', '<script src="' + MAP["js/data/defaults.js"] + '" defer></script><script src="' + MAP["js/app.js"] + '" defer></script>')
  .replace('href="css/main.css"', 'href="' + MAP["css/main.css"] + '"');
for (const f of fonts) html = html.split("assets/fonts/" + f).join(MAP["assets/fonts/" + f]);
if (supaOrigin) html = html.replace('<link rel="stylesheet"', '<link rel="preconnect" href="' + supaOrigin + '" crossorigin><link rel="stylesheet"');
if (env.SITE_URL) html = html.replace('content="assets/images/og-image.png"', 'content="' + env.SITE_URL.replace(/\/$/, "") + '/assets/images/og-image.png"');
html = html.replace("</head>", '<style>#site-header:empty{min-height:68px}#main-content{min-height:70vh}</style></head>');
const inline = (html.match(/<script>([^<]*)<\/script>/) || [])[1];
const cspHash = inline ? "'sha256-" + crypto.createHash("sha256").update(inline).digest("base64") + "'" : "";
wr("index.html", await minHtml(html, { collapseWhitespace: true, removeComments: true, minifyCSS: true, minifyJS: false }));

let ah = rd("admin/index.html");
ah = ah.replace('href="admin.css"', 'href="../' + MAP["admin/admin.css"] + '"').replace('src="../js/services/config.js"', 'src="../' + MAP["js/services/config.js"] + '"')
  .replace('src="../js/data/defaults.js"', 'src="../' + MAP["js/data/defaults.js"] + '"').replace('src="vendor/supabase.js"', 'src="../' + MAP["admin/vendor/supabase.js"] + '"').replace('src="admin.js"', 'src="../' + MAP["admin/admin.js"] + '"');
wr("admin/index.html", await minHtml(ah, { collapseWhitespace: true, removeComments: true, minifyCSS: true }));
for (const f of ["admin/manifest.webmanifest", "admin/icon-192.png", "admin/icon-512.png"]) fs.cpSync(path.join(root, f), path.join(dist, f));

// ---------- service worker: shell = the hashed files; cache name = hash of them ----------
const shell = ["admin/admin.css", "admin/admin.js", "admin/vendor/supabase.js", "js/services/config.js", "js/data/defaults.js"].map((k) => "../" + MAP[k]);
let sw = rd("admin/sw.js").replace(/const VERSION = "[^"]*";/, 'const VERSION = "skelora-admin-' + H(shell.join()) + '";')
  .replace(/const SHELL = \[[\s\S]*?\];/, 'const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", ' + shell.map((s) => JSON.stringify(s)).join(", ") + "];");
wr("admin/sw.js", await js(sw, false));

// ---------- static assets (originals are kept as fallbacks; fonts are served only from their hashed copies) ----------
fs.cpSync(path.join(root, "assets"), path.join(dist, "assets"), { recursive: true });
for (const f of fonts) fs.rmSync(path.join(dist, "assets/fonts", f), { force: true });

// ---------- Cloudflare Pages headers ----------
const supa = supaOrigin || "https://*.supabase.co";
wr("_headers", rd("_headers.template").replaceAll("__SUPABASE__", supa).replaceAll("__INLINE_HASH__", cspHash));
console.log("build ok ->", dist, "| obfuscation:", MODE, "| images:", Object.keys(IMG).length, "sources");
