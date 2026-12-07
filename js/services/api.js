/* ==========================================================================
   SKELORA — data integration layer (api.js)

   One place that decides where content comes from:
     1. Supabase (public, read-only REST) when js/services/config.js has a URL + key
     2. js/data/defaults.js built-in content otherwise, or when a request fails / times out

   No client library is needed: Supabase's REST endpoint is plain fetch().
   The admin app writes rows; this site only ever READS content and INSERTS
   enquiries. Browser localStorage is never treated as a sync channel between
   devices. The only cache used is a 60-second sessionStorage copy of the last
   successful response, purely to avoid re-fetching on every page change.
   ========================================================================== */
(function () {
  "use strict";
  var SK = (window.SK = window.SK || {});
  var D = SK.data;
  var C = window.SKELORA_CONFIG || {};
  var CACHE_KEY = "skelora_remote_cache_v3";

  var FRIENDLY_FAILURE = "Your enquiry could not be saved. Please try again or contact SKELORA on " + D.contact.phone + ".";
  var TOO_MANY = "You have sent several enquiries recently. Please wait a few minutes or call SKELORA on " + D.contact.phone + ".";

  function configured() {
    return !!(C.supabaseUrl && C.supabaseKey && /^https:\/\//.test(C.supabaseUrl));
  }

  function headers(extra) {
    var h = { apikey: C.supabaseKey, Accept: "application/json" };
    // New-style publishable keys (sb_publishable_...) are opaque strings, not JWTs, so they must not be sent as a Bearer token.
    if (C.supabaseKey.indexOf("sb_") !== 0) h.Authorization = "Bearer " + C.supabaseKey;
    for (var k in extra || {}) h[k] = extra[k];
    return h;
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error("timeout")); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function select(table, query) {
    var url = C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/" + encodeURIComponent(table) + "?" + (query || "select=*");
    return withTimeout(fetch(url, { headers: headers() }), C.timeoutMs || 4500).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  /* ---------- path helpers: admin records store "/gallery" style links ---------- */
  function resolveHref(href) {
    if (!href) return "";
    if (/^(https?:|mailto:|tel:|#)/i.test(href)) return href;
    var clean = String(href).split("?")[0].replace(/\/+$/, "") || "/";
    if (D.routes[clean]) return D.routes[clean] + (href.indexOf("?") > -1 ? "?" + href.split("?")[1] : "");
    var m = clean.match(/^\/courses\/([a-z0-9-]+)$/);
    if (m) return "courses/" + m[1] + ".html";
    m = clean.match(/^\/blog\/([a-z0-9-]+)$/);
    if (m) return "article.html?slug=" + m[1];
    /* anything with another scheme (javascript:, data:, vbscript:) or a protocol-relative //host is never emitted */
    if (/^\s*([a-z][a-z0-9+.-]*:|\/\/|\\)/i.test(href)) return "#";
    return href.replace(/^\//, "");
  }
  function resolveMedia(src) {
    if (!src) return "";
    if (/^(https?:|blob:|data:image\/(png|jpe?g|webp|gif|avif);)/i.test(src)) return src;
    if (/^\s*([a-z][a-z0-9+.-]*:|\/\/|\\)/i.test(src)) return "";
    return String(src).replace(/^\.?\//, "");
  }

  /* ---------- helpers for admin-stored values ---------- */
  function arr(v) {
    if (Array.isArray(v)) return v.map(String).map(function (s) { return s.trim(); }).filter(Boolean);
    return String(v || "").split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function str(v, d) { return v == null || v === "" ? d || "" : String(v); }

  /* ---------- normalisers: stored JSON -> shape the page renderers expect ---------- */
  function nBanner(r) {
    return { src: resolveMedia(r.src), video: /\.(mp4|webm)(\?|$)/i.test(r.video || "") ? resolveMedia(r.video) : "", alt: str(r.alt), href: resolveHref(r.href), fit: r.fit === "contain" ? "contain" : "cover", position: r.position || undefined, illustrative: !!r.illustrative };
  }
  function nGallery(r) {
    var type = r.type === "video" || r.type === "youtube" ? r.type : "image";
    return { type: type, src: type === "youtube" ? str(r.src) : resolveMedia(r.src), poster: resolveMedia(r.poster), caption: str(r.caption), alt: str(r.alt || r.caption), description: str(r.description) };
  }
  function nProgramme(r) {
    var slug = str(r.slug) || D.slugify(r.name || "");
    var kind = r.kind === "crash" ? "crash" : "diploma";
    var p = {
      slug: slug, name: str(r.name), kind: kind, area: str(r.area, "general"), duration: str(r.duration), eligibility: str(r.eligibility),
      enquiryCourse: str(r.enquiryCourse || r.name), software: arr(r.software), modules: arr(r.modules), features: arr(r.features),
      description: str(r.description), image: resolveMedia(r.image)
    };
    if (r.short) p.short = String(r.short);
    return p;
  }
  function nArticle(r) {
    var body = r.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = []; } }
    return {
      slug: str(r.slug) || D.slugify(r.title || ""), title: str(r.title), excerpt: str(r.excerpt), date: String(r.date || r.published_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      author: str(r.author, "SKELORA"), category: str(r.category), body: Array.isArray(body) ? body : [],
      cover: r.cover ? { src: resolveMedia(r.cover), alt: str(r.coverAlt) } : undefined
    };
  }
  function nHiring(r) {
    return { id: str(r.id || r.name), name: str(r.name), companies: (Array.isArray(r.companies) ? r.companies : []).map(function (c) {
      return typeof c === "string" ? { name: c } : { name: str(c.name), logo: resolveMedia(c.logo) };
    }).filter(function (c) { return c.name; }) };
  }

  /* ---------- remote load (settings + all content rows in parallel, one cached result) ---------- */
  var loadPromise = null;

  /* Cache of PUBLIC website content only (no user data). Stale-while-revalidate: a cached copy up to 7 days old paints the page at once,
     then a background request refreshes it for the next navigation. First visits wait for the network, with a shorter timeout. */
  var FRESH_MS = 60 * 1000, STALE_MS = 7 * 24 * 3600 * 1000, FIRST_TIMEOUT = 3500;
  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw), age = Date.now() - o.t;
      return o && o.k === C.supabaseUrl && age < STALE_MS ? { v: o.v, age: age } : null;
    } catch (e) { return null; }
  }
  function writeCache(v) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), k: C.supabaseUrl, v: v })); } catch (e) { /* storage unavailable or full */ }
  }

  function fetchRemote() {
    return Promise.all([
      select("site_settings", "select=key,value"),
      select("content_items", "select=id,collection,data,sort_order,published,created_at&published=eq.true&order=sort_order.asc,created_at.asc")
    ]).then(function (r) { return { settings: r[0], items: r[1] }; });
  }

  function byCollection(items) {
    var out = {};
    items.forEach(function (row) {
      var d = row.data && typeof row.data === "object" ? row.data : {};
      d._id = row.id; d._created = row.created_at;
      (out[row.collection] = out[row.collection] || []).push(d);
    });
    return out;
  }

  function applyRemote(v) {
    if (!v) return;
    var s = {};
    (v.settings || []).forEach(function (x) { s[x.key] = x.value; });
    var managed = Array.isArray(s.managed) ? s.managed : [];
    var c = byCollection(v.items || []);
    function use(key) { return c[key] && c[key].length || managed.indexOf(key) > -1; }

    if (use("banners")) D.banners = (c.banners || []).map(nBanner);
    if (use("gallery")) D.gallery = (c.gallery || []).map(nGallery);
    if (use("testimonials")) D.testimonials = (c.testimonials || []).map(function (x) { return { name: str(x.name), programme: str(x.programme), quote: str(x.quote) }; });
    if (use("articles")) D.articles = (c.articles || []).map(nArticle);
    if (use("software")) D.softwareShowcase = (c.software || []).map(function (x) { return { name: str(x.name), logo: resolveMedia(x.logo) || undefined }; });
    if (use("simulators")) D.simulatorShowcase = (c.simulators || []).map(function (x) { return { name: str(x.name), icon: str(x.icon, "network") }; });
    if (use("hiring")) D.hiringPartners = (c.hiring || []).map(nHiring).filter(function (g) { return g.name; });
    if (use("announcements")) {
      var now = new Date().toISOString();
      D.announcements = (c.announcements || []).filter(function (x) { return (!x.startsAt || x.startsAt <= now) && (!x.endsAt || x.endsAt >= now); })
        .map(function (x) { return { id: x._id, message: str(x.message), linkLabel: str(x.linkLabel), linkHref: resolveHref(x.linkHref || "") }; });
    }
    if (use("programmes")) {
      var list = (c.programmes || []).map(nProgramme).filter(function (p) { return p.name && p.slug; });
      D.programmes = list;
      D.diplomaProgrammes = list.filter(function (p) { return p.kind === "diploma"; });
      var seen = {};
      D.enquiryCourses = list.map(function (p) { return p.enquiryCourse || p.name; }).filter(function (n) { return n && !seen[n] && (seen[n] = true); });
    }

    var st = s.site_text;
    if (st && typeof st === "object") Object.keys(st).forEach(function (k) { if (st[k] != null && String(st[k]).trim() !== "") D.siteText[k] = String(st[k]); });
    var ct = s.contact;
    if (ct && typeof ct === "object") {
      var ph = String(ct.phone || "").replace(/[^0-9]/g, "").slice(-10);
      if (ph.length === 10) D.contact.phone = ph;
      if (ct.email) D.contact.email = String(ct.email);
      if (ct.address) D.contact.address = arr(ct.address);
      if (ct.whatsappMessage) D.contact.whatsappMessage = String(ct.whatsappMessage);
      if (ct.instagram) D.contact.instagram = String(ct.instagram);
      if (ct.map) D.contact.map = String(ct.map);
    }
    D.contact.whatsapp = "https://wa.me/91" + D.contact.phone + "?text=" + encodeURIComponent(D.contact.whatsappMessage);
    var so = s.social;
    D.social.forEach(function (x) {
      if (so && so[x.key]) x.href = String(so[x.key]);
      if (x.key === "instagram" && !(so && so.instagram)) x.href = D.contact.instagram;
      if (x.key === "whatsapp") x.href = D.contact.whatsapp;
      if (x.key === "google" && !(so && so.google)) x.href = D.contact.map;
    });
    if (s.brochure && typeof s.brochure === "object") {
      if (s.brochure.url) D.brochure.url = resolveMedia(s.brochure.url);
      if (s.brochure.fileName) D.brochure.fileName = String(s.brochure.fileName);
    }
  }

  /** Resolves once remote content (if configured) has been merged into SK.data. Never rejects. */
  function init() {
    if (loadPromise) return loadPromise;
    if (!configured()) { loadPromise = Promise.resolve({ source: "local" }); return loadPromise; }
    var cached = readCache();
    if (cached) {
      applyRemote(cached.v); loadPromise = Promise.resolve({ source: "cache" });
      if (cached.age > FRESH_MS) {   // refresh in the background; later navigations use the fresh copy, the current view never jumps
        withTimeout(fetchRemote(), (C.timeoutMs || 4500) + 500).then(function (v) { applyRemote(v); writeCache(v); }, function () { /* keep the cached copy */ });
      }
      return loadPromise;
    }
    loadPromise = withTimeout(fetchRemote(), FIRST_TIMEOUT).then(function (v) {
      applyRemote(v); writeCache(v); return { source: "supabase" };
    }, function () { return { source: "local-fallback" }; });
    return loadPromise;
  }

  /* ---------- async getters: pages only ever call these ---------- */
  function getBanners() { return init().then(function () { return D.banners.slice(); }); }
  function getGallery() { return init().then(function () { return D.gallery.slice(); }); }
  function getArticles(limit) {
    return init().then(function () {
      var list = D.articles.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
      return limit ? list.slice(0, limit) : list;
    });
  }
  function getArticle(slug) {
    return getArticles().then(function (l) { return l.filter(function (a) { return a.slug === slug; })[0]; });
  }

  /* ---------- visitor analytics: one anonymous row per page view (insert-only for visitors) ---------- */
  function visitorId() {
    try {
      var id = localStorage.getItem("skelora_vid");
      if (!id) { id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem("skelora_vid", id); }
      return id;
    } catch (e) { return "anon"; }
  }
  function track(path) {
    if (!configured()) return;
    try { if (localStorage.getItem("skelora_admin") === "1" || /[?&]notrack\b/.test(location.href)) return; } catch (e) { /* ignore */ }
    var url = C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/page_views";
    try {
      fetch(url, { method: "POST", keepalive: true, headers: headers({ "Content-Type": "application/json", Prefer: "return=minimal" }),
        body: JSON.stringify({ path: String(path || "/").slice(0, 200), visitor_id: visitorId(), referrer: (document.referrer || "").slice(0, 300) }) }).catch(function () { /* analytics must never break the site */ });
    } catch (e) { /* ignore */ }
  }

  /* ---------- enquiry validation (port of enquiry-schema.ts) ---------- */
  function validateEnquiry(f) {
    var e = {};
    var name = (f.name || "").trim();
    if (name.length < 2 || name.length > 100) e.name = "Please enter your full name.";
    var phone = (f.phone || "").trim();
    if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) e.phone = "Please enter a valid phone number.";
    if (D.enquiryCourses.indexOf(f.course) === -1) e.course = "Please select a course.";
    if (["Online", "Offline", "Hybrid"].indexOf(f.mode) === -1) e.mode = "Please select a training mode.";
    if ((f.message || "").trim().length > 2000) e.message = "Please keep your message under 2,000 characters.";
    return e;
  }

  function recentLimited(keys) {
    // Convenience guard only (per browser). Real rate limiting must be enforced in Supabase.
    var now = Date.now(), hit = false, store = {};
    try { store = JSON.parse(localStorage.getItem("skelora_enq_recent") || "{}"); } catch (e) { store = {}; }
    keys.forEach(function (k) {
      var list = (store[k] || []).filter(function (t) { return now - t < 10 * 60000; });
      if (list.length >= 3) hit = true;
      list.push(now); store[k] = list;
    });
    try { localStorage.setItem("skelora_enq_recent", JSON.stringify(store)); } catch (e) { /* ignore */ }
    return hit;
  }

  function enquiryFallbackText(f) {
    return ["New SKELORA website enquiry", "Name: " + f.name, "Phone: " + f.phone, "Programme: " + f.course,
      "Mode: " + f.mode, f.message ? "Message: " + f.message : ""].filter(Boolean).join("\n");
  }

  /**
   * Resolves { status } where status is:
   *   "saved"           database accepted the row
   *   "not-configured"  no backend connected: caller must offer WhatsApp / email instead
   * Rejects with Error(message) for rate-limit or failure messages that are safe to show.
   */
  function submitEnquiry(f, openedAt) {
    var clean = {
      name: f.name.trim(), phone: f.phone.trim(), course: f.course,
      mode: f.mode, message: (f.message || "").trim()
    };
    var ts = f.turnstile || "";
    // Bots submit instantly (or fill the hidden field): pretend success, store nothing.
    if ((f.website || "").length > 0) return Promise.resolve({ status: "saved" });
    if (openedAt && Date.now() - openedAt < 2500) return Promise.resolve({ status: "saved" });
    if (!configured()) return Promise.resolve({ status: "not-configured", text: enquiryFallbackText(clean) });
    if (recentLimited(["p:" + clean.phone.replace(/\D/g, "")])) return Promise.reject(new Error(TOO_MANY));
    /* production: server-side endpoint (Cloudflare Pages Function); development: direct insert protected by RLS */
    var viaFn = !!C.enquiryEndpoint;
    var url = viaFn ? C.enquiryEndpoint : C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/enquiries";
    return withTimeout(fetch(url, {
      method: "POST",
      headers: viaFn ? { "Content-Type": "application/json" } : headers({ "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify(viaFn ? Object.assign({ turnstile: ts }, clean) : clean)
    }), 10000).then(function (res) {
      if (res.status === 429) throw new Error(TOO_MANY);
      if (!res.ok) throw new Error(FRIENDLY_FAILURE);
      return { status: "saved" };
    }, function () { throw new Error(FRIENDLY_FAILURE); });
  }

  SK.api = {
    track: track, configured: configured, init: init, resolveHref: resolveHref, resolveMedia: resolveMedia,
    getBanners: getBanners, getGallery: getGallery, getArticles: getArticles, getArticle: getArticle,
    validateEnquiry: validateEnquiry, submitEnquiry: submitEnquiry, enquiryFallbackText: enquiryFallbackText
  };
})();
