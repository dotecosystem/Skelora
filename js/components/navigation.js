/* ==========================================================================
   SKELORA — navigation behaviour (navigation.js)
   Sticky header state, programmes mega menu, mobile drawer (native <dialog>),
   theme toggle and active-link marking. Port of shell.tsx + theme-toggle.tsx.
   ========================================================================== */
(function () {
  "use strict";
  var SK = (window.SK = window.SK || {});

  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) { /* storage blocked */ }
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
    });
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#1F2A44" : "#1F2A44");
  }

  function init() {
    var header = document.querySelector(".site-header");
    if (!header) return;

    /* scrolled state */
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    /* theme */
    setTheme("dark");
    

    /* mega menu */
    var btn = header.querySelector(".nav-mega-btn"), mega = header.querySelector(".mega"), closeTimer = null;
    function setMega(open) {
      if (!btn || !mega) return;
      mega.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      header.classList.toggle("mega-open", open);
    }
    if (btn && mega) {
      btn.addEventListener("click", function () { setMega(mega.hidden); });
      btn.addEventListener("mouseenter", function () { clearTimeout(closeTimer); if (window.matchMedia("(hover: hover)").matches) setMega(true); });
      header.addEventListener("mouseleave", function () { closeTimer = setTimeout(function () { setMega(false); }, 160); });
      header.addEventListener("mouseenter", function () { clearTimeout(closeTimer); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !mega.hidden) { setMega(false); btn.focus(); } });
      document.addEventListener("mousedown", function (e) { if (!mega.hidden && !header.contains(e.target)) setMega(false); });
      mega.addEventListener("click", function (e) { if (e.target.closest("a")) setMega(false); });
    }

    /* mobile drawer */
    var dlg = document.querySelector(".mobile-menu");
    if (dlg) {
      var open = function () {
        if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
        document.documentElement.classList.add("no-scroll");
      };
      var close = function () {
        if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open");
        document.documentElement.classList.remove("no-scroll");
      };
      document.querySelectorAll("[data-mobile-open]").forEach(function (b) { b.addEventListener("click", open); });
      dlg.addEventListener("click", function (e) {
        if (e.target.closest("[data-mobile-close]") || e.target.closest("a") || e.target === dlg) close();
      });
      dlg.addEventListener("close", function () { document.documentElement.classList.remove("no-scroll"); });
      window.addEventListener("resize", function () { if (window.innerWidth > 1120 && dlg.open) close(); });
    }
  }

  /* active link: called on every route change (the header is rendered once) */
  function setActive(page) {
    var header = document.querySelector(".site-header");
    if (!header) return;
    header.querySelectorAll(".nav-active").forEach(function (l) { l.classList.remove("nav-active"); l.removeAttribute("aria-current"); });
    var map = { home: "home", about: "about", certifications: "certifications", facilities: "facilities", gallery: "gallery", blog: "blog", article: "blog", testimonials: "testimonials", contact: "contact" };
    var key = map[page];
    if (key) {
      var link = header.querySelector('[data-nav="' + key + '"]');
      if (link) { link.classList.add("nav-active"); link.setAttribute("aria-current", "page"); }
    }
    if (["courses", "crash", "category", "programme"].indexOf(page) > -1) {
      var pb = header.querySelector(".nav-mega-btn");
      if (pb) pb.classList.add("nav-active");
    }
  }

  SK.nav = { init: init, setTheme: setTheme, setActive: setActive };
})();
