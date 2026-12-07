// Simulated boot benchmark in jsdom (NOT a browser): time until header+main are painted into the DOM, with a fake Supabase latency.
// usage: node scripts/bench-boot.cjs <distDir> <label>   (serves dist itself)
const http = require("http"), fs = require("fs"), path = require("path"), { JSDOM, VirtualConsole } = require("jsdom");
const dist = path.resolve(process.argv[2]), label = process.argv[3] || dist;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { let f = path.join(dist, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" }); r.end(b); } }); });
async function run(sc) {
  const vc = new VirtualConsole(); const t0 = Date.now(); let reqs = 0;
  const dom = await JSDOM.fromURL("http://localhost:" + srv.address().port + "/index.html", { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.scrollTo = () => {};
      w.fetch = (u) => { reqs++; if (sc.hang) return new Promise(() => {}); return new Promise((res) => setTimeout(() => res({ ok: true, status: 200, json: async () => [], text: async () => "[]" }), sc.latency)); };
      if (sc.cached) { const o = JSON.stringify({ t: Date.now() - 10 * 60 * 1000, k: "https://salodhmumebihqlybvne.supabase.co", v: { settings: [], items: [] } });
        try { w.localStorage.setItem("skelora_remote_cache_v3", o); w.sessionStorage.setItem("skelora_remote_cache_v2", o); } catch (e) {} } } });
  const d = dom.window.document; let t = null;
  while (Date.now() - t0 < 9000) { const m = d.getElementById("main-content"), h = d.getElementById("site-header"); if (h && h.innerHTML.length > 50 && m && m.querySelector(".hero, section")) { t = Date.now() - t0; break; } await new Promise((r) => setTimeout(r, 25)); }
  dom.window.close(); return t;
}
srv.listen(0, async () => {
  const scenarios = [["first visit, Supabase 300 ms", { latency: 300 }], ["first visit, Supabase 1500 ms (slow network)", { latency: 1500 }], ["first visit, Supabase unreachable", { hang: true }], ["return visit (cache 10 min old), Supabase 1500 ms", { latency: 1500, cached: true }]];
  for (const [n, sc] of scenarios) { const r = []; for (let i = 0; i < 3; i++) r.push(await run(sc)); r.sort((a, b) => a - b); console.log((label + " | " + n).padEnd(92), "median " + r[1] + " ms  (runs: " + r.join(", ") + ")"); }
  srv.close(); process.exit(0);
});
