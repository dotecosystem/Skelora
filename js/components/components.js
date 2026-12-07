/* ==========================================================================
   SKELORA — shared UI components (components.js)
   Every function returns an HTML string. All dynamic text goes through esc().
   Page links are written as legacy file-style paths ("courses/x.html") and turned into
   hash routes ("#/courses/x") by u(); asset paths pass through unchanged.
   ========================================================================== */
(function () {
  "use strict";
  var SK = (window.SK = window.SK || {});
  var D = SK.data;

  /* ---------- tiny helpers ---------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var ASSET = /\.(jpe?g|png|webp|svg|gif|avif|mp4|webm|pdf|ico|json|xml|txt|woff2?|css|js)$/i;
  function u(path) {
    if (!path) return "";
    if (/^(https?:|mailto:|tel:|data:|blob:|#)/i.test(path)) return path;
    var p = String(path), q = "", i = p.indexOf("?");
    if (i > -1) { q = p.slice(i); p = p.slice(0, i); }
    if (/^(assets|admin)\//.test(p) || ASSET.test(p)) return path;
    p = p.replace(/^\.?\//, "").replace(/\.html$/, "");
    if (p === "article") { var m = q.match(/slug=([^&]+)/); return "#/blog" + (m ? "/" + m[1] : ""); }
    p = p.replace(/(^|\/)index$/, "");
    return "#/" + p + q;
  }
  /* Responsive <picture> for bundled assets: the build writes AVIF + WebP variants and a manifest (window.SKELORA_IMG).
     Images that are not in the manifest (for example uploads stored in Supabase) stay a plain <img> with dimensions + lazy loading.
     o: { sizes, w, h, cls, style, eager, priority, js }  (js = lazy-loaded later by the carousel script, no native loading attr) */
  function pic(src, alt, o) {
    o = o || {};
    var M = window.SKELORA_IMG, m = M && M[String(src || "").replace(/^\.?\//, "")] || null, url = u(src);
    var a = ' alt="' + esc(alt || "") + '"' + (o.cls ? ' class="' + o.cls + '"' : "") + (o.style ? ' style="' + o.style + '"' : "");
    var w = m ? m.w : o.w, h = m ? m.h : o.h;
    if (w && h) a += ' width="' + w + '" height="' + h + '"';
    a += ' decoding="async"' + (o.eager ? (o.priority ? ' fetchpriority="high"' : "") : o.js ? "" : ' loading="lazy"');
    var S = o.js ? "data-src" : "src", SS = o.js ? "data-srcset" : "srcset";
    if (!m) return "<img " + S + '="' + esc(url) + '"' + a + ">";
    var sz = esc(o.sizes || "100vw");
    function set(ext) { return m.v.map(function (x) { return "static/img/" + m.id + "-" + x + "." + ext + " " + x + "w"; }).join(", "); }
    return "<picture>" + (m.a ? "<source type=\"image/avif\" " + SS + '="' + set("avif") + '" sizes="' + sz + '">' : "") +
      "<source type=\"image/webp\" " + SS + '="' + set("webp") + '" sizes="' + sz + '"><img ' + S + '="' + esc(url) + '"' + a + "></picture>";
  }
  function phoneFmt(p) { return "+91 " + p.slice(0, 5) + " " + p.slice(5); }
  function enquireUrl(params) {
    var q = [];
    for (var k in params || {}) if (params[k]) q.push(k + "=" + encodeURIComponent(params[k]));
    return u("enquire.html") + (q.length ? "?" + q.join("&") : "");
  }
  function youtubeId(src) {
    var m = String(src || "").match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
    return m ? m[1] : /^[\w-]{11}$/.test(src || "") ? src : "";
  }
  function hash(v) { return Array.prototype.reduce.call(v, function (a, ch) { return (a * 31 + ch.charCodeAt(0)) >>> 0; }, 7); }
  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "UTC" }); } catch (e) { return iso; }
  }
  function readingMinutes(a) {
    var words = a.body.map(function (b) { return b.text ? b.text : b.type === "list" ? b.items.join(" ") : ""; }).join(" ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }

  /* ---------- icon set (24px grid, 1.6 stroke, hand-drawn paths) ---------- */
  var ICONS = {
    "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "arrow-up-right": '<path d="M7 17L17 7M8 7h9v9"/>',
    "chevron-down": '<path d="M6 9l6 6 6-6"/>',
    "chevron-left": '<path d="M15 6l-6 6 6 6"/>',
    "chevron-right": '<path d="M9 6l6 6-6 6"/>',
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "x": '<path d="M6 6l12 12M18 6L6 18"/>',
    "check": '<path d="M20 6L9 17l-5-5"/>',
    "phone": '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    "mail": '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>',
    "map-pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    "message-circle": '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    "play": '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    "pause": '<path d="M8 5v14M16 5v14"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    "moon": '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    "laptop": '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
    "users": '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    "monitor-smartphone": '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"/><path d="M10 19v-4M7 19h5"/><rect x="16" y="12" width="6" height="10" rx="1.5"/>',
    "badge-check": '<path d="M12 2l2.4 1.8 3-.2 1 2.8 2.6 1.6-.9 2.9.9 2.9-2.6 1.6-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8L3 16l.9-2.9L3 10.2l2.6-1.6 1-2.8 3 .2z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    "cpu": '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M19 9h4M19 15h4M1 9h4M1 15h4"/>',
    "app-window": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.01M9 6.5h.01"/>',
    "folder-kanban": '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/><path d="M8 10v5M12 10v3M16 10v6"/>',
    "user-check": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M16 11l2 2 4-4"/>',
    "calendar-clock": '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
    "compass": '<circle cx="12" cy="12" r="10"/><path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    "briefcase": '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    "truck": '<path d="M1 4h15v12H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    "landmark": '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2L2 8h20z"/>',
    "network": '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8"/>',
    "calculator": '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M16 14h.01M12 14h.01M8 14h.01M16 18h.01M12 18h.01M8 18h.01"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    "award": '<circle cx="12" cy="8" r="6"/><path d="M8.21 13.89L7 23l5-3 5 3-1.21-9.12"/>',
    "book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "layers": '<path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
    "graduation-cap": '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5M22 10v6"/>',
    "megaphone": '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>'
  };
  var BRAND = {
    google: "M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z",
    youtube: "M23.498 6.186a3.02 3.02 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.02 3.02 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.02 3.02 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.02 3.02 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814M9.545 15.568V8.432L15.818 12z",
    instagram: "M7.03.084c-1.277.06-2.149.264-2.91.563a5.9 5.9 0 0 0-2.124 1.388a5.9 5.9 0 0 0-1.38 2.127C.321 4.926.12 5.8.064 7.076s-.069 1.688-.063 4.947s.021 3.667.083 4.947c.061 1.277.264 2.149.563 2.911c.308.789.72 1.457 1.388 2.123a5.9 5.9 0 0 0 2.129 1.38c.763.295 1.636.496 2.913.552c1.278.056 1.689.069 4.947.063s3.668-.021 4.947-.082c1.28-.06 2.147-.265 2.91-.563a5.9 5.9 0 0 0 2.123-1.388a5.9 5.9 0 0 0 1.38-2.129c.295-.763.496-1.636.551-2.912c.056-1.28.07-1.69.063-4.948c-.006-3.258-.02-3.667-.081-4.947c-.06-1.28-.264-2.148-.564-2.911a5.9 5.9 0 0 0-1.387-2.123a5.9 5.9 0 0 0-2.128-1.38c-.764-.294-1.636-.496-2.914-.55C15.647.009 15.236-.006 11.977 0S8.31.021 7.03.084m.14 21.693c-1.17-.05-1.805-.245-2.228-.408a3.7 3.7 0 0 1-1.382-.895a3.7 3.7 0 0 1-.9-1.378c-.165-.423-.363-1.058-.417-2.228c-.06-1.264-.072-1.644-.08-4.848c-.006-3.204.006-3.583.061-4.848c.05-1.169.246-1.805.408-2.228c.216-.561.477-.96.895-1.382a3.7 3.7 0 0 1 1.379-.9c.423-.165 1.057-.361 2.227-.417c1.265-.06 1.644-.072 4.848-.08c3.203-.006 3.583.006 4.85.062c1.168.05 1.804.244 2.227.408c.56.216.96.475 1.382.895s.681.817.9 1.378c.165.422.362 1.056.417 2.227c.06 1.265.074 1.645.08 4.848c.005 3.203-.006 3.583-.061 4.848c-.051 1.17-.245 1.805-.408 2.23c-.216.56-.477.96-.896 1.38a3.7 3.7 0 0 1-1.378.9c-.422.165-1.058.362-2.226.418c-1.266.06-1.645.072-4.85.079s-3.582-.006-4.848-.06m9.783-16.192a1.44 1.44 0 1 0 1.437-1.442a1.44 1.44 0 0 0-1.437 1.442M5.839 12.012a6.161 6.161 0 1 0 12.323-.024a6.162 6.162 0 0 0-12.323.024M8 12.008A4 4 0 1 1 12.008 16A4 4 0 0 1 8 12.008",
    facebook: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978c.401 0 .955.042 1.468.103a9 9 0 0 1 1.141.195v3.325a9 9 0 0 0-.653-.036a27 27 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.7 1.7 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103l-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647",
    linkedin: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037c-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85c3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.06 2.06 0 0 1-2.063-2.065a2.064 2.064 0 1 1 2.063 2.065m1.782 13.019H3.555V9h3.564zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z",
    whatsapp: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967c-.273-.099-.471-.148-.67.15c-.197.297-.767.966-.94 1.164c-.173.199-.347.223-.644.075c-.297-.15-1.255-.463-2.39-1.475c-.883-.788-1.48-1.761-1.653-2.059c-.173-.297-.018-.458.13-.606c.134-.133.298-.347.446-.52s.198-.298.298-.497c.099-.198.05-.371-.025-.52s-.669-1.612-.916-2.207c-.242-.579-.487-.5-.669-.51a13 13 0 0 0-.57-.01c-.198 0-.52.074-.792.372c-.272.297-1.04 1.016-1.04 2.479c0 1.462 1.065 2.875 1.213 3.074s2.096 3.2 5.077 4.487c.709.306 1.262.489 1.694.625c.712.227 1.36.195 1.871.118c.571-.085 1.758-.719 2.006-1.413s.248-1.289.173-1.413c-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214l-3.741.982l.998-3.648l-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884c2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.82 11.82 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.9 11.9 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 0 0-3.48-8.413"
  };
  function icon(name, size, cls) {
    var s = size || 20;
    if (BRAND[name]) return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + BRAND[name] + '"/></svg>';
    return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || "") + "</svg>";
  }

  /* ---------- atoms ---------- */
  function btn(href, label, variant, arrow) {
    return '<a class="btn btn-' + (variant || "navy") + '" href="' + esc(href) + '">' + esc(label) + (arrow === false ? "" : icon("arrow-right", 18)) + "</a>";
  }
  function youtubeButton() {
    var y = D.social.filter(function (s) { return s.key === "youtube" && s.href; })[0];
    if (!y) return "";
    return '<a class="btn btn-line yt-btn" href="' + esc(y.href) + '" target="_blank" rel="noopener noreferrer">' + icon("youtube", 20) + "Watch on YouTube</a>";
  }
  function textLink(href, label, external) {
    return '<a class="text-link" href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + esc(label) + icon(external ? "arrow-up-right" : "arrow-right", 16) + "</a>";
  }
  function brand(footer) {
    return '<a class="brand' + (footer ? " brand-footer" : "") + '" href="' + u("index.html") + '">' +
      pic("assets/images/skelora-logo-gold-sm.png", "SKELORA Institute, A powerful Aura of Skills", { cls: "logo", w: 320, h: 73, eager: !footer, sizes: "200px" }) +
      '<span class="sr-only">Home</span></a>';
  }
  function pending(title, text, action) {
    return '<div class="pending" data-reveal><h2 class="h3">' + esc(title) + "</h2><p>" + esc(text) + "</p>" + (action || "") + "</div>";
  }
  function pageHead(crumbs, title, lede, textKey) {
    var all = [{ label: "Home", to: "index.html" }].concat(crumbs);
    var items = all.map(function (c, i) {
      var last = i === all.length - 1;
      return "<li" + (last ? ' aria-current="page"' : "") + ">" + (c.to && !last ? '<a href="' + esc(u(c.to)) + '">' + esc(c.label) + "</a>" : esc(c.label)) + "</li>";
    }).join("");
    var k = textKey ? ' data-text="' + textKey[0] + '"' : "";
    var k2 = textKey && textKey[1] ? ' data-text="' + textKey[1] + '"' : "";
    return '<section class="page-head"><div class="wrap"><nav aria-label="Breadcrumb"><ol class="crumbs">' + items + "</ol></nav><h1" + k + ">" + esc(title) + "</h1>" + (lede ? '<p class="lede"' + k2 + ">" + esc(lede) + "</p>" : "") + "</div></section>";
  }
  function ctaBand(title, text) {
    title = title || "Start your next chapter with SKELORA.";
    text = text || "Tell us about your background and goals. The admissions team will help you choose the right programme and training mode.";
    return '<section class="cta-band"><div class="wrap"><div class="cta-panel" data-reveal><h2>' + esc(title) + '</h2><div class="cta-side"><p class="lede">' + esc(text) + '</p><div class="actions">' +
      btn(u("enquire.html"), "Apply for admission", "navy") + btn(u("contact.html"), "Contact the team", "line") + "</div></div></div></div></section>";
  }

  /* ---------- brochure ---------- */
  function brochureButton(variant, label) {
    var b = D.brochure;
    if (b.url) return '<a class="btn btn-' + (variant || "line") + '" href="' + esc(u(b.url)) + '" download="' + esc(b.fileName) + '">' + esc(label || "Download brochure") + icon("arrow-right", 18) + "</a>";
    return btn(enquireUrl({ programme: "a brochure. Please send me the SKELORA brochure" }), label || "Request brochure", variant || "line");
  }
  function brochureLink() {
    var b = D.brochure;
    return b.url ? '<a href="' + esc(u(b.url)) + '" download="' + esc(b.fileName) + '">Download brochure</a>' : '<a href="' + esc(enquireUrl({ programme: "a brochure. Please send me the SKELORA brochure" })) + '">Request brochure</a>';
  }

  /* ---------- course cards (premium) ---------- */
  function courseCover(p, large) {
    var c = D.coverFor(p), h = hash(p.slug);
    var inner;
    if (c.image) {
      inner = pic(c.image, "", { w: 800, h: 600, sizes: "(min-width: 900px) 33vw, 100vw", style: "object-position:" + (h % 100) + "% " + ((h >>> 4) % 100) + "%;transform:scale(" + (1.15 + (h % 5) / 20) + ")" });
    } else if (c.logo) {
      inner = '<img class="cover-logo" src="' + u(c.logo) + '" alt="" loading="lazy" decoding="async" width="96" height="96">';
    } else if (p.slug === "tally-prime") {
      inner = '<span class="cover-wordmark">Tally Prime</span>';
    } else {
      inner = icon(p.area === "logistics" ? "truck" : p.slug.indexOf("gst") !== -1 ? "landmark" : "calculator", 56, "cover-icon");
    }
    return '<div class="course-cover' + (large ? " course-cover-lg" : "") + '">' + inner + '<span class="cover-chip">' + (p.kind === "diploma" ? "Diploma" : "Crash course") + "</span></div>";
  }
  function courseCard(p, level) {
    var H = level === 2 ? "h2" : "h3", d = D.divisionFor(p);
    return '<a class="course-card" href="' + u("courses/" + p.slug + ".html") + '" data-area="' + esc(p.area) + '" data-reveal>' + courseCover(p) +
      '<div class="course-body">' + '<div class="course-top">' + (d ? '<p class="course-area">' + esc(d.name) + "</p>" : '<p class="course-area">Professional skills</p>') + (p.short ? '<span class="course-code">' + esc(p.short) + "</span>" : "") + "</div>" +
      "<" + H + ">" + esc(p.name) + "</" + H + ">" +
      '<dl class="course-facts"><div>' + icon("clock", 18) + "<dt>Duration</dt><dd>" + esc(p.duration || "On enquiry") + "</dd></div><div>" + icon("graduation-cap", 18) + "<dt>Eligibility</dt><dd>" + esc(p.eligibility || "On enquiry") + "</dd></div></dl>" +
      '<span class="course-cta">View course details<span class="cta-dot">' + icon("arrow-right", 16) + "</span></span></div></a>";
  }
  function courseGrid(items, level) {
    return '<div class="course-grid">' + items.map(function (p) { return courseCard(p, level || 3); }).join("") + "</div>";
  }
  function programmeIndex(items) {
    return '<div class="index-table"><div class="index-cols" aria-hidden="true"><span>Programme</span><span>Duration</span><span>Eligibility</span><span></span></div>' +
      items.map(function (p) {
        return '<a class="index-row" href="' + u("courses/" + p.slug + ".html") + '"><span class="row-name">' + esc(p.name) + (p.short ? "<small>" + esc(p.short) + "</small>" : "") + '</span><span class="row-meta"><span>Duration</span>' + esc(p.duration || "On enquiry") +
          '</span><span class="row-meta"><span>Eligibility</span>' + esc(p.eligibility || "On enquiry") + "</span>" + icon("arrow-right", 20, "row-arrow") + "</a>";
      }).join("") + "</div>";
  }
  function groupedIndex() {
    return D.divisions.map(function (d) {
      return '<div class="index-group"><h2 class="h3"><a href="' + u(d.to) + '">' + esc(d.name) + "</a>" + textLink(u(d.to), "Division overview") + "</h2>" + programmeIndex(D.programmesIn(d.id)) + "</div>";
    }).join("");
  }
  function certGrid() {
    return '<div class="cert-grid">' + D.certificationNames.map(function (n) {
      return '<div class="cert-card" data-reveal><span class="cert-seal" aria-hidden="true">' + icon("badge-check", 24) + '</span><strong>' + esc(n) + '</strong><small>Certification pathway</small><i class="cert-line" aria-hidden="true"></i></div>';
    }).join("") + "</div>";
  }
  /* illustrative certificate specimen (clearly labelled; real designs vary by programme and awarding body) */
  function certSpecimen() {
    return '<figure class="cert-specimen" data-reveal aria-label="Illustrative certificate specimen"><div class="cert-paper"><div class="cert-frame">' +
      '<span class="cs-corner tl"></span><span class="cs-corner tr"></span><span class="cs-corner bl"></span><span class="cs-corner br"></span>' +
      '<p class="cs-org">SKELORA INSTITUTE</p><p class="cs-sub">Thiruvalla, Kerala</p>' +
      '<h3 class="cs-title">Certificate of Completion</h3><p class="cs-small">This is to certify that</p>' +
      '<p class="cs-name">Student Name</p><p class="cs-small">has successfully completed the professional programme in</p>' +
      '<p class="cs-course">Programme Name</p>' +
      '<div class="cs-foot"><div><i></i><span>Director</span></div><span class="cs-seal" aria-hidden="true">' + icon("badge-check", 30) + '</span><div><i></i><span>Date</span></div></div>' +
      '</div><span class="cs-mark" aria-hidden="true">SPECIMEN</span></div>' +
      '<figcaption>Illustrative specimen for layout only. Actual certificates differ by programme and awarding organisation.</figcaption></figure>';
  }


  /* ---------- contact blocks ---------- */
  function contactCards(social) {
    var c = D.contact;
    return '<div class="contact-cards">' +
      '<div data-reveal>' + icon("phone", 24) + "<h2>Call or WhatsApp</h2>" + '<a class="contact-value" href="tel:+91' + esc(c.phone) + '">' + esc(c.phone) + "</a>" + textLink(c.whatsapp, "Message on WhatsApp", true) + "</div>" +
      '<div data-reveal>' + icon("mail", 24) + "<h2>Email</h2>" + '<a class="contact-value" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a></div>" +
      '<div data-reveal>' + icon("map-pin", 24) + "<h2>Visit</h2>" + '<p class="contact-value">' + c.address.map(esc).join("<br>") + "</p>" + textLink(c.map, "Get directions", true) + "</div>" +
      (social === false ? "" : '<div data-reveal>' + icon("instagram", 24) + "<h2>Follow</h2>" + '<a class="contact-value" href="' + esc(c.instagram) + '" target="_blank" rel="noopener noreferrer">@skelorathiruvalla</a><p class="muted small">Facebook: Skelora Thiruvalla</p></div>') + "</div>";
  }
  function faq() {
    return '<div class="faq">' + D.faqs.map(function (f) { return "<details><summary>" + esc(f.q) + icon("chevron-down", 20, "faq-ic") + "</summary><p>" + esc(f.a) + "</p></details>"; }).join("") + "</div>";
  }
  function proofStrip() {
    var items = D.stats.length ? D.stats : [
      { value: "3 years", label: "Interview support" }, { value: "3 modes", label: "Online, offline and hybrid classes" },
      { value: "Live", label: "Trainer-led, mentored learning" }, { value: "Hands-on", label: "Simulator and software practice" }
    ];
    return '<section class="proof" aria-label="SKELORA at a glance"><dl class="wrap proof-grid">' + items.map(function (i) { return "<div><dd>" + esc(i.value) + "</dd><dt>" + esc(i.label) + "</dt></div>"; }).join("") + "</dl></section>";
  }
  function partnerStrip() { return ""; }

  /* Hiring partners: tabs per industry, real brand marks where available, uploaded logos, else a text wordmark. */
  function hireLogo(co) {
    var L = (SK.logos || {})[co.name], nm = esc(co.name);
    if (co.logo) return '<li class="hire-logo"><img src="' + esc(u(co.logo)) + '" alt="' + nm + '" loading="lazy" decoding="async"></li>';
    if (L) return '<li class="hire-logo" style="' + (L.bg ? "background:" + L.bg : "") + '"><svg viewBox="' + L.vb + '" role="img" aria-label="' + nm + '" style="fill:' + L.c + '"><path d="' + L.p + '"/></svg></li>';
    return '<li class="hire-logo hire-text"><span>' + nm + "</span></li>";
  }
  function hiringSection() {
    /* all industries mixed together (round-robin), shown as two rows flowing in opposite directions */
    var groups = D.hiringPartners.filter(function (g) { return g.companies && g.companies.length; });
    if (!groups.length) return "";
    var mixed = [], max = Math.max.apply(null, groups.map(function (g) { return g.companies.length; }));
    for (var i = 0; i < max; i++) groups.forEach(function (g) { if (g.companies[i]) mixed.push(g.companies[i]); });
    var half = Math.ceil(mixed.length / 2), rows = [mixed.slice(0, half), mixed.slice(half)];
    function track(list, rev) {
      var tiles = list.map(hireLogo).join("");
      return '<div class="hire-row' + (rev ? " rev" : "") + '" aria-hidden="true"><ul class="hire-track">' + tiles + tiles + "</ul></div>";
    }
    return '<section class="section band-deep hire-section glass-zone" aria-label="Hiring partners"><div class="wrap"><article class="hire" data-reveal><p class="label">Our partners</p><h2 class="h2">Our Students Get Hired By</h2>' +
      '<div class="hire-flow">' + track(rows[0], false) + (rows[1].length ? track(rows[1], true) : "") + "</div>" +
      '<ul class="sr-only">' + mixed.map(function (co) { return "<li>" + esc(co.name) + "</li>"; }).join("") + "</ul>" +
      '<p class="note">Career support, not a job guarantee.</p></article></div></section>';
  }

  /* ---------- gallery ---------- */
  function galleryThumb(item) {
    if (item.type === "image") return pic(item.src, item.alt || item.caption, { sizes: "(min-width: 560px) 200px, 34vw", w: 800, h: 600 });
    if (item.type === "youtube" && item.poster) return pic(item.poster, "", { sizes: "(min-width: 560px) 200px, 34vw", w: 800, h: 600 });
    if (item.type === "youtube") return '<img src="https://img.youtube.com/vi/' + esc(youtubeId(item.src)) + '/hqdefault.jpg" alt="" loading="lazy">';
    return item.poster ? pic(item.poster, "", { sizes: "(min-width: 560px) 200px, 34vw", w: 800, h: 600 }) : '<video src="' + u(item.src) + '#t=0.5" preload="metadata" muted playsinline aria-hidden="true"></video>';
  }
  function galleryGrid(items) {
    return '<ul class="gallery-grid" data-gallery>' + items.map(function (item, i) {
      return '<li data-reveal><button type="button" class="gallery-tile" data-gallery-index="' + i + '" aria-label="' + (item.type === "image" ? "View photo" : "Play video") + ": " + esc(item.caption) + '">' +
        galleryThumb(item) + (item.type !== "image" ? '<span class="play-badge" aria-hidden="true">' + icon("play", 22) + "</span>" : "") + '<span class="gallery-caption">' + esc(item.caption) + "</span></button></li>";
    }).join("") + "</ul>";
  }
  function gallerySection(items, limit) {
    if (!items.length) return pending("Photos and videos are coming soon.", "Moments from SKELORA classes, simulator practice and events will be shared here.", '<p>' + textLink(u("contact.html"), "Visit us in Thiruvalla") + "</p>");
    return galleryGrid(limit ? items.slice(0, limit) : items);
  }

  /* ---------- showcase rails ---------- */
  function rail(inner, reverse, label) {
    return '<div class="rail" role="group" aria-label="' + esc(label) + '"><ul class="rail-track' + (reverse ? " reverse" : "") + '">' + inner + "</ul></div>";
  }
  function swTiles(list, suffix, hidden) {
    return list.map(function (s) {
      return '<li class="sw-tile"' + (hidden ? ' aria-hidden="true"' : "") + ">" + (s.logo ? '<img src="' + u(s.logo) + '" alt="" width="36" height="36" loading="lazy" decoding="async">' : "") + '<span class="' + (s.logo ? "" : "sw-wordmark") + '">' + esc(s.name) + "</span></li>";
    }).join("");
  }
  function softwareShowcase() {
    var l = D.softwareShowcase, r = l.slice().reverse();
    return '<section class="section showcase band-deep glass-zone" aria-labelledby="software-title"><div class="wrap showcase-head" data-reveal><p class="label">Industry software</p><h2 id="software-title" class="h2">The software you will actually use at work.</h2>' +
      '<p class="lede">Hands-on training on the tools employers expect, from accounting and ERP to analytics and office suites.</p></div>' +
      rail(swTiles(l, "a", false) + swTiles(l, "b", true) + swTiles(l, "c", true), false, "Software taught at SKELORA") +
      rail(swTiles(r, "r1", true) + swTiles(r, "r2", true) + swTiles(r, "r3", true), true, "Software taught at SKELORA (second row)") + "</section>";
  }
  function simTiles(rev, first) {
    var l = rev ? D.simulatorShowcase.slice().reverse() : D.simulatorShowcase;
    return l.map(function (s, i) {
      return '<li class="sim-tile" style="animation-delay:' + ((i % 5) * -0.9) + 's"' + (first ? "" : ' aria-hidden="true"') + '><span class="sim-icon">' + icon(s.icon, 22) + "</span><span>" + esc(s.name) + "</span></li>";
    }).join("");
  }
  function simulatorShowcase() {
    return '<section class="section showcase band-deep" aria-labelledby="sim-showcase-title"><div class="wrap showcase-head" data-reveal><p class="label">Simulator-based training</p><h2 id="sim-showcase-title" class="h2">Practise real workplace tasks before your first job.</h2>' +
      '<p class="lede">Our simulators put learners inside realistic business workflows, so skills are built through practice, not just theory.</p></div>' +
      rail(simTiles(false, true) + simTiles(false) + simTiles(false), false, "Simulator categories") +
      rail(simTiles(true) + simTiles(true) + simTiles(true), true, "Simulator categories (second row)") + "</section>";
  }

  /* ---------- enquiry form ---------- */
  function enquiryForm(opts) {
    opts = opts || {};
    var id = function (n) { return (opts.idPrefix || "enq") + "-" + n; };
    var selected = D.enquiryCourses.indexOf(opts.course) > -1 ? opts.course : "";
    var prefill = opts.programme ? "I would like to know more about: " + opts.programme + "." : "";
    function field(name, label, control, required) {
      return '<div class="form-field"><label for="' + id(name) + '">' + label + (required === false ? "" : '<span aria-hidden="true"> *</span>') + "</label>" + control + '<p class="field-error" id="' + id(name + "-error") + '" role="alert" hidden></p></div>';
    }
    var a = function (n) { return 'id="' + id(n) + '" name="' + n + '"'; };
    return '<form class="enquiry-form" data-enquiry-form novalidate aria-label="Admissions enquiry"><div class="form-grid">' +
      field("name", "Full name", '<input ' + a("name") + ' autocomplete="name" placeholder="Your full name" maxlength="100" required>') +
      field("phone", "Phone number", '<input ' + a("phone") + ' type="tel" autocomplete="tel" placeholder="Your phone number" maxlength="20" required>') +
      field("course", "Programme of interest", "<select " + a("course") + ' required><option value="">Select a programme</option>' + D.enquiryCourses.map(function (n) { return "<option" + (n === selected ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select>") +
      field("mode", "Preferred training mode", "<select " + a("mode") + ' required><option value="">Select a training mode</option><option>Online</option><option>Offline</option><option>Hybrid</option></select>') +
      "</div>" +
      field("message", "Message", "<textarea " + a("message") + ' rows="5" placeholder="What would you like to know?" maxlength="2000">' + esc(prefill) + "</textarea>", false) +
      '<div class="hp" aria-hidden="true"><label for="' + id("website") + '">Website</label><input name="website" id="' + id("website") + '" tabindex="-1" autocomplete="off"></div>' +
      ((window.SKELORA_CONFIG || {}).turnstileSiteKey ? '<div class="cf-turnstile-slot" data-ts-key="' + esc((window.SKELORA_CONFIG || {}).turnstileSiteKey) + '"></div>' : "") +
      '<p class="form-failure" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-navy"><span class="btn-label">Submit enquiry</span>' + icon("arrow-right", 18) + "</button>" +
      '<p class="note">Your details are kept private and used only to respond to your enquiry.</p></form>';
  }
  function enquiryAside() {
    var c = D.contact;
    return '<div class="enquiry-aside" data-reveal><h2 class="h2">Talk to admissions.</h2><p class="lede">Share a few details and the SKELORA team will get in touch about programmes, eligibility and training modes.</p>' +
      '<div class="contact-lines"><a href="tel:+91' + esc(c.phone) + '">' + icon("phone", 20) + esc(c.phone) + '</a><a href="mailto:' + esc(c.email) + '">' + icon("mail", 20) + '<span style="overflow-wrap:anywhere">' + esc(c.email) + "</span></a></div>" +
      '<p class="note">' + esc(c.address.join(", ")) + "</p></div>";
  }
  function contactSection(id) {
    id = id || "contact-section";
    var c = D.contact;
    return '<section class="section contact-section" id="' + id + '" aria-labelledby="contact-title"><div class="wrap"><div class="contact-intro" data-reveal><h2 id="contact-title" class="display contact-title">Ready to build your career?</h2><p class="lede">Talk to the SKELORA team.</p></div>' +
      '<div class="contact-grid"><div class="contact-left" data-reveal><ul class="contact-list">' +
      '<li><span class="ci">' + icon("phone", 22) + '</span><div><p>Call or WhatsApp</p><a href="tel:+91' + esc(c.phone) + '">' + esc(c.phone) + "</a></div></li>" +
      '<li><span class="ci">' + icon("mail", 22) + '</span><div><p>Email</p><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a></div></li>" +
      '<li><span class="ci">' + icon("map-pin", 22) + '</span><div><p>Visit the institute</p><a href="' + esc(c.map) + '" target="_blank" rel="noopener noreferrer">' + esc(c.address.join(", ")) + icon("arrow-up-right", 16) + "</a></div></li></ul>" +
      '<figure class="contact-photo">' + pic("assets/gallery/industrial-visit-vizhinjam-group.jpg", "SKELORA learners and trainers on a logistics industrial visit", { sizes: "(min-width: 900px) 560px, 100vw" }) + '<figcaption>Logistics industrial visit, Vizhinjam International Sea Port</figcaption></figure></div>' +
      '<div class="contact-card" data-reveal><div class="contact-card-head"><h3>Get in touch</h3><p>Tell us what you are looking for.</p></div>' + enquiryForm({ idPrefix: id }) + "</div></div></div></section>";
  }

  /* ---------- follow + map (shown above the footer on every page) ---------- */
  function followUs() {
    var items = D.social.filter(function (s) { return s.href; });
    if (!items.length) return "";
    return '<section class="follow" aria-label="Follow SKELORA"><div class="wrap follow-inner"><p>Follow us</p><ul>' + items.map(function (s) {
      return '<li><a href="' + esc(s.href) + '" target="_blank" rel="noopener noreferrer" aria-label="SKELORA on ' + esc(s.label) + '" title="' + esc(s.label) + '">' + icon(s.key, 18) + "</a></li>";
    }).join("") + "</ul></div></section>";
  }
  function locationMap() {
    return '<section class="location" aria-label="Institute location"><div class="wrap"><div class="location-head"><h2 class="h3">Find us in Thiruvalla</h2>' + textLink(D.contact.map, "Open in Google Maps", true) + "</div>" +
      '<iframe class="map-embed" title="Google Map showing SKELORA Institute, Thiruvalla" src="https://www.google.com/maps?q=SKELORA+Institute+Thiruvalla&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></section>';
  }

  /* ---------- site shell ---------- */
  var NAV = [["About", "about.html"], ["Certifications", "certifications.html"], ["Facilities", "facilities.html"], ["Gallery", "gallery.html"], ["Blog", "blog.html"], ["Testimonials", "testimonials.html"], ["Contact", "contact.html"]];

  function announcementBar() {
    var a = D.announcements;
    if (!a.length) return "";
    return '<div class="announce" role="region" aria-label="Announcements">' + a.map(function (x) {
      return '<p class="wrap">' + icon("megaphone", 16) + "<span>" + esc(x.message) + "</span>" + (x.linkHref ? '<a href="' + esc(u(x.linkHref)) + '">' + esc(x.linkLabel || "Learn more") + "</a>" : "") + "</p>";
    }).join("") + "</div>";
  }
  function topbar() {
    var c = D.contact;
    return '<div class="topbar"><div class="wrap topbar-inner"><ul class="topbar-left">' +
      '<li><a href="tel:+91' + esc(c.phone) + '">' + icon("phone", 15) + esc(phoneFmt(c.phone)) + "</a></li>" +
      '<li><a href="mailto:' + esc(c.email) + '">' + icon("mail", 15) + esc(c.email) + "</a></li></ul></div></div>";
  }
  function themeToggle() {
    return '<button type="button" class="theme-toggle" data-theme-toggle aria-label="Switch to dark mode" title="Light / dark mode"><span class="tt-sun">' + icon("sun", 20) + '</span><span class="tt-moon">' + icon("moon", 20) + "</span></button>";
  }
  function megaMenu() {
    return '<div class="mega" id="programmes-menu" hidden><div class="wrap mega-inner">' + D.divisions.map(function (d) {
      return '<div><h3><a href="' + u(d.to) + '">' + esc(d.name) + "</a></h3><ul>" + D.programmesIn(d.id).map(function (p) {
        return '<li><a href="' + u("courses/" + p.slug + ".html") + '">' + esc(p.name) + "</a></li>";
      }).join("") + "</ul></div>";
    }).join("") + '<div class="mega-side"><h3>Short courses</h3><p class="muted small">Excel &amp; Power BI, SAP, Tally Prime, QuickBooks, Zoho Books, GST and more.</p>' +
      textLink(u("crash-courses.html"), "Crash courses") + textLink(u("courses/index.html"), "Full programme catalogue") + "</div></div></div>";
  }
  function header() {
    return announcementBar() + topbar() +
      '<header class="site-header"><div class="wrap header-inner">' + brand(false) +
      '<nav class="desktop-nav" aria-label="Main navigation"><a class="nav-link" href="' + u("index.html") + '" data-nav="home">Home</a><a class="nav-link" href="' + u("about.html") + '" data-nav="about">About</a>' +
      '<button type="button" class="nav-link nav-mega-btn" data-nav="programmes" aria-expanded="false" aria-controls="programmes-menu">Programmes' + icon("chevron-down", 16) + "</button>" +
      NAV.slice(1).map(function (n) { return '<a class="nav-link" href="' + u(n[1]) + '" data-nav="' + n[1].replace(".html", "") + '">' + n[0] + "</a>"; }).join("") + "</nav>" +
      '<div class="header-actions">' + '<a class="btn btn-navy header-cta" href="' + u("enquire.html") + '">Request a call</a>' +
      '<button type="button" class="mobile-toggle" data-mobile-open aria-label="Open navigation menu">' + icon("menu", 24) + "</button></div></div>" + megaMenu() + "</header>" + mobileMenu();
  }
  function mobileMenu() {
    return '<dialog class="mobile-menu" aria-label="SKELORA navigation"><div class="mm-head">' + brand(true) + '<button type="button" class="mm-close" data-mobile-close aria-label="Close navigation menu">' + icon("x", 24) + "</button></div>" +
      '<nav aria-label="Mobile navigation"><a href="' + u("index.html") + '">Home</a><a href="' + u("about.html") + '">About</a>' +
      '<details><summary>Programmes' + icon("chevron-down", 22) + '</summary><div class="mobile-sub">' + D.divisions.map(function (d) { return '<a href="' + u(d.to) + '">' + esc(d.name) + "</a>"; }).join("") +
      '<a href="' + u("crash-courses.html") + '">Professional crash courses</a><a href="' + u("courses/index.html") + '">Full catalogue</a></div></details>' +
      '<a href="' + u("admissions.html") + '">Admissions</a>' + NAV.slice(1).map(function (n) { return '<a href="' + u(n[1]) + '">' + n[0] + "</a>"; }).join("") + "</nav>" +
            '<a class="btn btn-navy" href="' + u("enquire.html") + '">Apply for admission</a><p class="small mm-addr">' + esc(D.contact.address.join(", ")) + "</p></dialog>";
  }
  function footer() {
    var c = D.contact, year = Math.max(2027, new Date().getUTCFullYear());
    var inst = [["About SKELORA", "about.html"], ["Admissions", "admissions.html"], ["Certifications", "certifications.html"], ["Facilities", "facilities.html"], ["Gallery", "gallery.html"], ["Blog", "blog.html"], ["Testimonials", "testimonials.html"], ["Contact", "contact.html"], ["Find your programme", "find-your-programme.html"], ["Privacy policy", "privacy.html"], ["Terms of use", "terms.html"]];
    return '<footer class="site-footer"><div class="wrap"><div class="footer-grid"><div>' + brand(true) + '<p class="footer-desc" data-text="footer_desc">' + esc(D.siteText.footer_desc) + "</p></div>" +
      "<div><h2>Institute</h2><ul>" + inst.map(function (n) { return '<li><a href="' + u(n[1]) + '">' + n[0] + "</a></li>"; }).join("") + "</ul></div>" +
      "<div><h2>Programmes</h2><ul>" + D.divisions.map(function (d) { return '<li><a href="' + u(d.to) + '">' + esc(d.name) + "</a></li>"; }).join("") + '<li><a href="' + u("crash-courses.html") + '">Professional crash courses</a></li><li><a href="' + u("courses/index.html") + '">Full catalogue</a></li></ul></div>' +
      "<div><h2>Admissions and contact</h2><ul><li><a href=\"" + u("enquire.html") + '">Request a call back</a></li><li>' + brochureLink() + "</li>" +
      '<li><a href="tel:+91' + esc(c.phone) + '">' + esc(c.phone) + '</a></li><li><a href="mailto:' + esc(c.email) + '" style="overflow-wrap:anywhere">' + esc(c.email) + "</a></li>" +
      '<li><a href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a></li><li><a href="' + esc(c.instagram) + '" target="_blank" rel="noopener noreferrer">Instagram</a></li></ul>' +
      '<p class="small footer-addr">' + c.address.map(esc).join("<br>") + "</p></div></div>" +
      '<div class="footer-bottom"><p>\u00a9 ' + year + " SKELORA. All rights reserved.</p></div></div>" +
      '<p class="credit">Designed &amp; Developed by DotEchosystem</p></footer>' +
      '<aside class="float-actions" aria-label="Call or WhatsApp SKELORA"><a class="fa-call" href="tel:+91' + esc(c.phone) + '">' + icon("phone", 20) + "<span>Call</span></a>" +
      '<a class="fa-wa" href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener noreferrer">' + icon("whatsapp", 20) + "<span>WhatsApp</span></a></aside>" +
      '<nav class="mobile-bar" aria-label="Quick actions"><a href="tel:+91' + esc(c.phone) + '">' + icon("phone", 18) + 'Call</a><a href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener noreferrer">' + icon("message-circle", 18) + 'WhatsApp</a><a class="mobile-bar-primary" href="' + u("enquire.html") + '">Enquire now</a></nav>';
  }

  SK.ui = {
    hiringSection: hiringSection, youtubeButton: youtubeButton, esc: esc, u: u, icon: icon, btn: btn, textLink: textLink, brand: brand, pending: pending, pageHead: pageHead, ctaBand: ctaBand,
    brochureButton: brochureButton, brochureLink: brochureLink, courseCover: courseCover, courseCard: courseCard, courseGrid: courseGrid,
    programmeIndex: programmeIndex, groupedIndex: groupedIndex, certGrid: certGrid, certSpecimen: certSpecimen, pic: pic, contactCards: contactCards, faq: faq, proofStrip: proofStrip,
    partnerStrip: partnerStrip, galleryGrid: galleryGrid, gallerySection: gallerySection, softwareShowcase: softwareShowcase, simulatorShowcase: simulatorShowcase,
    enquiryForm: enquiryForm, enquiryAside: enquiryAside, contactSection: contactSection, followUs: followUs, locationMap: locationMap,
    header: header, footer: footer, enquireUrl: enquireUrl, youtubeId: youtubeId, formatDate: formatDate, readingMinutes: readingMinutes, phoneFmt: phoneFmt
  };
})();
