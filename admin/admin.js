/* ==========================================================================
   SKELORA Admin (admin.js) - installable PWA to manage the website.
   Backend: Supabase (Auth + Postgres + Storage). Only the PUBLISHABLE key is used here;
   every write is protected by Row Level Security (is_admin()). See supabase/schema.sql.
   ========================================================================== */
(function () {
  "use strict";

  var C = window.SKELORA_CONFIG || {};
  var SKD = window.SK && window.SK.data;           /* website defaults (for "Import defaults") */
  var BUCKET = C.bucket || "site-media";
  var sb = null, me = null, route = "dashboard", managedCache = null;

  /* ---------------------------------------------------------------- utils */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function bytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(2) + " MB";
    return (n / 1073741824).toFixed(2) + " GB";
  }
  function when(iso) { try { return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }); } catch (e) { return iso || ""; } }
  function slugify(s) { return String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80); }
  function rand() { return Math.random().toString(36).slice(2, 8); }
  function ytId(src) { var m = String(src || "").match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(String(src || "").trim()) ? String(src).trim() : ""; }
  function errText(e) { return (e && (e.message || e.error_description || e.msg)) || String(e || "Something went wrong"); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    text: '<path d="M4 6h16M4 12h10M4 18h16"/>', phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
    video: '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="M16 10l6-3v10l-6-3"/>', book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
    cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>', briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5H3v8h4M14 21c3 0 7-1 7-8V5h-7v8h4"/>', mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>', chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M18 15l-6-6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M20 6L9 17l-5-5"/>', ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>', swap: '<path d="M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'
  };
  function ic(n, size) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : "") + ">" + (ICONS[n] || "") + "</svg>"; }

  function toast(msg, kind, ms) {
    var box = $("#toasts"); if (!box) return;
    var t = document.createElement("div"); t.className = "toast " + (kind || "ok"); t.innerHTML = "<span>" + esc(msg) + "</span>";
    box.appendChild(t); setTimeout(function () { t.style.opacity = "0"; t.style.transition = "opacity .3s"; setTimeout(function () { t.remove(); }, 320); }, ms || 4200);
  }

  /* ---------------------------------------------------------------- modals */
  function modal(opts) {
    return new Promise(function (resolve) {
      var bg = document.createElement("div"); bg.className = "modal-bg";
      bg.innerHTML = '<div class="modal ' + (opts.size || "") + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '"><div class="modal-h"><h2>' + esc(opts.title) + '</h2><button type="button" class="icon-btn" data-x aria-label="Close">' + ic("x") + '</button></div><div class="modal-b"></div><div class="modal-f"></div></div>';
      var body = $(".modal-b", bg), foot = $(".modal-f", bg);
      if (typeof opts.body === "string") body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
      var done = false, prevFocus = document.activeElement;
      function close(v) { if (done) return; done = true; bg.remove(); document.removeEventListener("keydown", onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); resolve(v); }
      function onKey(e) { if (e.key === "Escape") close(null); }
      document.addEventListener("keydown", onKey);
      (opts.actions || []).forEach(function (a) {
        var b = document.createElement("button"); b.type = "button"; b.className = "btn " + (a.cls || "line"); b.textContent = a.label;
        b.addEventListener("click", function () {
          if (a.run) { b.disabled = true; Promise.resolve(a.run(bg, close)).then(function (r) { if (r !== false && a.close !== false) close(a.value === undefined ? true : a.value); }, function (e) { toast(errText(e), "bad"); }).then(function () { b.disabled = false; }); }
          else close(a.value === undefined ? true : a.value);
        });
        foot.appendChild(b);
      });
      if (!(opts.actions || []).length) foot.remove();
      bg.addEventListener("mousedown", function (e) { if (e.target === bg) close(null); });
      $("[data-x]", bg).addEventListener("click", function () { close(null); });
      document.body.appendChild(bg);
      var first = $("input,select,textarea,button.btn", body) || $("[data-x]", bg); if (first && first.focus) setTimeout(function () { first.focus(); }, 30);
      if (opts.onOpen) opts.onOpen(bg, close);
    });
  }
  function confirmBox(message, okLabel, danger) {
    return modal({ title: "Please confirm", size: "sm", body: "<p>" + esc(message) + "</p>", actions: [{ label: "Cancel", value: false }, { label: okLabel || "Confirm", cls: danger ? "danger" : "gold", value: true }] }).then(function (v) { return v === true; });
  }

  /* ---------------------------------------------------------------- data layer */
  function chk(res) { if (res && res.error) throw res.error; return res; }

  var Store = {
    list: function (coll) { return sb.from("content_items").select("*").eq("collection", coll).order("sort_order", { ascending: true }).order("created_at", { ascending: true }).then(function (r) { chk(r); return r.data || []; }); },
    all: function () { return sb.from("content_items").select("collection,data").then(function (r) { chk(r); return r.data || []; }); },
    create: function (coll, data, published, order) {
      return sb.from("content_items").insert({ collection: coll, data: data, published: published !== false, sort_order: order || 0 }).select().single().then(function (r) { chk(r); return markManaged(coll).then(function () { return r.data; }); });
    },
    update: function (id, data, published) {
      var patch = { data: data }; if (published !== undefined) patch.published = published;
      return sb.from("content_items").update(patch).eq("id", id).then(chk);
    },
    setPublished: function (id, v) { return sb.from("content_items").update({ published: v }).eq("id", id).then(chk); },
    setOrder: function (id, n) { return sb.from("content_items").update({ sort_order: n }).eq("id", id).then(chk); },
    remove: function (id, coll) { return sb.from("content_items").delete().eq("id", id).then(chk).then(function () { return markManaged(coll); }); }
  };
  /* private keys live in admin_settings (admin-only); everything else in the public site_settings allowlist */
  var PRIVATE_KEYS = ["general"];
  function settingsTable(key) { return PRIVATE_KEYS.indexOf(key) >= 0 ? "admin_settings" : "site_settings"; }
  function getSetting(key) { return sb.from(settingsTable(key)).select("value").eq("key", key).maybeSingle().then(function (r) { chk(r); return r.data ? r.data.value : null; }); }
  function setSetting(key, value) { return sb.from(settingsTable(key)).upsert({ key: key, value: value }, { onConflict: "key" }).then(chk); }
  /* "managed" = collections the admin has taken over: the website then shows exactly what is in the database, even if empty */
  function markManaged(coll) {
    return (managedCache ? Promise.resolve(managedCache) : getSetting("managed").then(function (v) { return Array.isArray(v) ? v : []; })).then(function (list) {
      managedCache = list; if (list.indexOf(coll) > -1) return;
      list = list.concat([coll]); managedCache = list; return setSetting("managed", list);
    });
  }

  /* ---------------------------------------------------------------- media (upload, replace, delete) */
  var IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/avif"];
  var DOC_TYPES = ["application/pdf"];
  var VID_TYPES = ["video/mp4", "video/webm"];
  var LIMITS = { image: 10 * 1048576, document: 20 * 1048576, video: 50 * 1048576 };
  function kindOf(mime) { return IMG_TYPES.indexOf(mime) > -1 ? "image" : DOC_TYPES.indexOf(mime) > -1 ? "document" : VID_TYPES.indexOf(mime) > -1 ? "video" : ""; }
  function extOf(mime, name) {
    var m = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif", "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm" };
    return m[mime] || (String(name).split(".").pop() || "bin").toLowerCase();
  }
  function validateFile(file) {
    var kind = kindOf(file.type);
    if (!kind) return "Unsupported file type (" + (file.type || "unknown") + "). Use JPG, PNG, WebP, GIF, SVG, PDF, MP4 or WebM.";
    if (file.size > LIMITS[kind]) return "File is too large (" + bytes(file.size) + "). The limit for this type is " + bytes(LIMITS[kind]) + ".";
    if (file.size === 0) return "File is empty.";
    return "";
  }
  function imageSize(blob) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () { var r = { width: img.naturalWidth || null, height: img.naturalHeight || null }; URL.revokeObjectURL(url); resolve(r); };
      img.onerror = function () { URL.revokeObjectURL(url); resolve({ width: null, height: null }); };
      img.src = url;
    });
  }
  /* resize to max 1920px and re-encode as WebP (keeps transparency); keep the original when that is not smaller */
  function optimizeImage(file) {
    if (["image/svg+xml", "image/gif"].indexOf(file.type) > -1 || !window.createImageBitmap) return imageSize(file).then(function (d) { return { blob: file, mime: file.type, width: d.width, height: d.height }; });
    return createImageBitmap(file).then(function (bmp) {
      var max = 1920, sc = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.getContext("2d").drawImage(bmp, 0, 0, w, h);
      return new Promise(function (resolve) {
        cv.toBlob(function (b) {
          if (b && b.size < file.size) resolve({ blob: b, mime: b.type, width: w, height: h });
          else resolve({ blob: file, mime: file.type, width: bmp.width, height: bmp.height });
        }, "image/webp", 0.84);
      });
    }).catch(function () { return imageSize(file).then(function (d) { return { blob: file, mime: file.type, width: d.width, height: d.height }; }); });
  }
  function xhrUpload(path, blob, mime, onProgress) {
    return sb.auth.getSession().then(function (r) {
      var token = r && r.data && r.data.session && r.data.session.access_token;
      if (!token) throw new Error("Your session expired. Please sign in again.");
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open("POST", C.supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/" + BUCKET + "/" + path.split("/").map(encodeURIComponent).join("/"));
        xhr.setRequestHeader("Authorization", "Bearer " + token); xhr.setRequestHeader("apikey", C.supabaseKey);
        xhr.setRequestHeader("x-upsert", "true"); xhr.setRequestHeader("cache-control", "max-age=300"); xhr.setRequestHeader("Content-Type", mime);
        xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
        xhr.onerror = function () { reject(new Error("Network error while uploading. Check your connection and try again.")); };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else { var m = ""; try { m = JSON.parse(xhr.responseText).message; } catch (e) { /* ignore */ } reject(new Error("Upload failed (" + xhr.status + ")" + (m ? ": " + m : ""))); }
        };
        xhr.send(blob);
      });
    });
  }
  function publicUrl(path) { return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl; }

  /** Upload a new file. opts: { optimize, onProgress(0..1), onStage(text) } -> media row */
  function uploadFile(file, opts) {
    opts = opts || {};
    var bad = validateFile(file); if (bad) return Promise.reject(new Error(bad));
    var kind = kindOf(file.type);
    var pre = kind === "image" && opts.optimize !== false ? (opts.onStage && opts.onStage("Optimising image…"), optimizeImage(file)) : kind === "image" ? imageSize(file).then(function (d) { return { blob: file, mime: file.type, width: d.width, height: d.height }; }) : Promise.resolve({ blob: file, mime: file.type, width: null, height: null });
    return pre.then(function (p) {
      var d = new Date(), base = slugify(file.name.replace(/\.[^.]+$/, "")) || "file";
      var path = (kind === "document" ? "docs" : kind === "video" ? "videos" : "images") + "/" + d.getFullYear() + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + base + "-" + rand() + "." + extOf(p.mime, file.name);
      if (opts.onStage) opts.onStage("Uploading…");
      return xhrUpload(path, p.blob, p.mime, opts.onProgress).then(function () {
        var row = { path: path, url: publicUrl(path), name: file.name, mime: p.mime, kind: kind, size_bytes: p.blob.size, original_bytes: file.size, width: p.width, height: p.height };
        return sb.from("media").insert(row).select().single().then(function (r) {
          if (r.error) { sb.storage.from(BUCKET).remove([path]); throw r.error; }
          return r.data;
        });
      });
    });
  }
  function replaceFile(row, file, opts) {
    opts = opts || {};
    var bad = validateFile(file); if (bad) return Promise.reject(new Error(bad));
    if (kindOf(file.type) !== row.kind) return Promise.reject(new Error("Replace with the same kind of file (" + row.kind + ")."));
    var pre = row.kind === "image" && opts.optimize !== false ? optimizeImage(file) : row.kind === "image" ? imageSize(file).then(function (d) { return { blob: file, mime: file.type, width: d.width, height: d.height }; }) : Promise.resolve({ blob: file, mime: file.type, width: null, height: null });
    return pre.then(function (p) {
      return xhrUpload(row.path, p.blob, p.mime, opts.onProgress).then(function () {
        var patch = { mime: p.mime, size_bytes: p.blob.size, original_bytes: file.size, width: p.width, height: p.height, name: file.name, updated_at: new Date().toISOString() };
        return sb.from("media").update(patch).eq("id", row.id).select().single().then(function (r) { chk(r); return r.data; });
      });
    });
  }
  function usageOf(url) {
    return Store.all().then(function (rows) { return rows.filter(function (r) { return JSON.stringify(r.data || {}).indexOf(url) > -1; }); });
  }
  function deleteMedia(row) {
    return sb.storage.from(BUCKET).remove([row.path]).then(function (r) { if (r.error) throw r.error; return sb.from("media").delete().eq("id", row.id).then(chk); });
  }
  function listMedia(kind) {
    var q = sb.from("media").select("*").order("created_at", { ascending: false }); if (kind) q = q.eq("kind", kind);
    return q.then(function (r) { chk(r); return r.data || []; });
  }

  /* upload UI: progress rows. Returns promise of created rows */
  function runUploads(files, host, optimize) {
    var out = [];
    return Array.prototype.reduce.call(files, function (chain, file) {
      return chain.then(function () {
        var row = document.createElement("div"); row.className = "upl-row";
        row.innerHTML = '<div class="row between"><strong>' + esc(file.name) + '</strong><span class="m">' + bytes(file.size) + '</span></div><div class="bar"><i style="width:0%"></i></div><div class="m" data-st>Starting…</div>';
        host.appendChild(row);
        var bar = $("i", row), st = $("[data-st]", row);
        return uploadFile(file, { optimize: optimize, onStage: function (t) { st.textContent = t; }, onProgress: function (f) { bar.style.width = Math.round(f * 100) + "%"; st.textContent = "Uploading… " + Math.round(f * 100) + "%"; } })
          .then(function (m) {
            bar.style.width = "100%"; var saved = m.original_bytes && m.original_bytes > m.size_bytes ? " (saved " + bytes(m.original_bytes - m.size_bytes) + ")" : "";
            st.innerHTML = "<strong style='color:var(--ok)'>Done</strong> · " + bytes(m.size_bytes) + (m.width ? " · " + m.width + "×" + m.height + " px" : "") + saved; out.push(m);
          }, function (e) { st.innerHTML = "<strong style='color:var(--bad)'>" + esc(errText(e)) + "</strong>"; bar.style.background = "var(--bad)"; });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function dropzoneHtml(accept, multiple) {
    return '<div class="drop" data-drop><p><strong>Drag files here</strong> or</p><p style="margin-top:8px"><label class="btn gold" style="cursor:pointer">' + ic("upload") + ' Choose files<input type="file" data-file ' + (multiple ? "multiple " : "") + 'accept="' + esc(accept) + '" style="position:absolute;opacity:0;width:1px;height:1px"></label></p>' +
      '<p class="hint" style="margin-top:10px;font-size:.8rem">Images up to 10 MB (auto-optimised), PDFs up to 20 MB, videos up to 50 MB.</p></div>' +
      '<label class="check" style="margin-top:10px"><input type="checkbox" data-opt checked> Optimise images (max 1920 px, WebP)</label><div class="upl" data-upl></div>';
  }
  function wireDropzone(root, onDone) {
    var drop = $("[data-drop]", root), input = $("[data-file]", root), host = $("[data-upl]", root), opt = $("[data-opt]", root);
    function go(files) { if (!files || !files.length) return; runUploads(files, host, opt.checked).then(function (rows) { if (rows.length) onDone(rows); }); }
    input.addEventListener("change", function () { go(input.files); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { go(e.dataTransfer.files); });
  }

  /* media picker modal -> resolves to url (or null) */
  function pickMedia(kind) {
    var accept = kind === "document" ? "application/pdf" : kind === "video" ? "video/mp4,video/webm" : "image/*";
    var wrap = document.createElement("div"); wrap.style.display = "grid"; wrap.style.gap = "14px";
    wrap.innerHTML = '<div data-up>' + dropzoneHtml(accept, true) + '</div><div class="row"><input type="search" data-q placeholder="Search by name" style="max-width:320px"><span class="m hint" data-count></span></div><div class="media-grid" data-grid></div>';
    var rows = [], q = "";
    function draw() {
      var list = rows.filter(function (r) { return !q || r.name.toLowerCase().indexOf(q) > -1; });
      $("[data-count]", wrap).textContent = list.length + " file" + (list.length === 1 ? "" : "s");
      $("[data-grid]", wrap).innerHTML = list.length ? list.map(function (r) {
        return '<div class="mcard pick" data-url="' + esc(r.url) + '" tabindex="0" role="button" aria-label="Use ' + esc(r.name) + '"><div class="pv' + (r.kind === "image" ? "" : " doc") + '">' + (r.kind === "image" ? '<img src="' + esc(r.url) + '" alt="" loading="lazy">' : r.kind === "video" ? ic("video", 34) : "PDF") + '</div><div class="in"><div class="nm">' + esc(r.name) + '</div><div class="meta">' + bytes(r.size_bytes) + (r.width ? " · " + r.width + "×" + r.height : "") + "</div></div></div>";
      }).join("") : '<div class="empty" style="grid-column:1/-1">No files yet. Upload one above.</div>';
    }
    return new Promise(function (resolve) {
      modal({ title: kind === "document" ? "Choose a document" : kind === "video" ? "Choose a video file" : "Choose an image", size: "lg", body: wrap, actions: [{ label: "Cancel", value: null }],
        onOpen: function (bg, close) {
          listMedia(kind).then(function (r) { rows = r; draw(); }, function (e) { toast(errText(e), "bad"); });
          $("[data-q]", wrap).addEventListener("input", function (e) { q = e.target.value.toLowerCase(); draw(); });
          wireDropzone(wrap, function (made) { rows = made.concat(rows); draw(); if (made.length === 1) { setTimeout(function () { close(made[0].url); }, 500); } });
          function choose(e) { var c = e.target.closest("[data-url]"); if (c && (e.type === "click" || e.key === "Enter")) close(c.getAttribute("data-url")); }
          wrap.addEventListener("click", choose); wrap.addEventListener("keydown", choose);
        } }).then(resolve);
    });
  }

  /* ---------------------------------------------------------------- form fields */
  function mediaSrc(u) { u = String(u || ""); return !u ? "" : /^(https?:|blob:|data:image\/(png|jpe?g|webp|gif|avif);)/i.test(u) ? u : /^\s*([a-z][a-z0-9+.-]*:|\/\/|\\)/i.test(u) ? "" : "../" + u.replace(/^\.?\//, ""); }
  function mediaFieldHtml(f, v, small) {
    var kind = f.kind || "image";
    var prev = v && kind === "image" ? '<img src="' + esc(mediaSrc(v)) + '" alt="">' : v ? ic(kind === "video" ? "video" : "file", 26) : ic(kind === "image" ? "image" : "file", 26);
    return '<div class="media-field" data-f="' + esc(f.k) + '" data-kind="' + kind + '"><div class="thumb">' + prev + '</div><div class="btns"><button type="button" class="btn sm line" data-pick>' + ic("upload") + " Choose / upload</button>" + '<button type="button" class="btn sm line" data-clear>Remove</button></div>' +
      (small ? "" : '<input type="url" class="url" placeholder="…or paste a link" value="' + esc(v) + '">') + (small ? '<input type="hidden" class="url" value="' + esc(v) + '">' : "") + "</div>";
  }
  function companiesHtml(list) {
    list = Array.isArray(list) ? list : [];
    return '<div class="companies" data-f="companies" data-comp>' + list.map(companyRow).join("") + '</div><div><button type="button" class="btn sm line" data-add-co>' + ic("plus") + " Add company</button></div>";
  }
  function companyRow(c) {
    c = typeof c === "string" ? { name: c } : c || {};
    return '<div class="co-row"><input type="text" data-co-name placeholder="Company name" value="' + esc(c.name || "") + '" maxlength="80">' + '<button type="button" class="icon-btn danger" data-rm-co aria-label="Remove company">' + ic("trash") + "</button>" +
      mediaFieldHtml({ k: "_logo", kind: "image" }, c.logo || "", true).replace('class="media-field"', 'class="media-field" style="grid-column:1/-1"') + "</div>";
  }
  function fieldHtml(f, v) {
    var id = "f_" + f.k, lab = esc(f.label) + (f.required ? ' <span style="color:var(--bad)">*</span>' : "");
    var help = f.help ? '<span class="help">' + esc(f.help) + "</span>" : "";
    var err = '<span class="err-msg" data-err="' + esc(f.k) + '" hidden></span>';
    var inner, ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "", max = f.max ? ' maxlength="' + f.max + '"' : "";
    switch (f.type) {
      case "textarea": inner = '<textarea id="' + id + '" data-f="' + esc(f.k) + '" rows="' + (f.rows || 4) + '"' + ph + max + ">" + esc(v) + "</textarea>"; break;
      case "lines": inner = '<textarea id="' + id + '" data-f="' + esc(f.k) + '" rows="' + (f.rows || 4) + '"' + ph + ">" + esc(Array.isArray(v) ? v.join("\n") : v || "") + "</textarea>"; break;
      case "body": inner = '<textarea id="' + id + '" data-f="' + esc(f.k) + '" rows="14" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.88rem">' + esc(blocksToText(v)) + "</textarea>"; break;
      case "select": inner = '<select id="' + id + '" data-f="' + esc(f.k) + '">' + f.options.map(function (o) { var val = Array.isArray(o) ? o[0] : o, lb = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? " selected" : "") + ">" + esc(lb) + "</option>"; }).join("") + "</select>"; break;
      case "bool": return '<div class="field' + (f.full ? " full" : "") + '"><label class="check"><input type="checkbox" id="' + id + '" data-f="' + esc(f.k) + '"' + (v ? " checked" : "") + "> " + esc(f.label) + "</label>" + help + "</div>";
      case "media": inner = mediaFieldHtml(f, v); break;
      case "companies": inner = companiesHtml(v); break;
      case "number": inner = '<input type="number" id="' + id + '" data-f="' + esc(f.k) + '" value="' + esc(v) + '"' + ph + ">"; break;
      case "datetime": inner = '<input type="datetime-local" id="' + id + '" data-f="' + esc(f.k) + '" value="' + esc(v ? String(v).slice(0, 16) : "") + '">'; break;
      case "date": inner = '<input type="date" id="' + id + '" data-f="' + esc(f.k) + '" value="' + esc(v ? String(v).slice(0, 10) : "") + '">'; break;
      default: inner = '<input type="' + (f.type === "url" ? "url" : "text") + '" id="' + id + '" data-f="' + esc(f.k) + '" value="' + esc(v) + '"' + ph + max + (f.required ? " required" : "") + ">";
    }
    return '<div class="field' + (f.full ? " full" : "") + '"><label for="' + id + '">' + lab + "</label>" + inner + help + err + "</div>";
  }
  function readField(f, root) {
    var el = $('[data-f="' + f.k + '"]', root); if (!el) return undefined;
    switch (f.type) {
      case "bool": return el.checked;
      case "lines": return el.value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      case "number": return el.value === "" ? "" : Number(el.value);
      case "body": return textToBlocks(el.value);
      case "media": return $(".url", el).value.trim();
      case "datetime": return el.value ? new Date(el.value).toISOString() : "";
      case "companies": return $$(".co-row", el).map(function (r) { var o = { name: $("[data-co-name]", r).value.trim() }; var l = $(".url", r).value.trim(); if (l) o.logo = l; return o; }).filter(function (c) { return c.name; });
      default: return el.value.trim();
    }
  }
  function wireFields(root) {
    root.addEventListener("click", function (e) {
      var pick = e.target.closest("[data-pick]"), clr = e.target.closest("[data-clear]"), add = e.target.closest("[data-add-co]"), rm = e.target.closest("[data-rm-co]");
      if (pick) {
        var mf = pick.closest(".media-field"); pickMedia(mf.getAttribute("data-kind")).then(function (url) { if (url) setMedia(mf, url); });
      } else if (clr) { setMedia(clr.closest(".media-field"), ""); }
      else if (add) { var box = $("[data-comp]", root); box.insertAdjacentHTML("beforeend", companyRow({})); var inp = $$("[data-co-name]", box).pop(); if (inp) inp.focus(); }
      else if (rm) { rm.closest(".co-row").remove(); }
    });
    root.addEventListener("input", function (e) { var u = e.target.closest(".media-field .url"); if (u) setMedia(u.closest(".media-field"), u.value, true); });
  }
  function setMedia(mf, url, keepInput) {
    var kind = mf.getAttribute("data-kind"), t = $(".thumb", mf);
    if (!keepInput) $(".url", mf).value = url;
    t.innerHTML = url && kind === "image" ? '<img src="' + esc(mediaSrc(url)) + '" alt="">' : url ? ic(kind === "video" ? "video" : "file", 26) : ic(kind === "image" ? "image" : "file", 26);
  }

  /* article body <-> blocks: blank line = new paragraph, "## " heading, "- " list, "> " quote, "![alt](url)" image, "youtube: link" */
  function textToBlocks(text) {
    return String(text || "").replace(/\r/g, "").split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (chunk) {
      var m;
      if (/^## /.test(chunk)) return { type: "h2", text: chunk.replace(/^##\s+/, "") };
      if ((m = chunk.match(/^!\[(.*?)\]\((.+?)\)$/))) return { type: "image", alt: m[1], src: m[2] };
      if ((m = chunk.match(/^youtube:\s*(\S+)$/i))) return { type: "youtube", src: m[1], caption: "" };
      if (/^(- .*(\n|$))+$/.test(chunk)) return { type: "list", items: chunk.split("\n").map(function (l) { return l.replace(/^- /, "").trim(); }).filter(Boolean) };
      if (/^> /.test(chunk)) return { type: "quote", text: chunk.split("\n").map(function (l) { return l.replace(/^>\s?/, ""); }).join(" ") };
      return { type: "p", text: chunk.replace(/\n/g, " ") };
    });
  }
  function blocksToText(blocks) {
    if (!Array.isArray(blocks)) return "";
    return blocks.map(function (b) {
      switch (b.type) {
        case "h2": return "## " + b.text; case "p": return b.text; case "list": return (b.items || []).map(function (i) { return "- " + i; }).join("\n");
        case "quote": return "> " + b.text; case "image": return "![" + (b.alt || "") + "](" + b.src + ")"; case "youtube": return "youtube: " + b.src; default: return b.text || "";
      }
    }).join("\n\n");
  }

  /* ---------------------------------------------------------------- generic collection manager */
  var AREAS = [["logistics", "Logistics & Supply Chain"], ["accounting", "Accounting & Finance"], ["office", "Office Administration & HR"], ["general", "General / Software"]];
  var ICON_NAMES = ["network", "truck", "briefcase", "users", "landmark", "calculator", "laptop", "cpu", "book-open", "layers", "award", "graduation-cap"];

  var COLS = {
    banners: { coll: "banners", heading: "Banners", noun: "banner", help: "The rotating banners at the top of the home page. PHOTO: 1920 × 1080 px (16:9), JPG or WebP, under 400 KB; keep faces and key text in the centre/right (the left side sits behind the headline); minimum 1600 px wide. VIDEO: MP4 (H.264), 1920 × 1080 px, 5–15 seconds, under 8 MB; it plays muted on a loop, so sound is not needed.",
      fields: [
        { k: "src", label: "Banner image (1920 × 1080 px, 16:9)", type: "media", required: true, full: true, help: "Also shown while a banner video loads and if video cannot play." },
        { k: "video", label: "Banner video (optional, MP4 or WebM, 1920 × 1080 px, 5–15 s, under 8 MB)", type: "media", kind: "video", full: true, help: "If set, the video plays muted on a loop instead of the photo." },
        { k: "alt", label: "Description (for accessibility)", type: "text", required: true, max: 200 },
        { k: "href", label: "Opens when clicked (optional)", type: "text", placeholder: "/gallery or /courses/tally-prime", help: "Use a site path like /gallery, /crash-courses or /courses/<slug>, or a full https link." },
        { k: "fit", label: "Image fit", type: "select", options: [["cover", "Fill the banner (crop edges)"], ["contain", "Show the whole image"]] },
        { k: "position", label: "Focus point (optional)", type: "text", placeholder: "50% 40%", help: "Where to focus when cropped, e.g. 50% 40%." }],
      title: function (d) { return d.alt || "Banner"; }, sub: function (d) { return d.href || "No link"; }, thumb: function (d) { return d.src; } },
    photos: { coll: "gallery", filter: function (d) { return d.type === "image"; }, fixed: { type: "image" }, heading: "Gallery photos", noun: "photo", help: "Every photo you add appears on the Gallery page, like a phone gallery. Add a tagline and an optional description for each.",
      fields: [{ k: "src", label: "Photo (any shape; square-cropped in the grid, shown in full when opened. 1600 px on the long side is plenty)", type: "media", required: true, full: true },
        { k: "caption", label: "Tagline (short line shown on the photo)", type: "text", required: true, max: 140, placeholder: "e.g. Tally practical session, Batch 12" },
        { k: "description", label: "Description (shown when the photo is opened)", type: "textarea", rows: 3, max: 400, full: true, help: "Optional. A sentence or two about the photo." },
        { k: "alt", label: "Alt text for screen readers (optional)", type: "text", max: 200 }],
      title: function (d) { return d.caption || "Photo"; }, sub: function (d) { return d.src ? d.src.split("/").pop() : ""; }, thumb: function (d) { return d.src; } },
    videos: { coll: "gallery", filter: function (d) { return d.type !== "image"; }, defaults: { type: "youtube" }, heading: "Videos", noun: "video", help: "YouTube videos play inside the website. Each video is saved on its own, so changing one never affects the others.",
      fields: [
        { k: "type", label: "Video source", type: "select", options: [["youtube", "YouTube link"], ["video", "Uploaded video file (MP4/WebM)"]] },
        { k: "src", label: "YouTube link", type: "url", required: true, full: true, placeholder: "https://www.youtube.com/watch?v=…", help: "Paste any YouTube link (watch, youtu.be or shorts)." },
        { k: "caption", label: "Title", type: "text", required: true, max: 140 },
        { k: "description", label: "Description (optional)", type: "textarea", rows: 3, max: 400, full: true },
        { k: "poster", label: "Thumbnail (optional)", type: "media", full: true, help: "Leave empty to use YouTube's own thumbnail." }],
      title: function (d) { return d.caption || "Video"; }, sub: function (d) { return d.type === "youtube" ? "YouTube · " + (ytId(d.src) || "invalid link") : "Uploaded file"; },
      thumb: function (d) { return d.poster || (d.type === "youtube" && ytId(d.src) ? "https://img.youtube.com/vi/" + ytId(d.src) + "/mqdefault.jpg" : ""); },
      validate: function (d, e) { if (d.type === "youtube" && !ytId(d.src)) e.src = "That does not look like a YouTube link."; if (d.type === "video" && !/^(https?:\/\/|assets\/)/.test(d.src)) e.src = "Choose or paste the video file link."; },
      onForm: videoForm },
    courses: { coll: "programmes", heading: "Courses", noun: "course", help: "Diplomas and crash courses. The website's course pages, menus, filters and enquiry form all update from this list.",
      defaults: { kind: "diploma", area: "logistics" },
      fields: [
        { k: "name", label: "Course name", type: "text", required: true, full: true, max: 140 },
        { k: "slug", label: "Web address (slug)", type: "text", required: true, placeholder: "diploma-in-warehouse-management", help: "Lowercase letters, numbers and hyphens. Appears in the page link." },
        { k: "kind", label: "Type", type: "select", options: [["diploma", "Diploma programme"], ["crash", "Professional crash course"]] },
        { k: "area", label: "Area", type: "select", options: AREAS },
        { k: "short", label: "Short code (optional)", type: "text", max: 12, placeholder: "PDCA" },
        { k: "duration", label: "Duration", type: "text", placeholder: "6 Months" },
        { k: "eligibility", label: "Eligibility", type: "text", placeholder: "Plus Two / Degree" },
        { k: "enquiryCourse", label: "Name shown in the enquiry form", type: "text", help: "Leave empty to use the course name." },
        { k: "description", label: "Course description", type: "textarea", rows: 5, full: true, help: "Shown at the top of the course page. Leave a blank line between paragraphs." },
        { k: "features", label: "Key features (one per line)", type: "lines", rows: 4, full: true },
        { k: "modules", label: "Curriculum / modules (one per line)", type: "lines", rows: 5, full: true },
        { k: "software", label: "Software covered (one per line)", type: "lines", rows: 3, full: true },
        { k: "image", label: "Cover image (optional)", type: "media", full: true }],
      title: function (d) { return d.name || "Course"; }, sub: function (d) { return (d.kind === "crash" ? "Crash course" : "Diploma") + (d.duration ? " · " + d.duration : "") + " · /courses/" + (d.slug || ""); }, thumb: function (d) { return d.image; },
      unique: "slug", autoSlug: "name",
      validate: function (d, e) { if (d.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug)) e.slug = "Use lowercase letters, numbers and single hyphens only."; } },
    software: { coll: "software", heading: "Software", noun: "software", help: "The software logos that scroll across the home page.",
      fields: [{ k: "name", label: "Software name", type: "text", required: true, max: 60 }, { k: "logo", label: "Logo (optional)", type: "media", full: true, help: "Without a logo, the name is shown as text." }],
      title: function (d) { return d.name || "Software"; }, sub: function (d) { return d.logo ? "Logo added" : "Text only"; }, thumb: function (d) { return d.logo; } },
    simulators: { coll: "simulators", heading: "Training modules & simulators", noun: "module", help: "The simulator and training-module tiles on the home page.",
      fields: [{ k: "name", label: "Module name", type: "text", required: true, max: 80 }, { k: "icon", label: "Icon", type: "select", options: ICON_NAMES }],
      title: function (d) { return d.name || "Module"; }, sub: function (d) { return "Icon: " + (d.icon || "network"); } },
    hiring: { coll: "hiring", heading: "Hiring partners", noun: "industry group", help: "Companies in 'Our Students Get Hired By'. They flow across the home page mixed together. Upload each company's official logo, otherwise its name is shown.",
      fields: [{ k: "name", label: "Industry group", type: "text", required: true, max: 60, placeholder: "Logistics & Supply Chain" }, { k: "companies", label: "Companies", type: "companies", full: true }],
      title: function (d) { return d.name || "Group"; }, sub: function (d) { var n = (d.companies || []).length, l = (d.companies || []).filter(function (c) { return c.logo; }).length; return n + " companies · " + l + " with uploaded logos"; },
      validate: function (d, e) { if (!d.companies || !d.companies.length) e.companies = "Add at least one company."; } },
    testimonials: { coll: "testimonials", heading: "Testimonials", noun: "testimonial", help: "What trainees say. Publish only with the trainee's consent.",
      fields: [{ k: "name", label: "Trainee name", type: "text", required: true, max: 80 }, { k: "programme", label: "Programme", type: "text", max: 120 }, { k: "quote", label: "Testimonial", type: "textarea", required: true, rows: 5, full: true, max: 800 }],
      title: function (d) { return d.name || "Testimonial"; }, sub: function (d) { return (d.programme ? d.programme + " · " : "") + String(d.quote || "").slice(0, 70); } },
    articles: { coll: "articles", heading: "Articles", noun: "article", help: "Blog posts shown on the Blog page and the home page.",
      fields: [
        { k: "title", label: "Title", type: "text", required: true, full: true, max: 160 },
        { k: "slug", label: "Web address (slug)", type: "text", required: true, placeholder: "how-to-start-a-logistics-career" },
        { k: "category", label: "Category", type: "text", max: 60 },
        { k: "author", label: "Author", type: "text", max: 80, placeholder: "SKELORA" },
        { k: "date", label: "Publish date", type: "date" },
        { k: "excerpt", label: "Short summary", type: "textarea", rows: 3, full: true, max: 300 },
        { k: "cover", label: "Cover image (optional)", type: "media", full: true }, { k: "coverAlt", label: "Cover description", type: "text", full: true },
        { k: "body", label: "Article text", type: "body", full: true, help: "Blank line = new paragraph. Start a line with ## for a heading, - for bullets, > for a quote. Image: ![description](link). Video: youtube: link" }],
      title: function (d) { return d.title || "Article"; }, sub: function (d) { return (d.date || "") + (d.category ? " · " + d.category : ""); }, thumb: function (d) { return d.cover; }, unique: "slug", autoSlug: "title",
      defaults: { author: "SKELORA" },
      validate: function (d, e) { if (d.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug)) e.slug = "Use lowercase letters, numbers and single hyphens only."; if (!d.body || !d.body.length) e.body = "Write the article text."; } },
    announcements: { coll: "announcements", heading: "Announcements", noun: "announcement", help: "A slim bar above the website header (admissions open, holiday notice…).",
      fields: [{ k: "message", label: "Message", type: "text", required: true, full: true, max: 200 }, { k: "linkLabel", label: "Link text (optional)", type: "text", max: 40 }, { k: "linkHref", label: "Link to (optional)", type: "text", placeholder: "/enquire" },
        { k: "startsAt", label: "Show from (optional)", type: "datetime" }, { k: "endsAt", label: "Show until (optional)", type: "datetime" }],
      title: function (d) { return d.message || "Announcement"; }, sub: function (d) { return d.endsAt ? "Until " + when(d.endsAt) : "No end date"; } }
  };

  function videoForm(root) {
    var type = $('[data-f="type"]', root), src = $('[data-f="src"]', root), lab = src.closest(".field").querySelector("label"), host = src.closest(".field");
    var prev = document.createElement("div"); prev.className = "full"; prev.setAttribute("data-preview", ""); prev.style.cssText = "grid-column:1/-1"; host.after(prev);
    function draw() {
      var t = type.value; lab.innerHTML = (t === "youtube" ? "YouTube link" : "Video file link") + ' <span style="color:var(--bad)">*</span>';
      if (t === "youtube") {
        var id = ytId(src.value); prev.innerHTML = id ? '<div style="aspect-ratio:16/9;max-width:520px;border-radius:12px;overflow:hidden;background:#000"><iframe title="Preview" src="https://www.youtube-nocookie.com/embed/' + id + '" style="width:100%;height:100%;border:0" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>' : (src.value ? '<span class="err-msg">That does not look like a YouTube link.</span>' : "");
      } else {
        prev.innerHTML = src.value ? '<video src="' + esc(mediaSrc(src.value)) + '" controls style="max-width:520px;width:100%;border-radius:12px"></video>' : '<button type="button" class="btn sm line" data-vpick>' + ic("upload") + " Upload / choose a video file</button>";
      }
    }
    type.addEventListener("change", draw); src.addEventListener("input", draw);
    prev.addEventListener("click", function (e) { if (e.target.closest("[data-vpick]")) pickMedia("video").then(function (u) { if (u) { src.value = u; draw(); } }); });
    draw();
  }

  function collectionView(cfg) {
    return function (el) {
      var all = [], busy = false;
      el.innerHTML = '<div class="row between"><p class="lede">' + esc(cfg.help || "") + '</p><button class="btn gold" data-new>' + ic("plus") + " Add " + esc(cfg.noun) + '</button></div><div class="list" data-list><div class="empty"><div class="spinner dark" style="margin:auto"></div></div></div>';
      function visible() { return all.filter(function (r) { return !cfg.filter || cfg.filter(r.data || {}); }); }
      function draw() {
        var list = visible(), box = $("[data-list]", el);
        if (!list.length) { box.innerHTML = '<div class="empty"><p><strong>No ' + esc(cfg.noun) + 's yet.</strong></p><p style="margin-top:6px">' + (cfg.coll === "gallery" ? "" : "Until you add some, the website shows its built-in content. Use <em>Settings → Import website defaults</em> to start from what is on the site now.") + "</p></div>"; return; }
        box.innerHTML = list.map(function (r, i) {
          var d = r.data || {}, th = cfg.thumb ? cfg.thumb(d) : "";
          return '<div class="item' + (r.published ? "" : " off") + '" data-id="' + r.id + '"><div class="thumb">' + (th ? '<img src="' + esc(mediaSrc(th)) + '" alt="" loading="lazy">' : ic(cfg.coll === "programmes" ? "book" : "file", 22)) + '</div><div style="min-width:0"><div class="t">' + esc(cfg.title(d)) + ' ' + (r.published ? "" : '<span class="badge">Hidden</span>') + '</div><div class="m">' + esc(cfg.sub ? cfg.sub(d) : "") + '</div></div><div class="acts">' +
            '<button class="icon-btn" data-up aria-label="Move up"' + (i === 0 ? " disabled" : "") + ">" + ic("up") + '</button><button class="icon-btn" data-down aria-label="Move down"' + (i === list.length - 1 ? " disabled" : "") + ">" + ic("down") + "</button>" +
            '<button class="icon-btn" data-vis aria-label="' + (r.published ? "Hide from website" : "Show on website") + '" title="' + (r.published ? "Hide from website" : "Show on website") + '">' + ic(r.published ? "eye" : "x") + '</button><button class="btn sm line" data-edit>' + ic("edit") + " Edit</button></div></div>";
        }).join("");
      }
      function reload() { return Store.list(cfg.coll).then(function (rows) { all = rows; draw(); }, function (e) { $("[data-list]", el).innerHTML = '<div class="notice bad">' + esc(errText(e)) + "</div>"; }); }
      function move(id, dir) {
        var list = visible(), i = list.findIndex(function (r) { return r.id === id; }), j = i + dir; if (i < 0 || j < 0 || j >= list.length) return;
        var a = list[i], b = list[j], ia = all.indexOf(a), ib = all.indexOf(b), tmp = all[ia]; all[ia] = all[ib]; all[ib] = tmp;
        var writes = []; all.forEach(function (r, k) { if (r.sort_order !== k + 1) { r.sort_order = k + 1; writes.push(Store.setOrder(r.id, k + 1)); } });
        draw(); Promise.all(writes).then(function () { toast("Order saved"); }, function (e) { toast(errText(e), "bad"); reload(); });
      }
      function editor(row) { openEditor(cfg, row, all, function () { reload(); }); }
      el.addEventListener("click", function (e) {
        if (busy) return;
        if (e.target.closest("[data-new]")) return editor(null);
        var it = e.target.closest(".item"); if (!it) return;
        var row = all.filter(function (r) { return r.id === it.getAttribute("data-id"); })[0]; if (!row) return;
        if (e.target.closest("[data-edit]")) editor(row);
        else if (e.target.closest("[data-up]")) move(row.id, -1);
        else if (e.target.closest("[data-down]")) move(row.id, 1);
        else if (e.target.closest("[data-vis]")) { busy = true; Store.setPublished(row.id, !row.published).then(function () { row.published = !row.published; draw(); toast(row.published ? "Now visible on the website" : "Hidden from the website"); }, function (er) { toast(errText(er), "bad"); }).then(function () { busy = false; }); }
      });
      reload();
    };
  }

  function openEditor(cfg, row, all, done) {
    var d = row ? Object.assign({}, row.data) : Object.assign({}, cfg.fixed || {}, cfg.defaults || {});
    var form = document.createElement("form"); form.className = "form-grid"; form.noValidate = true;
    form.innerHTML = cfg.fields.map(function (f) { return fieldHtml(f, d[f.k]); }).join("") +
      '<div class="field full"><label class="check"><input type="checkbox" data-pub ' + (!row || row.published ? "checked" : "") + "> Show on the website</label></div>";
    wireFields(form);
    var slugTouched = !!row;
    if (cfg.autoSlug) {
      var s = $('[data-f="slug"]', form), n = $('[data-f="' + cfg.autoSlug + '"]', form);
      s.addEventListener("input", function () { slugTouched = true; });
      n.addEventListener("input", function () { if (!slugTouched) s.value = slugify(n.value); });
    }
    if (cfg.onForm) cfg.onForm(form);
    var actions = [{ label: "Cancel", value: false }];
    if (row) actions.push({ label: "Delete", cls: "danger", close: false, run: function (bg, close) {
      return confirmBox("Delete this " + cfg.noun + "? This cannot be undone.", "Delete", true).then(function (ok) {
        if (!ok) return false; return Store.remove(row.id, cfg.coll).then(function () { toast("Deleted"); close(true); done(); });
      });
    } });
    actions.push({ label: row ? "Save changes" : "Add " + cfg.noun, cls: "gold", close: false, run: function (bg, close) {
      var data = Object.assign({}, d), errs = {};
      cfg.fields.forEach(function (f) { var v = readField(f, form); if (v !== undefined) data[f.k] = v; });
      Object.assign(data, cfg.fixed || {});
      cfg.fields.forEach(function (f) { var v = data[f.k]; if (f.required && (v === "" || v == null || (Array.isArray(v) && !v.length))) errs[f.k] = "This field is required."; });
      if (cfg.unique && data[cfg.unique]) { var dup = all.some(function (r) { return (!row || r.id !== row.id) && (r.data || {})[cfg.unique] === data[cfg.unique]; }); if (dup) errs[cfg.unique] = "Another item already uses this value."; }
      if (cfg.validate) cfg.validate(data, errs);
      cfg.fields.forEach(function (f) { var m = $('[data-err="' + f.k + '"]', form), fld = m && m.closest(".field"); if (m) { m.hidden = !errs[f.k]; m.textContent = errs[f.k] || ""; } if (fld) fld.classList.toggle("err", !!errs[f.k]); });
      var bad = Object.keys(errs); if (bad.length) { var first = $('[data-err="' + bad[0] + '"]', form); if (first && first.scrollIntoView) first.scrollIntoView({ block: "center", behavior: "smooth" }); toast("Please fix the highlighted fields.", "bad"); return false; }
      var pub = $("[data-pub]", form).checked;
      var p = row ? Store.update(row.id, data, pub).then(function () { return markManaged(cfg.coll); }) : Store.create(cfg.coll, data, pub, (all.reduce(function (m, r) { return Math.max(m, r.sort_order || 0); }, 0) + 1));
      return p.then(function () { toast(row ? "Saved. The website is updated." : cfg.noun.charAt(0).toUpperCase() + cfg.noun.slice(1) + " added."); close(true); done(); });
    } });
    modal({ title: (row ? "Edit " : "Add ") + cfg.noun, size: "lg", body: form, actions: actions });
  }

  /* ---------------------------------------------------------------- analytics + charts */
  var anCache = null, anAt = 0;
  function loadAnalytics(force) {
    if (!force && anCache && Date.now() - anAt < 20000) return Promise.resolve(anCache);
    return sb.rpc("analytics_overview").then(function (r) { chk(r); anCache = r.data; anAt = Date.now(); return anCache; });
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function labelFor(period, iso) {
    var p = String(iso).slice(0, 10).split("-"), m = MONTHS[(+p[1] || 1) - 1];
    return period === "daily" ? (+p[2]) + " " + m : period === "monthly" ? m + " " + String(p[0]).slice(2) : p[0];
  }
  function niceMax(v) { if (v <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
  function drawChart(host, pts, metric) {
    var W = 760, H = 280, L = 46, R = 16, T = 16, B = 34, iw = W - L - R, ih = H - T - B;
    var all = [{ k: "views", name: "Page views", color: "#1F2A44" }, { k: "unique", name: "Unique visitors", color: "#C6A75E" }];
    var series = metric === "views" ? [all[0]] : metric === "unique" ? [all[1]] : all;
    var max = niceMax(Math.max.apply(null, [1].concat(pts.map(function (p) { return Math.max.apply(null, series.map(function (s) { return p[s.k]; })); }))));
    var n = pts.length, step = n > 1 ? iw / (n - 1) : 0;
    function x(i) { return n > 1 ? L + i * step : L + iw / 2; }
    function y(v) { return T + ih - (v / max) * ih; }
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Visitors chart">';
    for (var g = 0; g <= 4; g++) { var gv = max * g / 4, gy = y(gv); s += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '"/><text class="ax" x="' + (L - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + (gv % 1 ? gv.toFixed(1) : gv) + "</text>"; }
    var every = Math.max(1, Math.ceil(n / 8));
    pts.forEach(function (p, i) { if (i % every === 0 || i === n - 1) s += '<text class="ax" x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(p.label) + "</text>"; });
    series.forEach(function (se, si) {
      var line = pts.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p[se.k]).toFixed(1); }).join(" ");
      if (si === 0 && n > 1) s += '<path d="' + line + " L" + x(n - 1) + " " + (T + ih) + " L" + x(0) + " " + (T + ih) + ' Z" fill="' + se.color + '" opacity=".08"/>';
      s += '<path d="' + line + '" fill="none" stroke="' + se.color + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
      pts.forEach(function (p, i) { s += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p[se.k]).toFixed(1) + '" r="' + (n > 40 ? 0 : 3.2) + '" fill="#fff" stroke="' + se.color + '" stroke-width="2"/>'; });
    });
    pts.forEach(function (p, i) { s += '<rect class="hit" data-i="' + i + '" x="' + (x(i) - (n > 1 ? step / 2 : iw / 2)) + '" y="' + T + '" width="' + (n > 1 ? step : iw) + '" height="' + ih + '" fill="transparent"/>'; });
    s += "</svg>";
    host.innerHTML = '<div class="chart-wrap"><div class="chart">' + s + '</div><div class="chart-tip" hidden></div></div><div class="legend" style="margin-top:8px">' + series.map(function (se) { return '<span><i style="background:' + se.color + '"></i>' + se.name + "</span>"; }).join("") + "</div>";
    var tip = $(".chart-tip", host), wrap = $(".chart-wrap", host);
    function show(e) {
      var r = e.target.closest(".hit"); if (!r) return; var p = pts[+r.getAttribute("data-i")], i = +r.getAttribute("data-i");
      tip.hidden = false; tip.innerHTML = "<strong>" + esc(p.full) + "</strong><br>" + series.map(function (se) { return se.name + ": <strong>" + p[se.k] + "</strong>"; }).join("<br>");
      tip.style.left = (x(i) / W * 100) + "%"; tip.style.top = (y(Math.max.apply(null, series.map(function (se) { return p[se.k]; }))) / H * 100) + "%";
    }
    wrap.addEventListener("mouseover", show); wrap.addEventListener("touchstart", show, { passive: true }); wrap.addEventListener("mouseleave", function () { tip.hidden = true; });
  }
  function seriesFor(an, period) {
    var src = period === "daily" ? an.daily : period === "monthly" ? an.monthly : an.yearly;
    return (src || []).map(function (r) { return { label: labelFor(period, r.d), full: period === "daily" ? new Date(r.d).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" }) : period === "monthly" ? MONTHS[+String(r.d).slice(5, 7) - 1] + " " + String(r.d).slice(0, 4) : String(r.d).slice(0, 4), views: +r.views || 0, unique: +r.unique || 0 }; });
  }
  function schemaHint(e) {
    var m = errText(e);
    return /analytics_overview|storage_stats|is_admin|does not exist|schema cache|404/i.test(m) ? "The database is not set up yet. Run supabase/schema.sql in the Supabase SQL editor, then reload. (" + m + ")" : m;
  }

  /* ---------------------------------------------------------------- views */
  function statCard(k, v, s) { return '<div class="card stat"><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + "</span>" + (s ? '<span class="s">' + esc(s) + "</span>" : "") + "</div>"; }
  function count(table, filter) {
    var q = sb.from(table).select("id", { count: "exact", head: true }); if (filter) q = filter(q);
    return q.then(function (r) { return r.error ? 0 : (r.count || 0); });
  }

  function dashboardView(el) {
    el.innerHTML = '<div class="empty"><div class="spinner dark" style="margin:auto"></div></div>';
    Promise.all([loadAnalytics(true).catch(function (e) { return { _err: schemaHint(e) }; }), count("enquiries"), count("media"), Store.all().catch(function () { return []; }), sb.from("enquiries").select("*").order("created_at", { ascending: false }).limit(5)]).then(function (r) {
      var an = r[0], enq = r[1], media = r[2], items = r[3], latest = (r[4] && r[4].data) || [];
      var by = {}; items.forEach(function (i) { by[i.collection] = (by[i.collection] || 0) + 1; });
      var html = "";
      if (an._err) html += '<div class="notice bad">' + esc(an._err) + "</div>";
      else html += '<div class="grid g4">' + statCard("Visitors today", an.today_unique, an.today_views + " page views") + statCard("Visitors this month", an.month_unique, an.month_views + " page views") + statCard("Visitors this year", an.year_unique, an.year_views + " page views") + statCard("All-time visitors", an.total_unique, an.total_views + " page views") + "</div>";
      html += '<div class="grid g4">' + statCard("Courses", by.programmes || 0, "managed in admin") + statCard("Media files", media, "images, PDFs, videos") + statCard("Videos", (items.filter(function (i) { return i.collection === "gallery" && i.data && i.data.type !== "image"; })).length, "YouTube & uploaded") + statCard("Enquiries", enq, "received") + "</div>";
      if (!an._err) html += '<div class="card"><div class="row between"><div><h2>Last 30 days</h2><p class="hint">Daily visitors and page views</p></div><a class="btn sm line" href="#/analytics">Full analytics</a></div><div data-chart style="margin-top:14px"></div></div>';
      html += '<div class="card"><div class="row between"><h2>Latest enquiries</h2><a class="btn sm line" href="#/enquiries">View all</a></div>' + (latest.length ? '<div class="scroll-x"><table><thead><tr><th>Name</th><th>Phone</th><th>Course</th><th>Received</th></tr></thead><tbody>' + latest.map(function (q) { return "<tr><td>" + esc(q.name) + "</td><td>" + esc(q.phone) + "</td><td>" + esc(q.course) + "</td><td>" + esc(when(q.created_at)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint" style="margin-top:8px">No enquiries yet.</p>') + "</div>";
      el.innerHTML = html;
      if (!an._err) drawChart($("[data-chart]", el), seriesFor(an, "daily"), "both");
    });
  }

  function analyticsView(el) {
    var period = "daily", metric = "both", an = null;
    el.innerHTML = '<div class="empty"><div class="spinner dark" style="margin:auto"></div></div>';
    function draw() {
      $("[data-chart]", el) && drawChart($("[data-chart]", el), seriesFor(an, period), metric);
      $$("[data-period]", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-period") === period)); });
      $$("[data-metric]", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-metric") === metric)); });
    }
    function load(force) {
      return loadAnalytics(force).then(function (a) {
        an = a;
        el.innerHTML = '<div class="grid g4">' + statCard("Today", a.today_unique + " visitors", a.today_views + " page views") + statCard("This month", a.month_unique + " visitors", a.month_views + " page views") + statCard("This year", a.year_unique + " visitors", a.year_views + " page views") + statCard("All time", a.total_unique + " visitors", a.total_views + " page views") + "</div>" +
          '<div class="card"><div class="row between"><div class="row"><div class="seg" role="group" aria-label="Period"><button data-period="daily" aria-pressed="true">Daily</button><button data-period="monthly" aria-pressed="false">Monthly</button><button data-period="yearly" aria-pressed="false">Yearly</button></div><div class="seg" role="group" aria-label="Metric"><button data-metric="both" aria-pressed="true">Both</button><button data-metric="views" aria-pressed="false">Page views</button><button data-metric="unique" aria-pressed="false">Unique visitors</button></div></div><button class="btn sm line" data-refresh>' + ic("refresh") + " Refresh</button></div><div data-chart style=\"margin-top:16px\"></div><p class=\"hint\" style=\"margin-top:10px\">Daily = last 30 days · Monthly = last 12 months · Yearly = last 5 years. Times are in India time (IST). Visits from the admin's own browser are not counted.</p></div>" +
          '<div class="card"><h2>Most visited pages</h2>' + ((a.top_pages || []).length ? '<div class="scroll-x"><table><thead><tr><th>Page</th><th>Views</th><th>Unique visitors</th></tr></thead><tbody>' + a.top_pages.map(function (p) { return "<tr><td>" + esc(p.path === "/" ? "/ (Home)" : p.path) + "</td><td>" + p.views + "</td><td>" + p.unique + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint" style="margin-top:8px">No visits recorded yet. Make sure js/services/config.js has your Supabase key and the website is live.</p>') + "</div>";
        draw();
      }, function (e) { el.innerHTML = '<div class="notice bad">' + esc(schemaHint(e)) + "</div>"; });
    }
    el.addEventListener("click", function (e) {
      var p = e.target.closest("[data-period]"), m = e.target.closest("[data-metric]");
      if (p) { period = p.getAttribute("data-period"); draw(); } else if (m) { metric = m.getAttribute("data-metric"); draw(); }
      else if (e.target.closest("[data-refresh]")) { load(true).then(function () { toast("Analytics refreshed"); }); }
    });
    load(false);
  }

  /* singleton settings forms */
  var TEXT_FIELDS = [
    { k: "tagline", label: "Tagline", type: "text", max: 120, help: "Shown in the About page and footer area." },
    { k: "hero_kicker", label: "Home headline - small line", type: "text", max: 120 },
    { k: "hero_title", label: "Home headline", type: "text", max: 160, full: true },
    { k: "hero_highlight", label: "Highlighted word(s) in the headline", type: "text", max: 60, help: "Must appear inside the headline above; shown in gold." },
    { k: "hero_lede", label: "Home introduction", type: "textarea", rows: 3, full: true, max: 400 },
    { k: "hero_cta", label: "Main button text", type: "text", max: 40 },
    { k: "hero_secondary", label: "WhatsApp link text", type: "text", max: 40 },
    { k: "about_lede", label: "About page introduction", type: "textarea", rows: 3, full: true, max: 400 },
    { k: "admissions_title", label: "Admissions page title", type: "text", max: 80 },
    { k: "admissions_lede", label: "Admissions page introduction", type: "textarea", rows: 3, full: true, max: 400 },
    { k: "footer_desc", label: "Footer description", type: "textarea", rows: 3, full: true, max: 300 }
  ];
  var CONTACT_FIELDS = [
    { k: "phone", label: "Mobile / phone number (10 digits)", type: "text", required: true, max: 15, placeholder: "7736071200", help: "Used for Call and WhatsApp buttons everywhere on the website." },
    { k: "email", label: "Email", type: "text", max: 120 },
    { k: "address", label: "Address (one line per row)", type: "lines", rows: 3, full: true },
    { k: "whatsappMessage", label: "WhatsApp pre-filled message", type: "textarea", rows: 2, full: true, max: 240 },
    { k: "map", label: "Google Maps link", type: "url", full: true, max: 400 }
  ];
  var SOCIAL_FIELDS = [
    { k: "instagram", label: "Instagram", type: "url" }, { k: "youtube", label: "YouTube channel", type: "url" }, { k: "facebook", label: "Facebook", type: "url" },
    { k: "linkedin", label: "LinkedIn", type: "url" }, { k: "google", label: "Google (reviews / business page)", type: "url" }
  ];
  function settingsForm(opts) {
    return function (el) {
      el.innerHTML = '<div class="empty"><div class="spinner dark" style="margin:auto"></div></div>';
      Promise.all(opts.keys.map(function (k) { return getSetting(k); })).then(function (vals) {
        var cur = {}; opts.keys.forEach(function (k, i) { cur[k] = vals[i] && typeof vals[i] === "object" ? vals[i] : {}; });
        var defs = opts.defaults ? opts.defaults() : {};
        el.innerHTML = '<p class="lede">' + esc(opts.help) + "</p>" + opts.sections.map(function (sec) {
          return '<form class="card form-grid" data-sec="' + esc(sec.key) + '" novalidate><div class="full"><h2>' + esc(sec.title) + "</h2></div>" + sec.fields.map(function (f) {
            var v = cur[sec.key][f.k], g = (defs[sec.key] || {})[f.k];
            if ((v === undefined || v === "" || (Array.isArray(v) && !v.length)) && g !== undefined) { if (f.type === "lines") v = g; else if (opts.prefill) v = g; }
            return fieldHtml(f, v);
          }).join("") + '<div class="full row"><button class="btn gold" type="submit">Save changes</button></div></form>';
        }).join("");
        $$("form", el).forEach(function (form) {
          wireFields(form);
          form.addEventListener("submit", function (e) {
            e.preventDefault(); var sec = opts.sections.filter(function (s) { return s.key === form.getAttribute("data-sec"); })[0], out = {}, errs = {};
            sec.fields.forEach(function (f) { var v = readField(f, form); if (v !== undefined && !(Array.isArray(v) && !v.length) && v !== "") out[f.k] = v; if (f.required && (v === "" || !v)) errs[f.k] = "This field is required."; });
            if (sec.validate) sec.validate(out, errs);
            sec.fields.forEach(function (f) { var m = $('[data-err="' + f.k + '"]', form); if (m) { m.hidden = !errs[f.k]; m.textContent = errs[f.k] || ""; m.closest(".field").classList.toggle("err", !!errs[f.k]); } });
            if (Object.keys(errs).length) return toast("Please fix the highlighted fields.", "bad");
            var btn = $("button[type=submit]", form); btn.disabled = true;
            setSetting(sec.key, out).then(function () { cur[sec.key] = out; toast("Saved. The website will show this within a minute."); }, function (er) { toast(errText(er), "bad"); }).then(function () { btn.disabled = false; });
          });
        });
      }, function (e) { el.innerHTML = '<div class="notice bad">' + esc(schemaHint(e)) + "</div>"; });
    };
  }
  var textView = settingsForm({ keys: ["site_text"], help: "Edit the main headings, taglines and descriptions. Empty fields use the website's built-in text (shown as the starting value).", prefill: true,
    defaults: function () { return { site_text: (SKD && SKD.siteText) || {} }; },
    sections: [{ key: "site_text", title: "Headings, taglines and descriptions", fields: TEXT_FIELDS, replace: true }] });
  var contactView = settingsForm({ keys: ["contact", "social"], help: "Phone numbers, WhatsApp, address and social links. These appear in the header, footer, Call/WhatsApp buttons and Contact page.", prefill: true,
    defaults: function () { var c = (SKD && SKD.contact) || {}, so = {}; ((SKD && SKD.social) || []).forEach(function (s) { so[s.key] = s.href; }); return { contact: { phone: c.phone, email: c.email, address: c.address, whatsappMessage: c.whatsappMessage, map: c.map }, social: so }; },
    sections: [
      { key: "contact", title: "Contact details", fields: CONTACT_FIELDS, replace: true, validate: function (o, e) { if (o.phone && String(o.phone).replace(/\D/g, "").length < 10) e.phone = "Enter a 10-digit mobile number."; if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) e.email = "Enter a valid email address."; } },
      { key: "social", title: "Social media links", fields: SOCIAL_FIELDS, replace: true, validate: function (o, e) { Object.keys(o).forEach(function (k) { if (!/^https?:\/\//i.test(o[k])) e[k] = "Links must start with https://"; }); } }] });

  function brochureView(el) {
    el.innerHTML = '<div class="empty"><div class="spinner dark" style="margin:auto"></div></div>';
    getSetting("brochure").then(function (v) {
      var cur = v && typeof v === "object" ? v : {};
      el.innerHTML = '<p class="lede">The brochure visitors download from the website (Contact page, course pages and footer). Upload a PDF and save.</p><form class="card form-grid" novalidate>' + fieldHtml({ k: "url", label: "Brochure PDF", type: "media", kind: "document", full: true }, cur.url || "") + fieldHtml({ k: "fileName", label: "Download file name", type: "text", max: 80, placeholder: "SKELORA-Brochure.pdf" }, cur.fileName || "") +
        '<div class="full row"><button class="btn gold" type="submit">Save brochure</button>' + (cur.url ? '<a class="btn line" target="_blank" rel="noopener" href="' + esc(mediaSrc(cur.url)) + '">' + ic("ext") + " Preview current brochure</a>" : "") + "</div></form>";
      var form = $("form", el); wireFields(form);
      form.addEventListener("submit", function (e) {
        e.preventDefault(); var url = readField({ k: "url", type: "media" }, form), fn = readField({ k: "fileName", type: "text" }, form);
        if (url && !/\.pdf(\?|$)/i.test(url)) return toast("The brochure must be a PDF file.", "bad");
        setSetting("brochure", { url: url, fileName: fn || "SKELORA-Brochure.pdf" }).then(function () { toast(url ? "Brochure saved. The download button is live." : "Brochure removed."); }, function (er) { toast(errText(er), "bad"); });
      });
    }, function (e) { el.innerHTML = '<div class="notice bad">' + esc(schemaHint(e)) + "</div>"; });
  }

  /* media library */
  function mediaView(el) {
    var rows = [], filter = "all", q = "";
    el.innerHTML = '<p class="lede">Every image, PDF and video you upload. See size, dimensions and upload time. Replace a file to update it everywhere it is used.</p><div class="card">' + dropzoneHtml("image/*,application/pdf,video/mp4,video/webm", true) + '</div><div class="row between"><div class="row"><div class="seg" role="group" aria-label="Filter"><button data-k="all" aria-pressed="true">All</button><button data-k="image" aria-pressed="false">Images</button><button data-k="document" aria-pressed="false">Documents</button><button data-k="video" aria-pressed="false">Videos</button></div><input type="search" data-q placeholder="Search files" style="max-width:240px"></div><span class="hint" data-sum></span></div><div class="media-grid" data-grid></div>';
    function draw() {
      var list = rows.filter(function (r) { return (filter === "all" || r.kind === filter) && (!q || r.name.toLowerCase().indexOf(q) > -1); });
      var total = list.reduce(function (s, r) { return s + (r.size_bytes || 0); }, 0);
      $("[data-sum]", el).textContent = list.length + " file" + (list.length === 1 ? "" : "s") + " · " + bytes(total);
      $$("[data-k]", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-k") === filter)); });
      $("[data-grid]", el).innerHTML = list.length ? list.map(function (r) {
        var saved = r.original_bytes && r.original_bytes > r.size_bytes ? " · saved " + bytes(r.original_bytes - r.size_bytes) : "";
        return '<div class="mcard" data-id="' + r.id + '"><div class="pv' + (r.kind === "image" ? "" : " doc") + '" ' + (r.kind === "image" ? 'data-view role="button" tabindex="0" aria-label="Preview ' + esc(r.name) + '"' : "") + ">" + (r.kind === "image" ? '<img src="' + esc(r.url) + '" alt="" loading="lazy">' : r.kind === "video" ? ic("video", 40) : "PDF") + '</div><div class="in"><div class="nm" title="' + esc(r.name) + '">' + esc(r.name) + '</div><div class="meta"><strong>' + bytes(r.size_bytes) + "</strong>" + (r.width ? " · " + r.width + " × " + r.height + " px" : "") + saved + "<br>" + esc(when(r.created_at)) + '</div></div><div class="acts"><button class="btn sm line" data-copy>Copy link</button><button class="btn sm line" data-replace>' + ic("refresh") + ' Replace</button><button class="icon-btn danger" data-del aria-label="Delete">' + ic("trash") + "</button></div></div>";
      }).join("") : '<div class="empty" style="grid-column:1/-1">No files match. Upload your first file above.</div>';
    }
    function reload() { return listMedia().then(function (r) { rows = r; draw(); }, function (e) { $("[data-grid]", el).innerHTML = '<div class="notice bad" style="grid-column:1/-1">' + esc(schemaHint(e)) + "</div>"; }); }
    wireDropzone(el, function () { toast("Upload complete"); reload(); });
    el.addEventListener("click", function (e) {
      var k = e.target.closest("[data-k]"); if (k) { filter = k.getAttribute("data-k"); return draw(); }
      var card = e.target.closest(".mcard"); if (!card) return;
      var r = rows.filter(function (x) { return x.id === card.getAttribute("data-id"); })[0]; if (!r) return;
      if (e.target.closest("[data-view]")) modal({ title: r.name, size: "lg", body: '<img class="lightbox-img" src="' + esc(r.url) + '" alt="">' + '<p class="hint" style="text-align:center">' + bytes(r.size_bytes) + (r.width ? " · " + r.width + " × " + r.height + " px" : "") + " · uploaded " + esc(when(r.created_at)) + "</p>", actions: [{ label: "Close", value: true }] });
      else if (e.target.closest("[data-copy]")) { (navigator.clipboard ? navigator.clipboard.writeText(r.url) : Promise.reject()).then(function () { toast("Link copied"); }, function () { window.prompt("Copy this link:", r.url); }); }
      else if (e.target.closest("[data-replace]")) {
        var inp = document.createElement("input"); inp.type = "file"; inp.accept = r.kind === "image" ? "image/*" : r.kind === "document" ? "application/pdf" : "video/mp4,video/webm";
        inp.onchange = function () { if (!inp.files[0]) return; toast("Uploading replacement…"); replaceFile(r, inp.files[0], {}).then(function () { toast("File replaced. It may take a few minutes to refresh everywhere."); reload(); }, function (er) { toast(errText(er), "bad"); }); };
        inp.click();
      } else if (e.target.closest("[data-del]")) {
        usageOf(r.url).then(function (used) {
          var msg = used.length ? "This file is used by " + used.length + " item(s) on the website (" + used.map(function (u) { return u.collection; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ") + "). Deleting it will break those images. Delete anyway?" : "Delete this file permanently?";
          return confirmBox(msg, "Delete", true);
        }).then(function (ok) { if (!ok) return; return deleteMedia(r).then(function () { toast("File deleted"); reload(); }); }).catch(function (er) { toast(errText(er), "bad"); });
      }
    });
    el.addEventListener("input", function (e) { if (e.target.matches("[data-q]")) { q = e.target.value.toLowerCase(); draw(); } });
    reload();
  }

  /* enquiries */
  function enquiriesView(el) {
    var rows = [], q = "";
    el.innerHTML = '<div class="row between"><p class="lede">Enquiries sent from the website form (latest 300).</p><div class="row"><input type="search" data-q placeholder="Search" style="max-width:220px"><button class="btn line" data-csv>' + ic("download") + ' Export CSV</button></div></div><div class="card"><div data-body><div class="spinner dark" style="margin:auto"></div></div></div>';
    function draw() {
      var list = rows.filter(function (r) { return !q || JSON.stringify(r).toLowerCase().indexOf(q) > -1; });
      $("[data-body]", el).innerHTML = list.length ? '<div class="scroll-x"><table><thead><tr><th>Received</th><th>Name</th><th>Contact</th><th>Programme</th><th>Mode</th><th>Qualification</th><th>Message</th><th></th></tr></thead><tbody>' + list.map(function (r) {
        var ph = String(r.phone || "").replace(/[^0-9]/g, "");
        return '<tr data-id="' + r.id + '"><td>' + esc(when(r.created_at)) + "</td><td><strong>" + esc(r.name) + '</strong></td><td><a href="tel:' + esc(r.phone) + '">' + esc(r.phone) + '</a><br><a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></td><td>' + esc(r.course) + "</td><td>" + esc(r.mode) + "</td><td>" + esc(r.qualification) + "</td><td>" + esc(r.message || "") + '</td><td style="white-space:nowrap"><a class="btn sm line" target="_blank" rel="noopener" href="https://wa.me/' + (ph.length === 10 ? "91" + ph : ph) + '">WhatsApp</a> <button class="icon-btn danger" data-del aria-label="Delete enquiry">' + ic("trash") + "</button></td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="hint">No enquiries found.</p>';
    }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-del]");
      if (b) { var id = b.closest("tr").getAttribute("data-id"); confirmBox("Delete this enquiry?", "Delete", true).then(function (ok) { if (ok) sb.from("enquiries").delete().eq("id", id).then(function (r) { if (r.error) return toast(errText(r.error), "bad"); rows = rows.filter(function (x) { return x.id !== id; }); draw(); toast("Deleted"); }); }); }
      else if (e.target.closest("[data-csv]")) {
        var cols = ["created_at", "name", "phone", "email", "course", "mode", "qualification", "message"];
        var csv = [cols.join(",")].concat(rows.map(function (r) { return cols.map(function (c) { return '"' + String(r[c] == null ? "" : r[c]).replace(/"/g, '""') + '"'; }).join(","); })).join("\n");
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = "skelora-enquiries.csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }
    });
    el.addEventListener("input", function (e) { if (e.target.matches("[data-q]")) { q = e.target.value.toLowerCase(); draw(); } });
    sb.from("enquiries").select("*").order("created_at", { ascending: false }).limit(300).then(function (r) { if (r.error) { $("[data-body]", el).innerHTML = '<div class="notice bad">' + esc(schemaHint(r.error)) + "</div>"; return; } rows = r.data || []; draw(); });
  }

  /* settings + storage */
  function importDefaults() {
    if (!SKD) return Promise.reject(new Error("Website defaults could not be loaded."));
    var defs = {
      banners: SKD.banners.map(function (b) { return { src: b.src, video: "", alt: b.alt || "", href: b.href || "", fit: b.fit || "cover", position: b.position || "", illustrative: !!b.illustrative }; }),
      gallery: SKD.gallery.map(function (g) { return { type: g.type, src: g.src, poster: g.poster || "", caption: g.caption || "", alt: g.alt || "", description: "" }; }),
      programmes: SKD.programmes.map(function (p) { return { slug: p.slug, name: p.name, kind: p.kind, area: p.area, short: p.short || "", duration: p.duration || "", eligibility: p.eligibility || "", enquiryCourse: p.enquiryCourse || p.name, description: "", features: [], modules: p.modules || [], software: p.software || [], image: "" }; }),
      software: SKD.softwareShowcase.map(function (s) { return { name: s.name, logo: s.logo || "" }; }),
      simulators: SKD.simulatorShowcase.map(function (s) { return { name: s.name, icon: s.icon || "network" }; }),
      hiring: SKD.hiringPartners.map(function (g) { return { name: g.name, companies: g.companies.map(function (c) { return { name: c.name }; }) }; })
    };
    return Store.all().then(function (items) {
      var have = {}; items.forEach(function (i) { have[i.collection] = true; });
      var rows = [], done = [];
      Object.keys(defs).forEach(function (coll) { if (have[coll] || !defs[coll].length) return; done.push(coll); defs[coll].forEach(function (d, i) { rows.push({ collection: coll, data: d, sort_order: i + 1, published: true }); }); });
      if (!rows.length) return [];
      return sb.from("content_items").insert(rows).then(function (r) { chk(r); return getSetting("managed"); }).then(function (m) { var list = Array.isArray(m) ? m : []; done.forEach(function (c) { if (list.indexOf(c) < 0) list.push(c); }); managedCache = list; return setSetting("managed", list); }).then(function () { return done; });
    });
  }
  function settingsView(el) {
    el.innerHTML = '<div class="empty"><div class="spinner dark" style="margin:auto"></div></div>';
    var t0 = performance.now();
    Promise.all([
      sb.from("site_settings").select("key", { count: "exact", head: true }).then(function (r) { return { ok: !r.error, ms: Math.round(performance.now() - t0), err: r.error }; }, function (e) { return { ok: false, err: e }; }),
      sb.rpc("storage_stats").then(function (r) { return r.error ? { _err: schemaHint(r.error) } : r.data; }),
      getSetting("general").catch(function () { return null; }),
      sb.from("media").select("kind,size_bytes").then(function (r) { return r.data || []; }),
      Store.all().catch(function () { return []; }),
      sb.auth.getUser()
    ]).then(function (r) {
      var conn = r[0], st = r[1], gen = r[2] && typeof r[2] === "object" ? r[2] : {}, media = r[3], items = r[4], user = r[5] && r[5].data && r[5].data.user;
      var storQ = (Number(gen.storage_quota_mb) || 1024) * 1048576, dbQ = (Number(gen.db_quota_mb) || 500) * 1048576;
      var cnt = { image: 0, document: 0, video: 0 }; media.forEach(function (m) { cnt[m.kind] = (cnt[m.kind] || 0) + 1; });
      var vids = items.filter(function (i) { return i.collection === "gallery" && i.data && i.data.type !== "image"; }).length;
      var html = '<div class="card"><div class="row between"><h2>Backend connection</h2><span class="status-pill"><i class="dot ' + (conn.ok ? "ok" : "bad") + '"></i>' + (conn.ok ? "Connected · " + conn.ms + " ms" : "Not connected") + "</span></div><p class=\"hint\" style=\"margin-top:6px\">" + esc(C.supabaseUrl) + "</p>" + (conn.ok ? "" : '<div class="notice bad" style="margin-top:10px">' + esc(schemaHint(conn.err)) + "</div>") + "</div>";
      if (st._err) html += '<div class="notice bad">' + esc(st._err) + "</div>";
      else {
        var sp = Math.min(100, st.storage_bytes / storQ * 100), dp = Math.min(100, st.db_bytes / dbQ * 100);
        html += '<div class="grid g2"><div class="card"><h2>Storage (images, PDFs, videos)</h2><div class="bar' + (sp > 85 ? " hot" : "") + '"><i style="width:' + sp.toFixed(1) + '%"></i></div><div class="row between"><strong>' + bytes(st.storage_bytes) + " used</strong><span class=\"hint\">of " + bytes(storQ) + "</span></div><p class=\"hint\">Remaining <strong>" + bytes(Math.max(0, storQ - st.storage_bytes)) + "</strong> · " + sp.toFixed(1) + "% used · " + st.object_count + " stored file(s)</p></div>" +
          '<div class="card"><h2>Database</h2><div class="bar' + (dp > 85 ? " hot" : "") + '"><i style="width:' + dp.toFixed(1) + '%"></i></div><div class="row between"><strong>' + bytes(st.db_bytes) + " used</strong><span class=\"hint\">of " + bytes(dbQ) + "</span></div><p class=\"hint\">Remaining <strong>" + bytes(Math.max(0, dbQ - st.db_bytes)) + "</strong> · " + dp.toFixed(1) + "% used</p></div></div>";
      }
      html += '<div class="grid g4">' + statCard("Images", cnt.image, bytes(media.filter(function (m) { return m.kind === "image"; }).reduce(function (s, m) { return s + m.size_bytes; }, 0))) + statCard("Documents", cnt.document, "PDF files") + statCard("Uploaded videos", cnt.video, "MP4 / WebM") + statCard("Managed videos", vids, "YouTube + uploaded") + "</div>";
      html += '<form class="card form-grid" data-quota novalidate><div class="full"><h2>Storage limits</h2><p class="hint">Used only to draw the bars above. Set them to your Supabase plan (Free plan: 1024 MB storage, 500 MB database).</p></div>' + fieldHtml({ k: "storage_quota_mb", label: "Storage limit (MB)", type: "number" }, gen.storage_quota_mb || 1024) + fieldHtml({ k: "db_quota_mb", label: "Database limit (MB)", type: "number" }, gen.db_quota_mb || 500) + '<div class="full"><button class="btn gold" type="submit">Save limits</button></div></form>';
      html += '<div class="card"><h2>Website content</h2><p class="hint">First time? Copy the website\'s built-in banners, courses, software, gallery and hiring partners into the database so you can edit them. Only empty sections are filled; nothing you created is overwritten.</p><div class="row" style="margin-top:12px"><button class="btn line" data-import>' + ic("download") + ' Import website defaults</button></div></div>';
      html += '<div class="grid g2"><form class="card" data-pw novalidate style="display:grid;gap:12px"><h2>Account</h2><p class="hint">Signed in as <strong>' + esc((user && user.email) || (me && me.email) || "") + "</strong></p>" + fieldHtml({ k: "pw", label: "New password", type: "text" }, "").replace('type="text"', 'type="password" autocomplete="new-password"') + '<div><button class="btn line" type="submit">Change password</button></div></form>' +
        '<div class="card" data-mfa style="display:grid;gap:12px;align-content:start"><h2>Two-factor authentication</h2><p class="hint" data-mfa-status>Checking…</p><div data-mfa-body></div></div>' +
        '<div class="card" style="display:grid;gap:12px;align-content:start"><h2>Session</h2><p class="hint">Sessions refresh automatically. Sign out on shared devices.</p><div><button class="btn danger" data-logout>' + ic("out") + " Log out</button></div></div></div>";
      el.innerHTML = html;
      $("[data-quota]", el).addEventListener("submit", function (e) {
        e.preventDefault(); var f = e.target, s = Number($('[data-f="storage_quota_mb"]', f).value), d = Number($('[data-f="db_quota_mb"]', f).value);
        if (!(s > 0) || !(d > 0)) return toast("Enter limits greater than zero.", "bad");
        setSetting("general", Object.assign({}, gen, { storage_quota_mb: s, db_quota_mb: d })).then(function () { toast("Limits saved"); settingsView(el); }, function (er) { toast(errText(er), "bad"); });
      });
      $("[data-import]", el).addEventListener("click", function (e) { var b = e.currentTarget; b.disabled = true; importDefaults().then(function (done) { toast(done.length ? "Imported: " + done.join(", ") : "Nothing to import. Your sections already have content."); }, function (er) { toast(errText(er), "bad"); }).then(function () { b.disabled = false; }); });
      $("[data-pw]", el).addEventListener("submit", function (e) {
        e.preventDefault(); var pw = $('[data-f="pw"]', e.target).value;
        if (pw.length < 12) return toast("Use at least 12 characters.", "bad");
        sb.auth.updateUser({ password: pw }).then(function (r) { if (r.error) return toast(errText(r.error), "bad"); toast("Password changed"); e.target.reset(); });
      });
      $("[data-logout]", el).addEventListener("click", logout);
      mfaCard(el);
    });
  }

  /* ---------------------------------------------------------------- shell, auth, router */
  var VIEWS = {
    dashboard: ["Dashboard", dashboardView], text: ["Website text & taglines", textView], contact: ["Contact & social", contactView], brochure: ["Brochure", brochureView],
    banners: [COLS.banners.heading, collectionView(COLS.banners)], courses: [COLS.courses.heading, collectionView(COLS.courses)], software: [COLS.software.heading, collectionView(COLS.software)],
    simulators: [COLS.simulators.heading, collectionView(COLS.simulators)], hiring: [COLS.hiring.heading, collectionView(COLS.hiring)], testimonials: [COLS.testimonials.heading, collectionView(COLS.testimonials)],
    articles: [COLS.articles.heading, collectionView(COLS.articles)], announcements: [COLS.announcements.heading, collectionView(COLS.announcements)],
    media: ["Images & files", mediaView], photos: [COLS.photos.heading, collectionView(COLS.photos)], videos: [COLS.videos.heading, collectionView(COLS.videos)],
    analytics: ["Analytics", analyticsView], enquiries: ["Enquiries", enquiriesView], settings: ["Settings & storage", settingsView]
  };
  var NAV = [["Overview", [["dashboard", "dashboard"]]], ["Website", [["text", "text"], ["contact", "phone"], ["brochure", "file"], ["banners", "image"], ["courses", "book"], ["software", "cpu"], ["simulators", "cpu"], ["hiring", "briefcase"], ["testimonials", "quote"], ["articles", "file"], ["announcements", "mega"]]],
    ["Media", [["media", "image"], ["photos", "image"], ["videos", "video"]]], ["Insights", [["analytics", "chart"], ["enquiries", "mail"]]], ["System", [["settings", "gear"]]]];
  var deferredInstall = null;

  function setupScreen(msg) {
    $("#app").innerHTML = '<div class="auth"><div class="auth-card"><img class="logo" src="../assets/images/skelora-logo-gold-sm.png" alt="SKELORA Institute"><h1>Connect the backend</h1><div class="notice">' + msg + "</div></div></div>";
  }
  function loginView(message) {
    document.title = "Sign in · SKELORA Admin";
    $("#app").innerHTML = '<div class="auth"><form class="auth-card" novalidate><img class="logo" src="../assets/images/skelora-logo-gold-sm.png" alt="SKELORA Institute"><h1>Admin sign in</h1><p class="sub">Only authorised administrators can continue.</p>' + (message ? '<div class="notice bad" role="alert">' + esc(message) + "</div>" : "") +
      '<div class="field"><label for="em">Email</label><input type="email" id="em" autocomplete="username" required></div><div class="field"><label for="pw">Password</label><input type="password" id="pw" autocomplete="current-password" required></div><label class="check"><input type="checkbox" data-show> Show password</label>' +
      '<button class="btn gold" type="submit" style="padding:12px">Sign in</button></form></div>';
    var form = $("form"), em = $("#em"), pw = $("#pw"); em.focus();
    $("[data-show]").addEventListener("change", function (e) { pw.type = e.target.checked ? "text" : "password"; });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var btn = $("button[type=submit]", form);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim()) || !pw.value) return loginView("Enter your email and password.");
      btn.disabled = true; btn.textContent = "Signing in…";
      sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }).then(function (r) {
        if (r.error) throw r.error; return verifyAdmin();
      }).catch(function (err) { var m = errText(err); loginView(/invalid login|credentials/i.test(m) ? "Incorrect email or password." : /rate|too many/i.test(m) ? "Too many attempts. Please wait a minute and try again." : m); });
    });
  }
  /* two-factor (TOTP) step: required whenever the account has a verified authenticator factor */
  function mfaStep() {
    return sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (r) {
      var d = r && r.data;
      if (!d || d.nextLevel !== "aal2" || d.currentLevel === "aal2") return true;
      return sb.auth.mfa.listFactors().then(function (f) {
        var fac = ((f.data && f.data.totp) || []).filter(function (x) { return x.status === "verified"; })[0];
        if (!fac) return true;
        return new Promise(function (resolve) {
          document.title = "Verification · SKELORA Admin";
          $("#app").innerHTML = '<div class="auth"><form class="auth-card" novalidate><img class="logo" src="../assets/images/skelora-logo-gold-sm.png" alt="SKELORA Institute"><h1>Two-factor verification</h1><p class="sub">Enter the 6-digit code from your authenticator app.</p><div class="notice bad" role="alert" data-mfa-err hidden></div><div class="field"><label for="otp">Code</label><input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" required></div><button class="btn gold" type="submit" style="padding:12px">Verify</button><button class="btn ghost-light sm" type="button" data-mfa-cancel>Cancel</button></form></div>';
          var form = $("form"), otp = $("#otp"), err = $("[data-mfa-err]"); otp.focus();
          $("[data-mfa-cancel]").addEventListener("click", function () { logout(); resolve(false); });
          form.addEventListener("submit", function (e) {
            e.preventDefault(); var code = otp.value.replace(/\s/g, "");
            if (!/^[0-9]{6}$/.test(code)) { err.textContent = "Enter the 6-digit code."; err.hidden = false; return; }
            sb.auth.mfa.challengeAndVerify({ factorId: fac.id, code: code }).then(function (v) {
              if (v.error) { err.textContent = "That code is not valid. Try the newest code."; err.hidden = false; otp.value = ""; otp.focus(); return; }
              resolve(true);
            });
          });
        });
      });
    });
  }
  function verifyAdmin() { return mfaStep().then(function (ok) { return ok ? verifyAdminInner() : null; }); }
  function verifyAdminInner() {
    return sb.auth.getUser().then(function (u) {
      me = u && u.data && u.data.user;
      return sb.rpc("is_admin");
    }).then(function (r) {
      if (r.error) throw r.error;
      if (r.data !== true) { return sb.auth.signOut().then(function () { loginView("This account is not an administrator of the website."); }); }
      try { localStorage.setItem("skelora_admin", "1"); } catch (e) { /* ignore */ }
      shell();
    });
  }
  /* Account > two-factor: enrol an authenticator app (TOTP) */
  function mfaCard(el) {
    var st = $("[data-mfa-status]", el), body = $("[data-mfa-body]", el);
    if (!st || !sb.auth.mfa) return;
    sb.auth.mfa.listFactors().then(function (f) {
      var ok = ((f.data && f.data.totp) || []).filter(function (x) { return x.status === "verified"; })[0];
      if (ok) { st.textContent = "Enabled. A code from your authenticator app is required at every sign in."; return; }
      st.textContent = "Not enabled. Add an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) so a stolen password alone cannot open the admin.";
      body.innerHTML = '<button class="btn line" type="button" data-mfa-start>Set up two-factor</button>';
      $("[data-mfa-start]", body).addEventListener("click", function () {
        sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "SKELORA admin " + Date.now() }).then(function (r) {
          if (r.error) return toast(errText(r.error), "bad");
          var d = r.data, qr = String((d.totp && d.totp.qr_code) || "");
          body.innerHTML = '<p class="hint">1. Scan this QR code in your authenticator app (or type the key). 2. Enter the 6-digit code to finish.</p>' +
            (/^data:image\/svg\+xml/i.test(qr) ? '<img alt="Authenticator QR code" style="width:180px;background:#fff;padding:8px;border-radius:10px" src="' + esc(qr) + '">' : "") +
            '<p class="hint" style="overflow-wrap:anywhere">Key: <code>' + esc((d.totp && d.totp.secret) || "") + '</code></p><div class="field"><label for="otp2">6-digit code</label><input id="otp2" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div><div><button class="btn gold" type="button" data-mfa-verify>Turn on</button></div>';
          $("[data-mfa-verify]", body).addEventListener("click", function () {
            var code = $("#otp2", body).value.replace(/\s/g, "");
            if (!/^[0-9]{6}$/.test(code)) return toast("Enter the 6-digit code.", "bad");
            sb.auth.mfa.challengeAndVerify({ factorId: d.id, code: code }).then(function (v) {
              if (v.error) return toast("That code is not valid.", "bad");
              toast("Two-factor is on"); st.textContent = "Enabled. A code from your authenticator app is required at every sign in."; body.innerHTML = "";
            });
          });
        });
      });
    });
  }
  function logout() {
    try { localStorage.removeItem("skelora_admin"); } catch (e) { /* ignore */ }
    return sb.auth.signOut().then(function () { anCache = null; managedCache = null; loginView(); });
  }
  function shell() {
    var nav = NAV.map(function (g) {
      return '<div class="nav-group"><h3>' + esc(g[0]) + '</h3><nav class="nav">' + g[1].map(function (n) { return '<a href="#/' + n[0] + '" data-r="' + n[0] + '">' + ic(n[1]) + "<span>" + esc(VIEWS[n[0]][0]) + "</span></a>"; }).join("") + "</nav></div>";
    }).join("");
    $("#app").innerHTML = '<div class="shell" id="shell"><aside class="side" id="side"><a class="brand" href="#/dashboard"><img src="../assets/images/skelora-logo-gold-sm.png" alt="SKELORA Admin"></a>' + nav +
      '<div class="side-foot"><div class="install-card" data-install hidden><strong>Install this app</strong><span data-install-text>Add SKELORA Admin to your device for quick access.</span><button class="btn gold sm" data-do-install hidden>Install app</button></div><a class="btn ghost-light sm" href="../index.html" target="_blank" rel="noopener">' + ic("ext") + ' View website</a><div class="who">' + esc((me && me.email) || "") + '</div><button class="btn ghost-light sm" data-logout>' + ic("out") + " Log out</button><p class=\"credit\">Designed and developed by Dot Ecosystem</p></div></aside>" +
      '<div class="main"><header class="topbar"><button class="icon-btn menu-btn" data-menu aria-label="Open menu">' + ic("menu") + '</button><h1 id="title"></h1><span class="status-pill" title="Connected to Supabase"><i class="dot ok"></i><span class="t">Connected</span></span></header><main class="view" id="view" tabindex="-1"></main></div></div>';
    var sh = $("#shell");
    function closeMenu() { sh.classList.remove("open"); var s = $(".scrim"); if (s) s.remove(); }
    $("[data-menu]").addEventListener("click", function () { sh.classList.add("open"); var s = document.createElement("div"); s.className = "scrim"; s.addEventListener("click", closeMenu); sh.appendChild(s); });
    $("#side").addEventListener("click", function (e) { if (e.target.closest("a[data-r]")) closeMenu(); });
    $$("[data-logout]").forEach(function (b) { b.addEventListener("click", logout); });
    setupInstall(); renderRoute();
  }
  function setupInstall() {
    var box = $("[data-install]"), btn = $("[data-do-install]"), txt = $("[data-install-text]"); if (!box) return;
    var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) return;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (deferredInstall) { box.hidden = false; btn.hidden = false; }
    else if (ios) { box.hidden = false; txt.textContent = "On iPhone/iPad: tap Share, then 'Add to Home Screen'."; }
    btn.addEventListener("click", function () { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; box.hidden = true; }); });
  }
  function renderRoute() {
    var key = (location.hash || "").replace(/^#\/?/, "").split("?")[0] || "dashboard";
    if (!VIEWS[key]) key = "dashboard";
    route = key;
    var v = VIEWS[key], el = $("#view"); if (!el) return;
    var fresh = el.cloneNode(false); fresh.id = "view"; el.parentNode.replaceChild(fresh, el); el = fresh;   /* drops old listeners */
    $("#title").textContent = v[0]; document.title = v[0] + " · SKELORA Admin";
    $$("#side a[data-r]").forEach(function (a) { if (a.getAttribute("data-r") === key) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    window.scrollTo(0, 0);
    try { v[1](el); } catch (e) { el.innerHTML = '<div class="notice bad">' + esc(errText(e)) + "</div>"; }
  }

  function boot() {
    window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; var b = $("[data-install]"); if (b) { b.hidden = false; var x = $("[data-do-install]"); if (x) x.hidden = false; } });
    window.addEventListener("appinstalled", function () { deferredInstall = null; var b = $("[data-install]"); if (b) b.hidden = true; });
    window.addEventListener("offline", function () { toast("You are offline. Changes cannot be saved until you reconnect.", "bad", 6000); });
    window.addEventListener("online", function () { toast("Back online."); });
    window.addEventListener("hashchange", function () { if ($("#view")) renderRoute(); });
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () { /* optional */ });
    if (!C.supabaseKey || !/^https:\/\//.test(C.supabaseUrl || "")) return setupScreen('Add your Supabase <b>publishable (anon) key</b> to <code>js/services/config.js</code>, then reload this page. Never use a service_role / secret key. Then run <code>supabase/schema.sql</code> in the Supabase SQL editor.');
    if (!window.supabase || !window.supabase.createClient) return setupScreen("The Supabase library could not be loaded. Check that <code>admin/vendor/supabase.js</code> was uploaded.");
    sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "skelora-admin-auth" } });
    /* idle timeout: sign out after 30 minutes without interaction */
    (function () { var T = 30 * 60 * 1000, last = Date.now();
      ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (n) { window.addEventListener(n, function () { last = Date.now(); }, { passive: true }); });
      setInterval(function () { if (Date.now() - last > T && !$(".auth")) { try { localStorage.removeItem("skelora_admin"); } catch (e) { /* ignore */ } sb.auth.signOut(); } }, 30000); })();
    sb.auth.onAuthStateChange(function (ev) { if (ev === "SIGNED_OUT" && !$(".auth")) loginView("You have been signed out."); });
    sb.auth.getSession().then(function (r) {
      if (r && r.data && r.data.session) return verifyAdmin().catch(function (e) { loginView(schemaHint(e)); });
      loginView();
    }, function () { loginView(); });
  }

  boot();
})();
