/* ==========================================================================
   SKELORA - About page logo intro (about-intro.js)
   1. "SKELORA" falls from the top and lands in the middle (with a ground shadow).
   2. The circled S mark drops in beside it.
   3. A small "INSTITUTE" fades in underneath, then the page content is released.
   4. While scrolling, the whole logo travels to the header logo position,
      driven by scroll position (so it follows the scroll speed), and hands over to
      the real header logo once it arrives.
   Only runs on the About route; destroy() restores everything when leaving.
   ========================================================================== */
(function () {
  "use strict";
  var SK = (window.SK = window.SK || {});
  var RATIO = 1400 / 320;          /* logo canvas aspect (see assets/brand/*.png) */
  var INTRO_MS = 3300;
  var state = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function destroy() {
    if (!state) return;
    cancelAnimationFrame(state.raf);
    clearTimeout(state.timer);
    window.removeEventListener("scroll", state.onScroll);
    window.removeEventListener("resize", state.onResize);
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (t) { window.removeEventListener(t, state.skip, true); });
    document.documentElement.classList.remove("about-lock");
    document.body.classList.remove("about-on", "about-docked");
    state = null;
  }

  function init(root) {
    destroy();
    var lock = root.querySelector("[data-about-lockup]"), ph = root.querySelector("[data-about-ph]"), stage = root.querySelector("[data-about-stage]");
    if (!lock || !ph || !stage) return;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var body = document.body, html = document.documentElement;
    var s = state = { cur: 0, target: 0, raf: 0, timer: 0, W0: 0, x0: 0, y0: 0, done: false };

    body.classList.add("about-on");
    if (!reduced) { lock.classList.add("play"); html.classList.add("about-lock"); }

    function finishIntro() {
      if (s.done) return;
      s.done = true;
      lock.classList.remove("play");
      stage.classList.add("is-done");
      html.classList.remove("about-lock");
      ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (t) { window.removeEventListener(t, s.skip, true); });
    }
    s.skip = function (e) {
      /* any attempt to scroll or press a key skips the intro (it never blocks the visitor) */
      if (e.type === "keydown" && ["ArrowDown", "PageDown", " ", "End", "Enter"].indexOf(e.key) === -1) return;
      finishIntro();
    };
    if (reduced) finishIntro();
    else {
      ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (t) { window.addEventListener(t, s.skip, true); });
      s.timer = setTimeout(finishIntro, INTRO_MS);
    }

    function measure() {
      var vw = window.innerWidth;
      s.W0 = Math.min(vw * 0.84, 880);
      var h0 = s.W0 / RATIO;
      lock.style.width = s.W0 + "px"; lock.style.height = h0 + "px";
      ph.style.width = s.W0 + "px"; ph.style.height = h0 + "px";
      var r = ph.getBoundingClientRect();
      s.x0 = r.left; s.y0 = r.top + window.scrollY;
      s.range = Math.max(240, window.innerHeight * 0.6);
    }

    function frame() {
      var brand = document.querySelector(".site-header .brand .logo");
      if (window.scrollY < 1) { var r0 = ph.getBoundingClientRect(); s.x0 = r0.left; s.y0 = r0.top; }
      s.target = clamp(window.scrollY / s.range, 0, 1);
      s.cur = reduced ? s.target : (Math.abs(s.target - s.cur) < 0.0008 ? s.target : s.cur + (s.target - s.cur) * 0.2);
      var p = s.cur;
      /* target = the real header logo */
      var b = brand ? brand.getBoundingClientRect() : { left: 24, top: 20, width: 190 };
      var sT = b.width / s.W0;
      var x = s.x0 + (b.left - s.x0) * p;
      var y = (s.y0 - 0) + ((b.top) - s.y0) * p;
      var sc = 1 + (sT - 1) * p;
      lock.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) scale(" + sc.toFixed(4) + ")";
      lock.style.setProperty("--p", p.toFixed(3)); stage.style.setProperty("--p", p.toFixed(3));
      var docked = p > 0.995;
      lock.classList.toggle("is-hidden", docked);
      body.classList.toggle("about-docked", docked);
      if (Math.abs(s.target - s.cur) > 0.0008) s.raf = requestAnimationFrame(frame);
    }
    s.onScroll = function () { cancelAnimationFrame(s.raf); s.raf = requestAnimationFrame(frame); };
    s.onResize = function () { measure(); s.onScroll(); };
    measure();
    window.addEventListener("scroll", s.onScroll, { passive: true });
    window.addEventListener("resize", s.onResize);
    s.raf = requestAnimationFrame(frame);
    var cue = root.querySelector("[data-about-cue]");
    if (cue) cue.addEventListener("click", function (e) { e.preventDefault(); finishIntro(); window.scrollTo({ top: window.innerHeight * 0.9, behavior: reduced ? "auto" : "smooth" }); });
  }

  SK.about = { init: init, destroy: destroy };
})();
