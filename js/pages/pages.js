/* ==========================================================================
   SKELORA — page renderers (pages.js)
   SK.pages[name](ctx) -> HTML string or Promise<string>. These mirror the React
   components one-to-one (home.tsx, pages.tsx, programme.tsx, admissions.tsx,
   blog.tsx, gallery.tsx, quiz.tsx, enquiry.tsx, privacy.tsx, terms.tsx).
   ========================================================================== */
(function () {
  "use strict";
  var SK = (window.SK = window.SK || {});
  var D = SK.data, A = SK.api, X = SK.ui;
  var esc = X.esc, u = X.u, icon = X.icon, btn = X.btn, textLink = X.textLink;
  var P = (SK.pages = {});

  function sectionHead(label, title, extra) {
    return '<div class="section-head" data-reveal>' + (label ? '<p class="label">' + esc(label) + "</p>" : "") + '<h2 class="h2">' + esc(title) + "</h2>" + (extra || "") + "</div>";
  }
  function checkList(items, cls) {
    return '<ul class="check-list ' + (cls || "") + '">' + items.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
  }
  function pillList(items) {
    return '<ul class="pill-list">' + items.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
  }
  function ccCard(title, text, ic, order, wide) {
    return '<button type="button" class="cc' + (wide ? " cc-wide" : "") + '" data-cc data-reveal style="--d:' + order * 90 + 'ms" aria-pressed="false"><span class="cc-icon">' + icon(ic, 26) + "</span><span class=\"cc-text\"><span class=\"cc-title\">" + esc(title) + '</span><span class="cc-body">' + esc(text) + "</span></span></button>";
  }

  /* ======================= HOME ======================= */
  var painPoints = [
    "A qualification, but little experience of real workplace tasks",
    "Uncertainty about which career path to choose",
    "Applications that do not turn into interviews",
    "Low confidence in interviews and workplace communication",
    "Limited exposure to the software employers expect"
  ];
  var methodIcons = ["cpu", "app-window", "folder-kanban", "user-check", "calendar-clock", "compass"];

  function pillLabel(p) {
    if (p.short) return p.short;
    var n = p.name.replace(/ in Logistics & Supply Chain Management$/, "");
    return n.replace(/^Diploma in /, "");
  }

  function heroTitle() {
    var t = D.siteText.hero_title, hl = D.siteText.hero_highlight, i = hl ? t.indexOf(hl) : -1;
    if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + "<em>" + esc(hl) + "</em>" + esc(t.slice(i + hl.length));
  }

  function carousel(banners) {
    if (!banners.length) return "";
    var n = banners.length;
    var slides = banners.map(function (b, i) {
      var img = b.video ? '<video data-src="' + esc(u(b.video)) + '" poster="' + esc(u(b.src)) + '" muted loop playsinline preload="none" aria-label="' + esc(b.alt) + '"' + (b.fit !== "contain" && b.position ? ' style="object-position:' + esc(b.position) + '"' : "") + "></video>" : X.pic(b.src, b.alt, { w: 1600, h: 1200, sizes: "(min-width: 900px) 70vw, 100vw", eager: i === 0, priority: i === 0, js: i !== 0, style: b.fit !== "contain" && b.position ? "object-position:" + esc(b.position) : "" });
      var inner = b.href ? '<a href="' + esc(/^https?:/.test(b.href) ? b.href : u(b.href)) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + img + "</a>" : img;
      return '<div class="banner-slide' + (i === 0 ? " is-active" : "") + (b.fit === "contain" ? " fit-contain" : "") + '" style="--bg-img:url(' + esc(new URL(u(b.src), location.href).href) + ')" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + " of " + n + '"' + (i === 0 ? "" : ' aria-hidden="true"') + ">" + inner + (b.illustrative ? '<span class="hero-note">Illustrative image</span>' : "") + "</div>";
    }).join("");
    var controls = n > 1 ? '<div class="banner-controls"><div class="banner-dots"><button type="button" class="banner-btn" data-banner-play aria-label="Pause banner rotation">' + icon("pause", 16) + "</button>" +
      banners.map(function (b, i) { return '<button type="button" class="banner-dot" data-banner-dot="' + i + '" aria-label="Show banner ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : "") + "></button>"; }).join("") +
      '</div><div class="banner-arrows"><button type="button" class="banner-btn" data-banner-prev aria-label="Previous banner">' + icon("chevron-left", 20) + '</button><button type="button" class="banner-btn" data-banner-next aria-label="Next banner">' + icon("chevron-right", 20) + "</button></div></div>" : "";
    return '<div class="banner" data-carousel role="region" aria-roledescription="carousel" aria-label="Featured banners"><div class="banner-track">' + slides + "</div>" + controls + "</div>";
  }

  function blogTeaser(items) {
    return '<section class="section"><div class="wrap"><div class="index-head" data-reveal><div><p class="label">Knowledge hub</p><h2 class="h2">From our blog.</h2></div>' + btn(u("blog.html"), "All articles", "line") + "</div>" + whatWeProvide() + articleGrid(items) + "</div></section>";
  }

  P.home = function () {
    return Promise.all([A.getBanners(), A.getGallery(), A.getArticles(3)]).then(function (r) {
      var banners = r[0], gallery = r[1], articles = r[2], c = D.contact;
      var hero = '<section class="hero hero-full" aria-labelledby="hero-title"><div class="hero-media">' + carousel(banners) + '</div>' +
        '<div class="wrap hero-inner"><div class="hero-copy hero-reveal">' +
        '<p class="hero-kicker" data-text="hero_kicker">' + esc(D.siteText.hero_kicker) + "</p>" +
        '<h1 id="hero-title" class="display hero-big">' + heroTitle() + '</h1><div class="hero-rule" aria-hidden="true"></div>' +
        '<p class="lede" data-text="hero_lede">' + esc(D.siteText.hero_lede) + "</p>" +
        '<ul class="mode-row" aria-label="Training modes"><li>' + icon("laptop", 18) + " Online</li><li>" + icon("users", 18) + " Offline</li><li>" + icon("monitor-smartphone", 18) + " Hybrid</li></ul>" +
        '<div class="actions">' + btn(u("enquire.html"), D.siteText.hero_cta, "navy") + btn(u("courses/index.html"), "Explore programmes", "line") + "</div>" +
        '<p class="hero-sub">Or message us on <a href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener noreferrer">' + esc(D.siteText.hero_secondary) + "</a> \u00b7 " + X.brochureLink() + "</p></div></div>" +
        '<div class="hero-badge" aria-hidden="true">' + icon("badge-check", 30) + "<span>3 years<br>interview support</span></div></section>";

      var groups = [
        { id: "logistics", name: "Logistics & Supply Chain Management", img: "assets/covers/logistics.jpg", caption: "Build skills that keep the world moving.", list: D.programmesIn("logistics") },
        { id: "accounting", name: "Accounting & Finance", img: "assets/covers/accounting.jpg", caption: "Bring clarity to the world of business.", list: D.programmesIn("accounting") },
        { id: "office", name: "HR & Office Administration", img: "assets/covers/office.jpg", caption: "Develop the skills behind a workplace.", list: D.programmesIn("office") },
        { id: "crash", name: "Professional Crash Courses", img: "assets/banners/banner-simulator.jpg", caption: "Short, software-focused courses with simulator practice.", list: D.programmes.filter(function (p) { return p.kind === "crash"; }) }
      ];
      var deck = '<section class="section cat-section" aria-label="Programmes"><div class="wrap">' + sectionHead("Programmes", "Choose the path that fits your career.") +
        '<div class="flip-grid">' + groups.map(function (g, i) {
          var id = "flip-" + g.id;
          return '<article class="flip" data-flip data-reveal style="--d:' + i * 90 + 'ms"><div class="flip-inner">' +
            '<button type="button" class="flip-face flip-front" data-flip-open aria-controls="' + id + '" aria-expanded="false" aria-label="' + esc(g.name) + ': show ' + g.list.length + ' courses">' +
            '<span class="flip-img">' + X.pic(g.img, "", { w: 800, h: 600, sizes: "(min-width: 900px) 33vw, 100vw" }) + '</span>' +
            '<span class="flip-info"><span class="flip-num">0' + (i + 1) + '</span><span class="flip-title">' + esc(g.name) + '</span><span class="flip-cap">' + esc(g.caption) + '</span>' +
            '<span class="flip-cta">' + g.list.length + " course" + (g.list.length === 1 ? "" : "s") + '<span class="cta-dot">' + icon("arrow-right", 16) + "</span></span></span></button>" +
            '<div class="flip-face flip-back" id="' + id + '" role="region" aria-label="' + esc(g.name) + ' courses"><div class="flip-back-head"><h3>' + esc(g.name) + '</h3><button type="button" class="flip-close" data-flip-close aria-label="Back to programmes">' + icon("x", 18) + "</button></div>" +
            '<ul class="flip-list">' + g.list.map(function (p) {
              return '<li><a href="' + u("courses/" + p.slug + ".html") + '"><span class="fl-name">' + esc(p.name) + '</span><span class="fl-meta">' + esc(p.duration || "Crash course") + "</span>" + icon("arrow-right", 16) + "</a></li>";
            }).join("") + "</ul></div></div></article>";
        }).join("") + "</div>" +
        '<p class="al-link links-row">' + textLink(u("courses/index.html"), "Full programme catalogue") + textLink(u("find-your-programme.html"), "Find your programme") + "</p></div></section>";

      var why = '<section class="section al-section theme-white" aria-label="Why SKELORA"><div class="wrap al-stack">' +
        '<div class="al-grid al-2"><article class="bt" data-reveal><p class="label">Why SKELORA</p><h2 class="h2">Qualified is not the same as job-ready.</h2>' + checkList(painPoints.map(esc)) + "</article>" +
        '<article class="bt bt-tint" data-reveal style="--d:120ms"><p class="label">The SKELORA way</p><h2 class="h2">How SKELORA closes the gap</h2>' + checkList(D.learningMethod.slice(0, 4).map(function (m) { return esc(m[0]); })) +
        '<div class="actions">' + btn(u("enquire.html"), "Speak with admissions", "navy") + "</div></article></div></div></section>";

      var programmes = '<section class="section band-soft" aria-label="Programmes"><div class="wrap">' + sectionHead("Programmes", "Choose the path that fits your career.") +
        '<div class="division-cards">' + D.categories.map(function (cat, i) {
          var list = D.programmesIn(cat.id);
          return '<a class="division-card" href="' + u(cat.to) + '" data-reveal style="--d:' + i * 100 + 'ms"><div class="dc-top"><span class="dc-num">' + esc(cat.number) + '</span><span class="dc-icon">' + icon(cat.icon, 26) + "</span></div><h3>" + esc(cat.name) + "</h3><p>" + esc(cat.caption) + "</p>" +
            '<ul class="dc-list">' + list.slice(0, 3).map(function (p) { return "<li>" + esc(pillLabel(p)) + "</li>"; }).join("") + '</ul><span class="course-cta">' + list.length + ' programme' + (list.length === 1 ? "" : "s") + '<span class="cta-dot">' + icon("arrow-right", 16) + "</span></span></a>";
        }).join("") + "</div>" +
        '<p class="al-link links-row">' + textLink(u("crash-courses.html"), "Professional crash courses") + textLink(u("courses/index.html"), "Full programme catalogue") + textLink(u("find-your-programme.html"), "Find your programme") + "</p></div></section>";

      var how = '<section class="section"><div class="wrap al-stack"><div class="al-block">' + sectionHead("Choose how you learn", "Online, offline and hybrid training.") +
        '<div class="al-grid al-3">' + ccCard("Online classes", "Join live training online from wherever you are.", "laptop", 0) +
        ccCard("Offline classes", "Live training at our centre in Marthoma Building, TK Road, Thiruvalla.", "users", 1) +
        ccCard("Hybrid classes", "Combine online and offline sessions to fit your schedule.", "monitor-smartphone", 2) + "</div>" +
        ccCard("3 years interview support", "Available with online, offline and hybrid training. This is career support, not a job guarantee.", "badge-check", 3, true) + "</div>" +
        '<div class="al-block">' + sectionHead("How learning works", "Practice first. Then the job.") + '<div class="al-grid al-3">' +
        D.learningMethod.map(function (m, i) { return ccCard(m[0], m[1], methodIcons[i % methodIcons.length], i % 3); }).join("") + "</div>" +
        '<p class="al-link">' + textLink(u("facilities.html"), "Facilities and classes") + "</p></div>" +
        (gallery.length ? '<article class="bt al-full" data-reveal><div class="index-head"><div><p class="label">Gallery</p><h2 class="h2">See SKELORA in action.</h2></div><div class="actions">' + X.youtubeButton() + btn(u("gallery.html"), "View gallery", "line") + "</div></div>" + X.gallerySection(gallery, 8) + "</article>" : "") +
        '<article class="bt bt-tint al-full" data-reveal><span class="bt-icon">' + icon("briefcase", 30) + '</span><p class="label">Internship and placement assistance</p><h2 class="h2">Support that continues after the classroom.</h2>' +
        checkList(["<strong>Internship opportunities.</strong> Explore internships as part of your career journey.", "<strong>Mentoring and career guidance.</strong> Get advice on your next professional step.", "<strong>Three-year interview support.</strong> Continue to receive interview support for three years."]) +
        '<p class="note">This is career support, not a job guarantee.</p></article>' +
        ((D.faculty.length || D.testimonials.length) ? '<div class="al-grid al-3">' + D.faculty.map(function (f) { return '<article class="bt" data-reveal><h3>' + esc(f.name) + '</h3><p class="label">' + esc(f.role) + "</p><p>" + esc(f.bio) + "</p></article>"; }).join("") +
          D.testimonials.slice(0, 3).map(function (t) { return '<article class="bt" data-reveal><blockquote>\u201c' + esc(t.quote) + '\u201d</blockquote><p class="label">' + esc(t.name) + ", " + esc(t.programme) + "</p></article>"; }).join("") + "</div>" : "") +
        (D.achievements.length ? '<article class="bt al-full" data-reveal><h2 class="h2">Student achievements</h2>' + checkList(D.achievements.map(function (a) { return "<strong>" + esc(a.title) + ".</strong> " + esc(a.detail); })) + "</article>" : "") +
        "</div></section>";

      var hire = X.hiringSection();
      var faqSec = '<section class="section faq-section" aria-labelledby="faq-title"><div class="wrap"><article class="bt bt-faq" data-reveal><p class="label">Questions</p><h2 id="faq-title" class="h2">Frequently asked questions.</h2>' + X.faq() + "</article></div></section>";
      return hero + X.proofStrip() + X.partnerStrip() + deck + why + how + (articles.length ? blogTeaser(articles) : "") + hire + X.softwareShowcase() + X.simulatorShowcase() + faqSec + X.contactSection("contact-section");
    });
  };

  /* ======================= ABOUT ======================= */
  P.about = function () {
    var rows = D.divisions.map(function (d, i) {
      return '<div class="division' + (i % 2 ? " flip" : "") + '" data-reveal><div class="division-main"><h3 class="h3">' + esc(d.name) + '</h3><p class="lede">' + esc(d.caption) + "</p></div><div class=\"division-copy\"><p>" + esc(d.intro) + "</p><div>" + textLink(u(d.to), "View programmes") + "</div></div></div>";
    }).join("");
    var stage = '<section class="about-stage" data-about-stage aria-label="About SKELORA Institute"><h1 class="sr-only">SKELORA Institute</h1>' +
      '<div class="about-ph" data-about-ph aria-hidden="true"></div>' +
      '<div class="about-lockup" data-about-lockup aria-hidden="true"><span class="al-shadow"></span>' +
      '<img class="al-layer al-word" src="' + u("assets/brand/logo-word.png") + '" alt="" width="1400" height="320">' +
      '<img class="al-layer al-mark" src="' + u("assets/brand/logo-mark.png") + '" alt="" width="1400" height="320">' +
      '<img class="al-layer al-inst" src="' + u("assets/brand/logo-institute.png") + '" alt="" width="1400" height="320"></div>' +
      '<div class="about-copy"><p class="lede">' + esc(D.siteText.about_lede) + "</p></div>" +
      '<a class="about-cue" href="#/about" data-about-cue aria-label="Scroll to read more">' + icon("chevron-down", 22) + "</a></section>";
    return stage + '<div class="about-rest">' +
      '<section class="section"><div class="wrap split"><h2 class="h2" data-reveal>From learning to career success.</h2><div class="prose" data-reveal><p class="lede">At SKELORA we do not just offer courses. We provide job-oriented, simulator-based training designed to prepare learners for real workplace responsibilities.</p>' +
      "<p>Our training focuses on logistics and supply chain management, accounting and finance, and office administration. Practical learning, hands-on software experience and real-world workflows form the foundation of every programme.</p>" +
      "<p>Through simulator training, projects, mentoring, internship opportunities and career guidance, learners develop industry-relevant skills for the workplace.</p></div></div></section>" +
      '<section class="section band-soft mission"><div class="wrap" data-reveal><p class="label">Our mission</p><h2 class="h2 mission-text">To bridge the gap between education and employment by transforming learners into job-ready professionals.</h2></div></section>' +
      '<section class="section"><div class="wrap"><h2 class="h2 mb-lg" data-reveal>Why learners choose SKELORA</h2><div class="method">' + D.learningMethod.map(function (m, i) { return '<div data-reveal style="--d:' + (i % 3) * 90 + 'ms"><h3>' + esc(m[0]) + "</h3><p>" + esc(m[1]) + "</p></div>"; }).join("") + "</div></div></section>" +
      '<section class="section band-soft"><div class="wrap"><h2 class="h2 mb-lg" data-reveal>Our training areas</h2>' + rows + "</div></section>" + X.ctaBand() + "</div>";
  };

  /* ======================= COURSES ======================= */
  P.courses = function () {
    var filters = [["all", "All programmes"], ["logistics", "Logistics"], ["accounting", "Accounting"], ["office", "Office administration"], ["crash", "Crash courses"]];
    return X.pageHead([{ label: "Programmes" }], "Academic programmes.", "Choose a course to see its full details: modules, duration, eligibility and how to enquire.") +
      '<section class="section"><div class="wrap"><div class="filters" role="group" aria-label="Filter programmes">' + filters.map(function (f, i) { return '<button type="button" class="filter" data-course-filter="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      '<div id="course-results">' + X.courseGrid(D.programmes, 2) + "</div></div></section>" + X.ctaBand();
  };
  P.category = function (ctx) {
    var d = D.divisions.filter(function (x) { return x.id === ctx.category; })[0];
    if (!d) return "";
    var related = d.relatedCrash.map(D.getProgramme).filter(Boolean);
    return X.pageHead([{ label: "Programmes", to: "courses/index.html" }, { label: d.name }], d.name, d.intro) +
      '<section class="section"><div class="wrap"><h2 class="h2 mb-md" data-reveal>Diploma programmes</h2>' + X.courseGrid(D.programmesIn(d.id)) + "</div></section>" +
      '<section class="section band-soft"><div class="wrap split"><div data-reveal><p class="label mb-sm">Where the skills apply</p><h2 class="h2">Career areas</h2></div><div data-reveal>' + checkList(d.careerAreas.map(esc)) +
      '<p class="note">Career areas show where the skills apply. They are not a guarantee of employment.</p></div></div></section>' +
      '<section class="section"><div class="wrap"><h2 class="h2 mb-md" data-reveal>Related short courses</h2>' + X.courseGrid(related) + "</div></section>" + X.ctaBand();
  };
  P.crash = function () {
    return X.pageHead([{ label: "Programmes", to: "courses/index.html" }, { label: "Crash courses" }], "Professional crash courses.", "Short, focused certification programmes in workplace software, documentation and taxation.") +
      '<section class="section"><div class="wrap">' + X.courseGrid(D.programmes.filter(function (p) { return p.kind === "crash"; })) + '<p class="note">Contact SKELORA for programme duration, eligibility and training details.</p></div></section>' + X.ctaBand();
  };

  var outcomes = [
    "Prepare for real workplace responsibilities through practical, job-oriented learning.",
    "Develop industry-relevant skills with hands-on software experience.",
    "Build confidence through simulator exercises and projects guided by trainers.",
    "Take the next career step with mentoring and career guidance."
  ];
  P.programme = function (ctx) {
    var p = D.getProgramme(ctx.slug);
    if (!p) return notFound();
    var division = D.divisionFor(p), c = D.contact;
    var crumbs = division && p.kind === "diploma"
      ? [{ label: "Programmes", to: "courses/index.html" }, { label: division.name, to: division.to }, { label: p.short || p.name }]
      : [{ label: "Programmes", to: "courses/index.html" }, { label: "Crash courses", to: "crash-courses.html" }, { label: p.name }];
    var related = D.programmes.filter(function (x) { return x.slug !== p.slug && x.kind === p.kind && x.area === p.area; }).slice(0, 4);
    var career = division ? division.careerAreas : ["Business analysis and reporting", "Data handling in office and finance roles", "Workplace productivity and decision support"];
    var kindLabel = p.kind === "diploma" ? "Diploma programme" : "Professional crash course";
    var enq = X.enquireUrl({ course: p.enquiryCourse, programme: p.name });
    document.title = p.name + " | SKELORA";
    var glance = [["clock", "Duration", p.duration || "Confirmed on enquiry"], ["graduation-cap", "Eligibility", p.eligibility || "Confirmed on enquiry"], ["monitor-smartphone", "Training mode", "Online, offline or hybrid"], ["layers", "Programme type", kindLabel]];
    return X.pageHead(crumbs, p.name, kindLabel + (division ? " in " + division.name : "") + ". Practical, simulator-based training designed to prepare learners for real workplace responsibilities.") +
      '<div class="glance-bar"><div class="wrap"><dl class="glance">' + glance.map(function (g) { return "<div>" + icon(g[0], 22) + "<dt>" + g[1] + "</dt><dd>" + esc(g[2]) + "</dd></div>"; }).join("") + "</dl></div></div>" +
      '<section class="section section-tight"><div class="wrap detail-layout"><div>' + X.courseCover(p, true) +
      '<div class="detail-section"><h2>Programme introduction</h2><div class="prose">' + (p.description ? p.description.split(/\n{2,}/).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") : "") + '<p>' + esc(p.name) + (p.short ? " (" + esc(p.short) + ")" : "") + " is part of SKELORA\u2019s " + esc(division ? division.name.toLowerCase() : "professional skills") + " training. The programme combines practical learning, hands-on software experience and real-world workflows, so that learners move from knowledge to workplace capability.</p><p>Training is led by expert trainers with individual attention, and is available as online, offline or hybrid live sessions.</p></div></div>" +
      '<div class="detail-section"><h2>Curriculum and modules</h2>' + (p.modules.length ? checkList(p.modules.map(esc)) : '<div class="prose"><p>The module-by-module syllabus for this programme is shared by the admissions team, so that you receive the current version for your intake.</p></div><div>' + btn(enq, "Request the syllabus", "line") + "</div>") + "</div>" +
      '<div class="detail-section"><h2>Software covered</h2>' + (p.software.length ? pillList(p.software.map(esc)) : '<div class="prose"><p>Hands-on software experience is part of professional training at SKELORA. The specific tools used in this programme are confirmed on enquiry.</p></div>') + "</div>" +
      (p.features && p.features.length ? '<div class="detail-section"><h2>Programme features</h2>' + checkList(p.features.map(esc)) + "</div>" : "") +
      '<div class="detail-section"><h2>Practical training</h2>' + checkList(D.learningMethod.slice(0, 4).map(function (m) { return "<strong>" + esc(m[0]) + ".</strong> " + esc(m[1]); })) + "</div>" +
      '<div class="detail-section"><h2>Learning outcomes</h2>' + checkList(outcomes.map(esc)) + "</div>" +
      '<div class="detail-section"><h2>Career opportunities</h2><p class="prose">This programme builds skills used in these career areas:</p>' + pillList(career.map(esc)) + '<p class="note">Career areas show where the skills apply. They are not a guarantee of employment.</p></div>' +
      '<div class="detail-section"><h2>Internship and placement assistance</h2>' + checkList(["Internship opportunities as part of your career journey.", "Mentoring and career guidance for your next step.", "Three-year interview support."]) + '<p class="note">SKELORA provides interview and career support. It does not promise a job.</p></div></div>' +
      '<aside class="aside-card" aria-label="Enquire about this programme"><h2>Interested in this programme?</h2><p>Speak with admissions about eligibility, schedules, certification availability and how to apply.</p>' +
      btn(enq, "Enquire now", "navy") + X.brochureButton("line") + '<a class="text-link" href="tel:+91' + esc(c.phone) + '">Call ' + esc(c.phone) + '</a><a class="text-link" href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener noreferrer">WhatsApp admissions</a></aside></div></section>' +
      (related.length ? '<section class="section section-tight band-soft"><div class="wrap"><h2 class="h3 mb-md">Related programmes</h2><ul class="division-list">' + related.map(function (r) {
        return '<li><a href="' + u("courses/" + r.slug + ".html") + '"><span class="li-name">' + esc(r.name) + '</span><span class="li-meta">' + esc(r.duration || "Short course") + " " + icon("arrow-right", 14) + "</span></a></li>";
      }).join("") + "</ul><p>" + textLink(u("courses/index.html"), "View the full programme catalogue") + "</p></div></section>" : "") +
      X.ctaBand("Begin " + (p.short || "your programme") + " with SKELORA.");
  };

  /* ======================= INSTITUTE PAGES ======================= */
  P.certifications = function () {
    return X.pageHead([{ label: "Certifications" }], "Certifications.", "Our certifications are from globally recognised organisations that validate your skills and enhance your career prospects.") +
      '<section class="section cert-hero"><div class="wrap cert-showcase"><div>' + X.certSpecimen() + '</div><div data-reveal><p class="label">Your credential</p><h2 class="h2">A certificate you will be proud to show.</h2><p class="lede">Training at SKELORA is built around recognised certification pathways, so your skills are backed by a credential employers know.</p>' + checkList(["Industry and globally recognised certifications", "Career focused and skill enriching", "Future ready"]) + '</div></div></section>' +
      '<section class="section"><div class="wrap"><p class="label" data-reveal>Certification pathways</p>' + X.certGrid() + '<p class="note">These organisations appear in SKELORA\u2019s certification materials. Not every organisation provides certification for every programme, so please enquire about the certification available with your chosen programme.</p></div></section>' +
      '<section class="section band-soft"><div class="wrap split"><h2 class="h2" data-reveal>Recognition that supports your career.</h2><div data-reveal>' + checkList(["Industry and globally recognised certifications", "Industry accepted", "Career focused", "Skill enriching", "Future ready"]) + "</div></div></section>" + X.ctaBand();
  };
  P.facilities = function () {
    var imgs = D.facilityImages;
    return X.pageHead([{ label: "Facilities" }], "Facilities and classes.", "Where and how you learn at SKELORA.") +
      '<section class="section"><div class="wrap"><div class="method mb-xl"><div data-reveal><h2>Offline classes</h2><p>Attend live training at our centre in Marthoma Building, TK Road, Thiruvalla.</p></div><div data-reveal style="--d:90ms"><h2>Online classes</h2><p>Join live training online from wherever you are.</p></div><div data-reveal style="--d:180ms"><h2>Hybrid classes</h2><p>Combine online and offline sessions to fit your schedule.</p></div></div>' +
      (imgs.length ? '<div class="facility-gallery">' + imgs.map(function (f) { return '<figure data-reveal>' + X.pic(f.src, f.alt, { w: 1200, h: 800, sizes: "(min-width: 900px) 33vw, 100vw" }) + '<figcaption>' + esc(f.caption) + "</figcaption></figure>"; }).join("") + "</div>"
        : X.pending("Campus photographs are being prepared.", "We publish only photographs of the real SKELORA learning environment. Until they are ready, contact the team to arrange a visit and see the classrooms in person.", '<div class="actions">' + btn(u("contact.html"), "Plan a visit", "navy") + "</div>")) + "</div></section>" + X.ctaBand();
  };
  P.testimonials = function () {
    var t = D.testimonials;
    return X.pageHead([{ label: "Testimonials" }], "Trainee testimonials.", "The people behind the progress.") +
      '<section class="section"><div class="wrap stack-lg">' +
      (t.length ? '<div class="card-grid">' + t.map(function (x) { return '<div class="quote-card" data-reveal><blockquote>\u201c' + esc(x.quote) + "\u201d</blockquote><footer>" + esc(x.name) + (x.programme ? ", " + esc(x.programme) : "") + "</footer></div>"; }).join("") + "</div>"
        : X.pending("Verified trainee stories will be shared here.", "We publish testimonials only with the trainee\u2019s consent and confirmation of their words.")) +
      (!D.faculty.length && D.trainees.length ? '<div data-reveal><h2 class="h3 mb-sm">Trainees named in SKELORA\u2019s materials</h2>' + pillList(D.trainees.map(esc)) + '<p class="note">Names only. Their stories will be added once verified.</p></div>' : "") +
      "</div></section>" + X.ctaBand();
  };
  P.contact = function () {
    return X.pageHead([{ label: "Contact" }], "Contact SKELORA.", "Talk to the team about programmes, admissions and visiting the centre.") +
      X.contactSection("contact-page") + '<section class="section section-tight"><div class="wrap">' + X.brochureButton("navy") + "</div></section>";
  };
  P.enquire = function () {
    var q = SK.route.query;
    var course = (q.get("course") || "").slice(0, 120), programme = (q.get("programme") || "").slice(0, 160);
    return X.pageHead([{ label: "Admissions" }], "Apply for admission.", "Take the first step. We will help you find the right programme and training mode.") +
      '<section class="section"><div class="wrap enquiry-layout">' + X.enquiryAside() + '<div data-reveal>' + X.enquiryForm({ course: course, programme: programme, idPrefix: "enq" }) + "</div></div></section>";
  };
  P.admissions = function () {
    var fees = D.feeInfo;
    return X.pageHead([{ label: "Admissions" }], D.siteText.admissions_title, D.siteText.admissions_lede, ["admissions_title", "admissions_lede"]) +
      '<section class="section"><div class="wrap split"><h2 class="h2" data-reveal>How admission works</h2><ol class="steps">' + D.admissionSteps.map(function (s, i) {
        return '<li data-reveal style="--d:' + i * 70 + 'ms"><span class="step-n" aria-hidden="true">' + (i + 1) + "</span><div><h3>" + esc(s[0]) + "</h3><p>" + esc(s[1]) + "</p></div></li>";
      }).join("") + "</ol></div></section>" +
      '<section class="section band-soft"><div class="wrap split"><h2 class="h2" data-reveal>Fees and batches</h2><div class="prose" data-reveal>' +
      (fees.items.length ? '<div class="fee-table" role="table" aria-label="Programme fees">' + fees.items.map(function (f) { return '<div role="row"><span role="cell">' + esc(f.programme) + '</span><strong role="cell">' + esc(f.fee) + "</strong></div>"; }).join("") + "</div>" : '<p class="lede">' + esc(fees.note) + "</p>") +
      '<div class="actions">' + btn(u("enquire.html"), "Ask about fees and batches", "navy") + X.brochureButton("line") + "</div></div></div></section>" +
      '<section class="section"><div class="wrap"><h2 class="h2 mb-xs" data-reveal>Eligibility at a glance</h2><p class="muted mb-md">' + D.programmes.filter(function (p) { return p.kind === "diploma"; }).length + " diploma programmes. Select one for full details.</p>" + X.groupedIndex() +
      "<p>" + textLink(u("find-your-programme.html"), "Not sure which to choose? Find your programme") + "</p></div></section>" + X.ctaBand();
  };

  /* ======================= GALLERY ======================= */
  P.gallery = function () {
    return A.getGallery().then(function (items) {
      return X.pageHead([{ label: "Gallery" }], "Gallery.", "Photos and videos from learning at SKELORA.") +
        '<section class="section"><div class="wrap">' + '<div class="actions mb-md">' + X.youtubeButton() + "</div>" +
        (items.length ? '<div class="filters" role="group" aria-label="Filter gallery">' + [["all", "All"], ["image", "Photos"], ["video", "Videos"]].map(function (f, i) { return '<button type="button" class="filter" data-gallery-filter="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + f[1] + "</button>"; }).join("") + "</div>" : "") +
        '<div id="gallery-results">' + X.gallerySection(items) + "</div></div></section>" + X.ctaBand();
    });
  };

  /* ======================= BLOG ======================= */
  function whatWeProvide() {
    return '<p class="lede what-we-provide">SKELORA provides training in Office Administration, Logistics &amp; Supply Chain Management and Accounting, from basic to advanced software skills. Simulator-based practical training is the focus of every programme, and these articles explore the same subjects.</p>';
  }
  function articleCard(a) {
    return '<a class="article-card" href="' + u("article.html?slug=" + encodeURIComponent(a.slug)) + '" data-reveal><div class="article-cover">' + (a.cover ? '<img src="' + esc(u(a.cover.src)) + '" alt="' + esc(a.cover.alt) + '" loading="lazy">' : "<span>" + esc(a.category) + "</span>") +
      '</div><div class="article-meta"><span>' + esc(a.category) + "</span><span>" + esc(X.formatDate(a.date)) + "</span></div><h3>" + esc(a.title) + "</h3><p>" + esc(a.excerpt) + "</p></a>";
  }
  function articleGrid(items) {
    return items.length ? '<div class="article-grid">' + items.map(articleCard).join("") + "</div>"
      : X.pending("Articles are coming soon.", "Practical guides on office administration, logistics and supply chain, accounting, software and simulator-based learning will be published here.");
  }
  P.blog = function () {
    return A.getArticles().then(function (items) {
      return X.pageHead([{ label: "Blog" }], "Blog and knowledge hub.", "Practical guides on office administration, logistics and supply chain, accounting and software, from SKELORA.") +
        '<section class="section"><div class="wrap">' + whatWeProvide() + articleGrid(items) + "</div></section>" + X.ctaBand();
    });
  };
  function articleBlock(b) {
    switch (b.type) {
      case "h2": return '<h2 class="h3 art-h2">' + esc(b.text) + "</h2>";
      case "p": return "<p>" + esc(b.text) + "</p>";
      case "list": return checkList(b.items.map(esc));
      case "quote": return '<blockquote class="art-quote">' + esc(b.text) + (b.by ? "<footer>" + esc(b.by) + "</footer>" : "") + "</blockquote>";
      case "image": return '<figure class="art-media"><img src="' + esc(u(b.src)) + '" alt="' + esc(b.alt) + '" loading="lazy">' + (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      case "video": return '<figure class="art-media"><video src="' + esc(u(b.src)) + '"' + (b.poster ? ' poster="' + esc(u(b.poster)) + '"' : "") + ' controls playsinline preload="metadata"></video>' + (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      case "youtube": return '<figure class="art-media"><iframe title="' + esc(b.caption || "Video") + '" src="https://www.youtube-nocookie.com/embed/' + esc(X.youtubeId(b.src)) + '" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>' + (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      default: return "";
    }
  }
  P.article = function (ctx) {
    var slug = (ctx && ctx.slug) || "";
    return A.getArticle(slug).then(function (a) {
      if (!a) return notFound("Article not found", "This article may have moved or is no longer published.");
      document.title = a.title + " | SKELORA";
      var md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute("content", a.excerpt);
      var ld = document.createElement("script"); ld.type = "application/ld+json";
      ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.excerpt, datePublished: a.date, author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: "SKELORA" } });
      document.head.appendChild(ld);
      return A.getArticles().then(function (all) {
        var rel = all.filter(function (x) { return x.slug !== a.slug; }).slice(0, 3);
        return X.pageHead([{ label: "Blog", to: "blog.html" }, { label: a.title }], a.title, a.excerpt) +
          '<article class="section"><div class="wrap article-wrap"><p class="article-byline">' + esc(a.author) + " \u00b7 " + esc(X.formatDate(a.date)) + " \u00b7 " + X.readingMinutes(a) + " min read \u00b7 " + esc(a.category) + "</p>" +
          (a.cover ? '<figure class="art-media art-cover"><img src="' + esc(u(a.cover.src)) + '" alt="' + esc(a.cover.alt) + '"></figure>' : "") + '<div class="article-body">' + a.body.map(articleBlock).join("") + "</div></div></article>" +
          (rel.length ? '<section class="section band-soft"><div class="wrap"><h2 class="h2 mb-md">Keep reading</h2>' + articleGrid(rel) + "</div></section>" : "") + X.ctaBand();
      });
    });
  };

  /* ======================= FIND YOUR PROGRAMME (quiz) ======================= */
  var QUIZ = [
    { id: "work", q: "Which kind of work sounds most like you?", options: [["Planning how goods and materials move", "logistics"], ["Working with numbers, records and money", "accounting"], ["Keeping an office or a team running smoothly", "office"]] },
    { id: "task", q: "Which task would you enjoy most?", options: [["Tracking shipments and stock", "logistics"], ["Preparing accounts and tax filings", "accounting"], ["Organising schedules, documents and people", "office"]] },
    { id: "tool", q: "Which tool would you like to master?", options: [["Logistics documentation and ERP such as SAP MM", "logistics"], ["Tally, QuickBooks or Zoho Books", "accounting"], ["Excel, Power BI and office software", "office"]] }
  ];
  P.find = function () {
    var levels = Object.keys(D.levelRank);
    return X.pageHead([{ label: "Find your programme" }], "Find your programme.", "Answer four quick questions to see which SKELORA division fits you. Nothing is stored.") +
      '<section class="section"><div class="wrap quiz-layout"><form class="quiz" data-quiz novalidate data-reveal>' +
      QUIZ.map(function (q) { return "<fieldset><legend>" + esc(q.q) + "</legend>" + q.options.map(function (o) { return '<label class="choice"><input type="radio" name="' + q.id + '" value="' + o[1] + '"><span>' + esc(o[0]) + "</span></label>"; }).join("") + "</fieldset>"; }).join("") +
      "<fieldset><legend>What is your highest qualification?</legend>" + levels.map(function (l) { return '<label class="choice"><input type="radio" name="level" value="' + l + '"><span>' + (l === "Postgraduate" ? "Postgraduate or higher" : l) + "</span></label>"; }).join("") + "</fieldset>" +
      '<p class="field-error" role="alert" hidden data-quiz-error></p><button type="submit" class="btn btn-navy">Show my programmes' + icon("arrow-right", 18) + '</button></form>' +
      '<div class="quiz-result" tabindex="-1" aria-live="polite" data-quiz-result><p class="muted">Your matching programmes will appear here.</p></div></div></section>' + X.ctaBand();
  };

  /* ======================= LEGAL ======================= */
  P.privacy = function () {
    var c = D.contact;
    return X.pageHead([{ label: "Privacy policy" }], "Privacy policy.", "How SKELORA handles the details you share through this website.") +
      '<section class="section"><div class="wrap"><div class="prose prose-legal"><h2 class="h3">What we collect</h2><p>When you submit an enquiry we collect your name, phone number, email address, the programme you are interested in, your qualification, preferred training mode and any message you write.</p>' +
      '<h2 class="h3">How we use it</h2><p>We use these details only to respond to your enquiry about programmes, admissions and training. We do not sell your details.</p>' +
      '<h2 class="h3">Where it is stored</h2><p>Enquiries are saved to a private database that is not publicly readable. Only authorised SKELORA staff can access them.</p>' +
      '<h2 class="h3">Website analytics</h2><p>If analytics is switched on, we use it to understand which pages are visited. It does not include the details you type into the enquiry form.</p>' +
      '<h2 class="h3">Your choices</h2><p>To ask us to correct or delete your details, email <a class="text-link" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a> or call " + esc(c.phone) + '.</p>' +
      '<p class="note">This page is a plain-language summary. Please have it reviewed against your legal obligations before relying on it.</p></div></div></section>';
  };
  P.terms = function () {
    var c = D.contact;
    return X.pageHead([{ label: "Terms of use" }], "Terms of use.", "The basic terms for using the SKELORA website.") +
      '<section class="section"><div class="wrap"><div class="prose prose-legal"><h2 class="h3">Information on this website</h2><p>The programme details, durations, eligibility and other information on this website are provided for general guidance and may change. Please confirm current details with the SKELORA admissions team before you apply.</p>' +
      '<h2 class="h3">No guarantee of employment</h2><p>SKELORA offers internship opportunities, mentoring, career guidance and interview support. These are forms of support and do not guarantee a job or a particular outcome.</p>' +
      '<h2 class="h3">Enquiries</h2><p>Submitting an enquiry does not confirm admission. Admission is confirmed only by the SKELORA admissions team. See our privacy policy for how your details are handled.</p>' +
      '<h2 class="h3">Content and links</h2><p>The text, logo, images and design of this website belong to SKELORA or are used with permission. Please do not copy or reuse them without written consent. Links to other websites are provided for convenience and SKELORA is not responsible for their content.</p>' +
      '<h2 class="h3">Contact</h2><p>Questions about these terms can be sent to <a class="text-link" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>.</p>' +
      '<p class="note">This is a plain-language summary. Please have it reviewed against your legal obligations before relying on it.</p></div></div></section>';
  };

  function notFound(title, text) {
    return '<div class="state-page"><div><p class="label">Error 404</p><h1 class="display">' + esc(title || "This page could not be found.") + '</h1><p class="lede">' + esc(text || "The page may have moved or the address may be incorrect. Try the programme catalogue or return to the homepage.") +
      '</p><div class="actions">' + btn(u("index.html"), "Go to homepage", "navy") + btn(u("courses/index.html"), "Browse programmes", "line") + "</div></div></div>";
  }
  P.notFound = notFound;

  /* ---------- result renderers used by interactive behaviours (main.js) ---------- */
  SK.render = {
    courseResults: function (filter) {
      var items = D.programmes.filter(function (p) { return filter === "all" ? true : filter === "crash" ? p.kind === "crash" : p.kind === "diploma" && p.area === filter; });
      return X.courseGrid(items, 2);
    },
    quizResult: function (answers, level) {
      var score = { logistics: 0, accounting: 0, office: 0 };
      Object.keys(answers).forEach(function (k) { score[answers[k]] = (score[answers[k]] || 0) + 1; });
      var top = ["logistics", "accounting", "office"].sort(function (a, b) { return (score[b] || 0) - (score[a] || 0); })[0];
      var d = D.divisions.filter(function (x) { return x.id === top; })[0];
      var eligible = D.programmesIn(top).filter(function (p) { return D.requiredLevel(p) <= D.levelRank[level]; });
      var crash = d.relatedCrash.map(D.getProgramme).filter(Boolean);
      return '<h2 class="h2">Your best fit: ' + esc(d.name) + '</h2><p class="lede">' + esc(d.intro) + '</p><h3 class="h3">Programmes you are eligible for</h3>' +
        '<ul class="division-list">' + eligible.map(function (p) { return '<li><a href="' + u("courses/" + p.slug + ".html") + '"><span class="li-name">' + esc(p.name) + '</span><span class="li-meta">' + esc(p.duration) + "</span></a></li>"; }).join("") + "</ul>" +
        (eligible.length ? "" : "<p>Speak with admissions about the right entry route for you.</p>") +
        '<h3 class="h3">Short courses to pair with it</h3>' + pillList(crash.map(function (p) { return '<a href="' + u("courses/" + p.slug + ".html") + '">' + esc(p.name) + "</a>"; })) +
        '<div class="actions">' + btn(X.enquireUrl({ course: d.name }), "Enquire about " + d.name.split(" & ")[0], "navy") + '</div><p class="note">This is a starting point, not an assessment. Admissions will confirm the right programme for you.</p>';
    }
  };
})();
