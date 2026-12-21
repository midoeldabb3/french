/* بونجور — فرنساوي من الصفر (الوحدة الأولى) */
(function () {
  "use strict";

  var LS_DONE = "bonjour.done.v1";
  var LS_EXAM = "bonjour.exam.v1";
  var LS_THEME = "bonjour.theme";

  var UNIT = null;      // unit meta
  var EXAM = null;      // exam data
  var LESSONS = {};     // id -> lesson content
  var U2 = null;        // unit 2 data (window.BJ_DATA2)
  var examTick = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }

  /* ---------- storage ---------- */
  function loadDone() {
    try { return JSON.parse(localStorage.getItem(LS_DONE) || "[]"); } catch (e) { return []; }
  }
  function saveDone(list) {
    try { localStorage.setItem(LS_DONE, JSON.stringify(list)); } catch (e) {}
  }
  function isDone(id) { return loadDone().indexOf(id) !== -1; }
  function markDone(id, on) {
    var list = loadDone().filter(function (x) { return x !== id; });
    if (on) list.push(id);
    saveDone(list);
  }
  function loadExams() {
    try { return JSON.parse(localStorage.getItem(LS_EXAM) || "{}"); } catch (e) { return {}; }
  }
  function saveExams(o) {
    try { localStorage.setItem(LS_EXAM, JSON.stringify(o)); } catch (e) {}
  }

  /* ---------- theme ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(LS_THEME, t); } catch (e) {}
    var b = $("#themeToggle");
    if (b) b.setAttribute("aria-label", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
  }
  function initTheme() {
    var b = $("#themeToggle");
    if (!b) return;
    b.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(cur);
    });
  }

  /* ---------- speech ---------- */
  var speechOK = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
  var frVoice = null;
  function pickVoice() {
    if (!speechOK) return;
    var vs = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < vs.length; i++) {
      if ((vs[i].lang || "").toLowerCase().indexOf("fr") === 0) { frVoice = vs[i]; return; }
    }
    frVoice = null;
  }
  if (speechOK) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text) {
    if (!speechOK) { toast("المتصفح ده مش بيدعم الصوت. جرّب Chrome أو Safari."); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "fr-FR";
      if (frVoice) u.voice = frVoice;
      u.rate = 0.82;
      u.pitch = 1;
      window.speechSynthesis.speak(u);
      if (!frVoice) {
        var hint = $("#voiceHint");
        if (hint) hint.hidden = false;
      }
    } catch (e) {
      toast("الصوت مش شغال على الجهاز ده.");
    }
  }
  function toast(msg) {
    var t = $("#toast");
    if (!t) {
      t = el("div", "toast");
      t.id = "toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("in");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove("in"); }, 2600);
  }

  /* ---------- progress ring ---------- */
  function updateProgress() {
    var chip = $("#progressChip");
    if (!chip || !UNIT) return;
    var total = UNIT.lessons.length;
    var done = UNIT.lessons.filter(function (l) { return isDone(l.id); }).length;
    var pct = total ? Math.round((done / total) * 100) : 0;
    chip.hidden = pct === 0;
    $("#progressText").textContent = ar(pct) + "٪";
    var fg = $("#ringFg");
    if (fg) fg.style.strokeDashoffset = String(97.4 - (97.4 * pct) / 100);
    chip.title = ar(done) + " من " + ar(total) + " دروس خلصت";
  }

  /* ---------- routing ---------- */
  function route() {
    var hash = location.hash.replace(/^#\/?/, "");
    var parts = hash.split("/").filter(Boolean);
    stopTick();
    var app = $("#app");
    app.innerHTML = "";
    if (!UNIT) return;

    if (parts[0] === "u2") {
      if (parts[1]) renderU2Lesson(parts[1]); else renderU2Home();
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (parts[0] === "lesson" && parts[1]) {
      renderLesson(parts[1]);
    } else if (parts[0] === "unit") {
      renderUnit();
    } else if (parts[0] === "exam") {
      renderExam();
    } else {
      renderHome();
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    updateProgress();
  }

  /* ---------- home ---------- */
  function renderHome() {
    var app = $("#app");
    var total = UNIT.lessons.length;
    var done = UNIT.lessons.filter(function (l) { return isDone(l.id); }).length;

    var hero = el("section", "hero");
    hero.innerHTML =
      '<span class="kicker"><span class="dot"></span>مستوى A1 · من الصفر</span>' +
      '<h1>بونجور — <em>فرنساوي من الصفر</em></h1>' +
      '<p class="lead">كل درس فيه فيديو شرح، ونطق كل كلمة بالحروف العربية، وتمارين بتصحح نفسها، وفي آخر الوحدة امتحان.</p>' +
      '<div class="hero-meta">' +
      '<span class="chip"><strong>' + ar(total) + '</strong> دروس</span>' +
      '<span class="chip"><strong>٢٠</strong> سؤال في امتحان الوحدة</span>' +
      '<span class="chip">نطق بصوت فرنساوي</span>' +
      '</div>';
    app.appendChild(hero);

    var head = el("div", "section-head");
    head.innerHTML = '<h2>الوحدات</h2><span>وحدتين جاهزين · الأولى قراءة وتمارين، والتانية فيديو</span>';
    app.appendChild(head);

    var grid = el("div", "unit-grid");
    var card = el("a", "unit-card");
    card.href = "#/unit";
    card.innerHTML =
      '<span class="num">' + esc(UNIT.label) + '</span>' +
      '<h3>' + esc(UNIT.title) + '</h3>' +
      '<p>' + esc(UNIT.tagline) + '</p>' +
      '<span class="meta"><span class="pill ready">جاهزة</span><span>' + ar(total) + ' دروس</span>' +
      (done ? '<span class="arrow">خلصت ' + ar(done) + ' من ' + ar(total) + ' ←</span>' : '<span class="arrow">ابدأ ←</span>') +
      '</span>';
    grid.appendChild(card);

    if (U2) {
      var c2 = el("a", "unit-card");
      c2.href = "#/u2";
      c2.innerHTML =
        '<span class="num">' + esc(U2.unit.label) + '</span>' +
        '<h3>' + esc(U2.unit.title) + '</h3>' +
        '<p>' + esc(U2.unit.tagline) + '</p>' +
        '<span class="meta"><span class="pill ready">جاهزة</span><span>' + ar(U2.unit.lessons.length) + ' دروس بفيديو</span>' +
        '<span class="arrow">ابدأ ←</span></span>';
      grid.appendChild(c2);
    } else {
      var soon = el("div", "unit-card is-soon");
      soon.innerHTML =
        '<span class="num">الوحدة التانية</span>' +
        '<h3>التحيات والتقديم</h3>' +
        '<p>Bonjour, merci, s\'il vous plaît — أول جمل كاملة وحوارات قصيرة.</p>' +
        '<span class="meta"><span class="pill soon">قريبًا</span><span>بتتفتح بعد الوحدة الأولى</span></span>';
      grid.appendChild(soon);
    }
    app.appendChild(grid);

    var how = el("div", "block");
    how.innerHTML =
      '<div class="block-head"><span class="block-ico">' + ico("book") + '</span><h3>إزاي تستخدم التطبيق</h3></div>' +
      '<div class="explain">' +
      '<p>١. ابدأ بفيديو الدرس. لو الفيديو لسه متعمل، الدرس مكتوب كامل — اقراه عادي.</p>' +
      '<p>٢. أي كلمة فرنساوي عليها علامة صوت، دوس عليها تسمعها. كرّرها بصوت عالي.</p>' +
      '<p>٣. آخر كل درس فيه «اختبر نفسك» — دوس على الاختيار وهتعرف على طول صح ولا غلط، وليه.</p>' +
      '<p>٤. لما تخلص الخمس دروس، اعمل امتحان الوحدة: ٢٠ سؤال و٢٠ دقيقة، وتشوف غلطاتك في الآخر.</p>' +
      '</div>';
    app.appendChild(how);
  }

  /* ---------- unit page ---------- */
  function renderUnit() {
    var app = $("#app");
    var done = UNIT.lessons.filter(function (l) { return isDone(l.id); }).length;

    var hero = el("section", "unit-hero");
    hero.innerHTML =
      '<div class="breadcrumb"><a href="#/">الرئيسية</a><span>›</span><span>' + esc(UNIT.label) + '</span></div>' +
      '<p class="part">' + esc(UNIT.part) + '</p>' +
      '<h1>' + esc(UNIT.title) + '</h1>' +
      '<p class="tagline">' + esc(UNIT.tagline) + '</p>';
    app.appendChild(hero);

    var note = el("div", "block");
    note.innerHTML = '<div class="explain"><p>' + esc(UNIT.note) + '</p></div>';
    app.appendChild(note);

    var head = el("div", "section-head");
    head.innerHTML = '<h2>الدروس</h2><span>' + ar(done) + ' من ' + ar(UNIT.lessons.length) + ' خلصوا</span>';
    app.appendChild(head);

    var list = el("div", "lesson-list");
    UNIT.lessons.forEach(function (l, i) {
      var a = el("a", "u2-card");
      a.style.cssText = "flex:1 1 260px;min-width:0;width:auto;max-width:360px;display:flex;flex-direction:column";
      a.href = "#/lesson/" + l.id;
      var st = l.video === "ready"
        ? '<span class="pill ready">فيديو جاهز</span>'
        : '<span class="pill soon">الفيديو لسه متعمل</span>';
      a.innerHTML =
        '<span class="lc-num">' + ar(i + 1) + '</span>' +
        '<span class="lc-body">' +
        '<span class="lc-kicker">' + esc(l.num) + '</span>' +
        '<strong>' + titleHTML(l.title) + '</strong>' +
        '<span class="lc-desc">' + esc(l.tagline) + '</span>' +
        '</span>' +
        '<span class="lc-side">' + st + (isDone(l.id) ? '<span class="lc-done">✓ خلصته</span>' : '') + '</span>';
      list.appendChild(a);
    });
    app.appendChild(list);

    var rec = loadExams()["unit1"];
    var ex = el("a", "exam-card");
    ex.href = "#/exam";
    ex.innerHTML =
      '<span class="lc-body">' +
      '<span class="lc-kicker">آخر الوحدة</span>' +
      '<strong>امتحان الوحدة الأولى</strong>' +
      '<span class="lc-desc">' + ar(EXAM.items.length) + ' سؤال اختياري · ' + ar(EXAM.minutes) + ' دقيقة · تصحيح فوري ومراجعة غلطاتك</span>' +
      '</span>' +
      '<span class="lc-side">' + (rec && rec.submitted ? (function () { var g = gradeOf(rec); return '<span class="pill ready">' + ar(g.score) + '/' + ar(g.total) + '</span>'; })() : '<span class="pill">لسه مبدأتوش</span>') + '</span>';
    app.appendChild(ex);
  }

  function ico(name) {
    var m = {
      book: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/></svg>',
      play: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
      video: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="12" height="12" rx="2.5"/><path d="M15 10.5 21 7v10l-6-3.5z"/></svg>',
      sound: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
      quiz: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 3.4 2.5c-.6.2-.9.8-.9 1.5v.4"/><path d="M12 17v.1"/></svg>',
      warn: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4"/><path d="M12 17.2v.1"/></svg>',
      chat: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 20 12Z"/></svg>',
      table: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9.5h18M9 9.5v10"/></svg>',
      num: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 4 5 20M17 4l-2 16M3.5 9h17M2.5 15h17"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
    };
    return m[name] || "";
  }

  /* ---------- boot ---------- */
  function boot() {
    initTheme();
    var app = $("#app");
    var D = window.BJ_DATA;
    if (!D) {
      app.innerHTML = '<div class="block"><div class="explain"><p>مش قادر أحمّل محتوى الوحدة.</p></div></div>';
      return;
    }
    UNIT = D.unit;
    EXAM = D.exam;
    LESSONS = D.lessons;
    U2 = window.BJ_DATA2 || null;
    window.addEventListener("hashchange", route);
    route();
  }

  /* ---------- helpers ---------- */
  function inline(text) {
    var out = esc(text).replace(/\[\[([^\]]+)\]\]/g, function (m, inner) {
      return '<span class="ltr-inline" dir="ltr">' + inner + '</span>';
    });
    // أي حرف لاتيني لوحده (زي G أو J) بيتحط في سبان مستقل عشان مايتلخبطش مع العربي
    out = out.replace(/(^|[\s(«"'])([A-Za-z])(?=[\s)».,:،؛!?"']|$)/g, function (m, pre, ch) {
      return pre + '<span class="ltr-inline" dir="ltr">' + ch + '</span>';
    });
    return out;
  }

  function titleHTML(t) {
    var parts = String(t).split("—");
    if (parts.length < 2) return esc(t);
    var arPart = parts[0].trim();
    var rest = parts.slice(1).join("—").trim();
    return esc(arPart) + ' — <span class="ltr-part" dir="ltr">' + esc(rest) + '</span>';
  }

  /* ---------- lesson ---------- */
  function renderLesson(id) {
    var meta = null, idx = -1;
    UNIT.lessons.forEach(function (l, i) { if (l.id === id) { meta = l; idx = i; } });
    var c = LESSONS[id];
    var app = $("#app");
    if (!meta || !c) {
      app.innerHTML = '<div class="block"><div class="explain"><p>الدرس مش موجود.</p><p><a href="#/unit">ارجع للوحدة</a></p></div></div>';
      return;
    }

    var head = el("section", "lesson-hero");
    head.innerHTML =
      '<div class="breadcrumb"><a href="#/">الرئيسية</a><span>›</span><a href="#/unit">' + esc(UNIT.label) + '</a><span>›</span><span>' + esc(meta.num) + '</span></div>' +
      '<div class="lesson-head">' +
      '<span class="lesson-badge">' + ar(idx + 1) + '</span>' +
      '<div><h2>' + titleHTML(c.title) + '</h2><p class="tagline">' + esc(c.tagline) + '</p></div>' +
      '</div>' +
      (c.goal ? '<div class="goal"><span class="goal-lbl">هدف الدرس</span><p>' + esc(c.goal) + '</p></div>' : '');
    app.appendChild(head);

    app.appendChild(videoBlock(c.video, meta));

    (c.blocks || []).forEach(function (b) {
      var node = renderBlock(b);
      if (node) app.appendChild(node);
    });

    var foot = el("div", "lesson-foot");
    var doneOn = isDone(c.id);
    var btn = el("button", "btn-primary done-btn" + (doneOn ? " is-done" : ""));
    btn.type = "button";
    btn.innerHTML = doneOn ? ico("check") + " خلصت الدرس ده" : "علّم الدرس كإنه خلص";
    btn.addEventListener("click", function () {
      var now = !isDone(c.id);
      markDone(c.id, now);
      btn.classList.toggle("is-done", now);
      btn.innerHTML = now ? ico("check") + " خلصت الدرس ده" : "علّم الدرس كإنه خلص";
      updateProgress();
      toast(now ? "تمام، الدرس اتعلّم كإنه خلص." : "شيلت العلامة.");
    });
    foot.appendChild(btn);

    var nav = el("div", "lesson-nav2");
    if (idx > 0) {
      var p = UNIT.lessons[idx - 1];
      nav.innerHTML += '<a class="nav-prev" href="#/lesson/' + p.id + '">→ ' + esc(p.num) + '</a>';
    } else {
      nav.innerHTML += '<a class="nav-prev" href="#/unit">→ الوحدة</a>';
    }
    if (idx < UNIT.lessons.length - 1) {
      var n = UNIT.lessons[idx + 1];
      nav.innerHTML += '<a class="nav-next" href="#/lesson/' + n.id + '">' + esc(n.num) + ' ←</a>';
    } else {
      nav.innerHTML += '<a class="nav-next" href="#/exam">امتحان الوحدة ←</a>';
    }
    foot.appendChild(nav);
    app.appendChild(foot);
  }

  /* ---------- video ---------- */
  function videoBlock(v, meta) {
    var wrap = el("div", "block video-block");
    var ready = v && v.status === "ready";
    var head =
      '<div class="block-head"><span class="block-ico">' + ico("video") + '</span>' +
      '<h3>' + esc((v && v.title) || "فيديو الدرس") + '</h3>' +
      (v && v.length ? '<span class="hint">' + esc(v.length) + '</span>' : '') +
      '</div>';

    if (ready) {
      var list = (v.playlist && v.playlist.length) ? v.playlist : null;
      var first = list ? list[0] : { src: v.src || "videos/lesson-1.mp4", poster: v.poster, note: v.note };
      var plist = "";
      if (list) {
        plist = '<div class="vplay" role="tablist" aria-label="فيديوهات الدرس">' +
          list.map(function (it, i) {
            return '<button type="button" class="vplay-item' + (i === 0 ? " is-active" : "") +
              '" role="tab" aria-selected="' + (i === 0 ? "true" : "false") + '" data-i="' + i + '">' +
              '<span class="vplay-t">' + esc(it.title) + '</span>' +
              '<span class="vplay-m">' + esc(it.length || "") + '</span>' +
              '</button>';
          }).join("") + '</div>';
      }
      wrap.innerHTML = head +
        '<div class="player" id="playerWrap">' +
        '<video id="lessonVideo" controls playsinline preload="metadata"' +
        (first.poster ? ' poster="' + esc(first.poster) + '"' : "") +
        ' src="' + esc(first.src) + '"></video>' +
        '</div>' +
        plist +
        '<p class="video-hint-rot">الفيديو أفقي — دوّر الموبايل أو دوس ملء الشاشة عشان تشوف التفاصيل.</p>' +
        '<p class="video-note" id="videoNote">' + esc(first.note || "") + '</p>';
      var vid = wrap.querySelector("#lessonVideo");
      if (list) {
        var btns = wrap.querySelectorAll(".vplay-item");
        var pick = function (btn) {
          var it = list[+btn.getAttribute("data-i")];
          for (var j = 0; j < btns.length; j++) {
            btns[j].classList.toggle("is-active", btns[j] === btn);
            btns[j].setAttribute("aria-selected", btns[j] === btn ? "true" : "false");
          }
          var note = wrap.querySelector("#videoNote");
          if (note) note.textContent = it.note || "";
          if (it.poster) vid.setAttribute("poster", it.poster); else vid.removeAttribute("poster");
          vid.setAttribute("src", it.src);
          vid.load();
          var pr = vid.play();
          if (pr && pr.catch) pr.catch(function () {});
        };
        for (var i = 0; i < btns.length; i++) {
          btns[i].addEventListener("click", function () { pick(this); });
        }
      }
      vid.addEventListener("error", function () {
        var p = wrap.querySelector("#playerWrap");
        if (p) {
          p.className = "player is-missing";
          p.innerHTML =
            '<span class="pm-ico">' + ico("video") + '</span>' +
            '<strong>ملف الفيديو لسه مش مرفوع في التطبيق</strong>' +
            '<span>مكانه محجوز هنا، وأول ما الملف يوصل بيتشغّل في نفس المكان. الدرس مكتوب كامل تحت — تقدر تذاكره من غير الفيديو.</span>';
        }
      });
    } else {
      wrap.innerHTML = head +
        '<div class="player is-pending">' +
        '<span class="pm-ico">' + ico("video") + '</span>' +
        '<strong>الفيديو لسه متعمل</strong>' +
        (v && v.covers ? '<span class="pm-covers">هيشرح: ' + esc(v.covers) + '</span>' : '') +
        '<span class="pm-foot">الدرس مكتوب كامل تحت — اقراه عادي، والفيديو هيتحط في المكان ده أول ما يخلص.</span>' +
        '</div>';
    }
    return wrap;
  }

  /* ---------- blocks ---------- */
  function renderBlock(b) {
    if (!b || !b.type) return null;
    var t = b.type;
    if (t === "prose") {
      var w = el("div", "block");
      w.innerHTML =
        '<div class="block-head"><span class="block-ico">' + ico("book") + '</span><h3>' + esc(b.h || "") + '</h3></div>' +
        '<div class="explain">' + (b.items || []).map(function (p) { return "<p>" + inline(p) + "</p>"; }).join("") + '</div>';
      return w;
    }
    if (t === "table") return tableBlock(b);
    if (t === "numbers") return numbersBlock(b);
    if (t === "words") return wordsBlock(b);
    if (t === "dialogue") return dialogueBlock(b);
    if (t === "mistakes") return mistakesBlock(b);
    if (t === "quiz") return quizBlock(b);
    return null;
  }

  function blockHead(icon, title, hint) {
    return '<div class="block-head"><span class="block-ico">' + ico(icon) + '</span><h3>' + esc(title) + '</h3>' +
      (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</div>';
  }

  function tableBlock(b) {
    var w = el("div", "block");
    var heads = b.head || [];
    var rows = (b.rows || []).map(function (r) {
      return "<tr>" + r.map(function (cell, ci) {
        var lbl = heads[ci] ? ' data-label="' + esc(heads[ci]) + '"' : "";
        return '<td dir="auto"' + lbl + (ci === 0 ? ' class="cell-key"' : "") + ">" + esc(cell) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    var head = heads.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("");
    w.innerHTML = blockHead("table", b.h || "", b.hint || "") +
      '<div class="table-wrap"><table class="stack-m"><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="table-hint">اسحب الجدول أفقيًا لو مش داخل الشاشة</p>';
    var wrap = w.querySelector(".table-wrap");
    var tbl = w.querySelector("table");
    setTimeout(function () {
      if (wrap && tbl && tbl.scrollWidth > wrap.clientWidth + 4) wrap.classList.add("is-scrollable");
    }, 60);
    return w;
  }

  function speakBtn(text) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "say-btn";
    b.setAttribute("aria-label", "اسمع: " + text);
    b.innerHTML = ico("sound");
    b.addEventListener("click", function () { speak(text); });
    return b;
  }

  function numbersBlock(b) {
    var w = el("div", "block");
    w.innerHTML = blockHead("num", b.h || "", b.hint || "") + '<div class="num-grid"></div>';
    var grid = w.querySelector(".num-grid");
    var ncols = Math.max(1, Math.min(12, (b.items || []).length));
    grid.style.setProperty("--ncols", ncols);
    (b.items || []).forEach(function (it) {
      var card = el("button", "num-card");
      card.type = "button";
      card.innerHTML = '<span class="nc-n">' + esc(ar(it.n)) + '</span>' +
        '<span class="nc-fr" dir="ltr">' + esc(it.fr) + '</span>' +
        '<span class="nc-say">' + esc(it.say) + '</span>';
      card.addEventListener("click", function () { speak(it.fr); });
      grid.appendChild(card);
    });
    return w;
  }

  function wordsBlock(b) {
    var w = el("div", "block");
    w.innerHTML = blockHead("chat", b.h || "", b.hint || "") + '<div class="word-list"></div>';
    var list = w.querySelector(".word-list");
    (b.items || []).forEach(function (it) {
      var row = el("div", "word-row");
      row.innerHTML =
        '<div class="wr-main">' +
        '<span class="wr-fr" dir="ltr">' + esc(it.fr) + '</span>' +
        '<span class="wr-say">' + esc(it.say) + '</span>' +
        '</div>' +
        '<span class="wr-ar">' + esc(it.ar) + '</span>';
      row.appendChild(speakBtn(it.fr));
      list.appendChild(row);
    });
    return w;
  }

  function dialogueBlock(b) {
    var w = el("div", "block");
    w.innerHTML = blockHead("chat", b.h || "", b.hint || "") + '<div class="dialogue"></div>';
    var d = w.querySelector(".dialogue");
    (b.items || []).forEach(function (it) {
      var line = el("div", "dl-line " + (it.who === "A" ? "is-a" : "is-b"));
      line.innerHTML =
        '<span class="dl-who">' + esc(it.who) + '</span>' +
        '<div class="dl-bubble">' +
        '<span class="dl-fr" dir="ltr">' + esc(it.fr) + '</span>' +
        '<span class="dl-say">' + esc(it.say) + '</span>' +
        '<span class="dl-ar">' + esc(it.ar) + '</span>' +
        '</div>';
      line.querySelector(".dl-bubble").appendChild(speakBtn(it.fr));
      d.appendChild(line);
    });
    return w;
  }

  function mistakesBlock(b) {
    var w = el("div", "block");
    w.innerHTML = blockHead("warn", b.h || "أخطاء شائعة") + '<div class="mis-list"></div>';
    var list = w.querySelector(".mis-list");
    (b.items || []).forEach(function (it) {
      var row = el("div", "mis-row");
      row.innerHTML =
        '<div class="mis-pair"><span class="mis-bad"><span class="tag">غلط</span>' + inline(it.bad) + '</span>' +
        '<span class="mis-good"><span class="tag">صح</span>' + inline(it.good) + '</span></div>' +
        '<p class="mis-why">' + inline(it.why) + '</p>';
      list.appendChild(row);
    });
    return w;
  }

  function quizBlock(b) {
    var w = el("div", "block");
    w.innerHTML = blockHead("quiz", b.h || "اختبر نفسك", b.hint || "") + '<div class="quiz"></div>';
    var qz = w.querySelector(".quiz");
    (b.items || []).forEach(function (it, qi) {
      var q = el("div", "q open");
      q.innerHTML =
        '<button type="button" class="q-head"><span class="qn">' + ar(qi + 1) + '</span><span class="qt">' + inline(it.q) + '</span><span class="caret">▾</span></button>' +
        '<div class="q-body"><div class="opts"></div><p class="q-why" hidden></p></div>';
      var opts = q.querySelector(".opts");
      var answered = false;
      (it.opts || []).forEach(function (opt, oi) {
        var btn = el("button", "opt");
        btn.type = "button";
        btn.innerHTML = '<span class="opt-k">' + ar(oi + 1) + '</span><span dir="auto">' + inline(opt) + '</span>';
        btn.addEventListener("click", function () {
          if (answered) return;
          answered = true;
          var ok = oi === it.a;
          btn.classList.add(ok ? "is-ok" : "is-bad");
          if (!ok) {
            var right = opts.children[it.a];
            if (right) right.classList.add("is-ok");
          }
          var why = q.querySelector(".q-why");
          why.hidden = false;
          why.className = "q-why " + (ok ? "ok" : "bad");
          why.innerHTML = '<strong>' + (ok ? "صح" : "لأ") + ':</strong> ' + inline(it.why);
        });
        opts.appendChild(btn);
      });
      q.querySelector(".q-head").addEventListener("click", function () {
        q.classList.toggle("open");
      });
      qz.appendChild(q);
    });
    return w;
  }

  /* ---------- exam ---------- */
  var EXAM_KEY = "unit1";

  function gradeOf(rec) {
    var score = 0, wrong = [];
    EXAM.items.forEach(function (it, i) {
      if (rec.answers[i] === it.a) score++;
      else wrong.push({ it: it, i: i, pick: rec.answers[i] });
    });
    return { score: score, total: EXAM.items.length, wrong: wrong };
  }

  function mmss(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return ar(m) + ":" + (r < 10 ? "٠" : "") + ar(r);
  }

  function renderExam() {
    var app = $("#app");
    var rec = loadExams()[EXAM_KEY];
    var head = el("section", "unit-hero");
    head.innerHTML =
      '<div class="breadcrumb"><a href="#/">الرئيسية</a><span>›</span><a href="#/unit">' + esc(UNIT.label) + '</a><span>›</span><span>الامتحان</span></div>' +
      '<p class="part">' + esc(UNIT.label) + '</p>' +
      '<h1>' + esc(EXAM.title) + '</h1>' +
      '<p class="tagline">' + esc(EXAM.note) + '</p>';
    app.appendChild(head);

    if (!rec) return examIntro(app);
    if (rec.submitted) return examResult(app, rec);
    return examRun(app, rec);
  }

  function examIntro(app) {
    var card = el("div", "block exam-intro");
    card.innerHTML =
      '<div class="block-head"><span class="block-ico">' + ico("quiz") + '</span><h3>قبل ما تبدأ</h3></div>' +
      '<div class="explain"><ul class="rules">' +
      '<li>' + ar(EXAM.items.length) + ' سؤال اختياري، كل سؤال ٤ اختيارات وإجابة واحدة صح.</li>' +
      '<li>الوقت ' + ar(EXAM.minutes) + ' دقيقة. الامتحان بيسلّم لوحده لما الوقت يخلص.</li>' +
      '<li>تقدر تتنقل بين الأسئلة براحتك، والتصحيح في الآخر.</li>' +
      '<li>بعد التسليم تشوف درجتك، وكل سؤال غلط مع الإجابة الصح وليه.</li>' +
      '<li>تقدر تعيده في أي وقت — بيتحفظ آخر نتيجة بس.</li>' +
      '</ul></div>' +
      '<div class="exam-actions"><button type="button" class="btn-primary" id="startExam">ابدأ الامتحان</button></div>';
    app.appendChild(card);
    $("#startExam").addEventListener("click", function () {
      var rec = {
        startedAt: Date.now(),
        endsAt: Date.now() + EXAM.minutes * 60 * 1000,
        answers: EXAM.items.map(function () { return null; }),
        submitted: false
      };
      var all = loadExams();
      all[EXAM_KEY] = rec;
      saveExams(all);
      route();
    });
  }

  function examRun(app, rec) {
    var top = el("div", "exam-top");
    top.innerHTML =
      '<div class="tb-clock"><span class="tb-lbl">الوقت المتبقي</span><strong id="examClock">' + mmss(rec.endsAt - Date.now()) + '</strong></div>' +
      '<div class="tb-progress"><div class="tb-bar" id="examBar"></div></div>' +
      '<div class="tb-count"><span id="answeredCount">' + ar(rec.answers.filter(function (x) { return x != null; }).length) + '</span> / ' + ar(EXAM.items.length) + '</div>';
    app.appendChild(top);

    var nav = el("div", "qnav");
    EXAM.items.forEach(function (_, i) {
      var b = el("button", "qdot" + (rec.answers[i] != null ? " done" : ""));
      b.type = "button";
      b.textContent = ar(i + 1);
      b.addEventListener("click", function () {
        var t = $("#q-" + i);
        if (t) t.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      nav.appendChild(b);
    });
    app.appendChild(nav);

    function answeredCount() {
      return rec.answers.filter(function (x) { return x != null; }).length;
    }

    var list = el("div", "exam-list");
    EXAM.items.forEach(function (it, i) {
      var q = el("div", "block qx");
      q.id = "q-" + i;
      q.innerHTML =
        '<div class="qx-h"><span class="qx-n">' + ar(i + 1) + '</span><p>' + inline(it.q) + '</p></div>' +
        '<div class="opts"></div>';
      var opts = q.querySelector(".opts");
      it.opts.forEach(function (opt, oi) {
        var b = el("button", "opt" + (rec.answers[i] === oi ? " sel" : ""));
        b.type = "button";
        b.innerHTML = '<span class="opt-k">' + ar(oi + 1) + '</span><span dir="auto">' + esc(opt) + '</span>';
        b.addEventListener("click", function () {
          var all = loadExams();
          var r = all[EXAM_KEY];
          if (!r || r.submitted) return;
          r.answers[i] = oi;
          rec.answers[i] = oi;
          saveExams(all);
          Array.prototype.forEach.call(opts.children, function (c) { c.classList.remove("sel"); });
          b.classList.add("sel");
          q.classList.add("answered");
          var dot = nav.children[i];
          if (dot) dot.classList.add("done");
          var cnt = $("#answeredCount");
          if (cnt) cnt.textContent = ar(answeredCount());
          var bar = $("#examBar");
          if (bar) bar.style.transform = "scaleX(" + (answeredCount() / EXAM.items.length) + ")";
        });
        opts.appendChild(b);
      });
      list.appendChild(q);
    });
    app.appendChild(list);

    var foot = el("div", "exam-foot");
    foot.innerHTML = '<span class="exam-note" id="examNote">لسه فيه أسئلة مش متجاوبة</span>' +
      '<button type="button" class="btn-primary" id="submitExam">سلّم الامتحان</button>';
    app.appendChild(foot);

    var bar = $("#examBar");
    if (bar) bar.style.transform = "scaleX(" + (answeredCount() / EXAM.items.length) + ")";

    var armed = false;
    $("#submitExam").addEventListener("click", function () {
      var fresh = loadExams()[EXAM_KEY];
      var answers = (fresh && fresh.answers) ? fresh.answers : rec.answers;
      var missing = answers.filter(function (x) { return x == null; }).length;
      if (missing > 0 && !armed) {
        armed = true;
        var note = $("#examNote");
        note.textContent = "فاضل " + ar(missing) + " سؤال مش متجاوب — اضغط تاني لو عايز تسلّم كده";
        note.classList.add("warn");
        return;
      }
      submitNow();
    });

    function submitNow() {
      stopTick();
      var all = loadExams();
      var r = all[EXAM_KEY];
      if (!r || r.submitted) return;
      var g = gradeOf(r);
      r.score = g.score;
      r.total = g.total;
      r.submitted = true;
      r.finishedAt = Date.now();
      r.spentMs = Date.now() - r.startedAt;
      saveExams(all);
      route();
    }

    stopTick();
    examTick = setInterval(function () {
      var left = rec.endsAt - Date.now();
      var clock = $("#examClock");
      if (!clock) { stopTick(); return; }
      clock.textContent = mmss(left);
      clock.parentNode.classList.toggle("warn", left < 5 * 60 * 1000 && left >= 60 * 1000);
      clock.parentNode.classList.toggle("danger", left < 60 * 1000);
      if (left <= 0) {
        stopTick();
        submitNow();
      }
    }, 1000);
  }

  function examResult(app, rec) {
    var g = gradeOf(rec);
    var pct = Math.round((g.score / g.total) * 100);
    var band = pct >= 85 ? "good" : pct >= 60 ? "mid" : "low";
    var label = pct >= 85 ? "ممتاز" : pct >= 60 ? "كويس، محتاج مراجعة" : "محتاج ترجع للدروس";

    var res = el("div", "block result");
    res.innerHTML =
      '<div class="res-top">' +
      '<div class="res-ring ' + band + '" style="--pct:' + pct + '"><span>' + ar(pct) + '٪</span></div>' +
      '<div class="res-body">' +
      '<span class="res-grade ' + band + '">' + label + '</span>' +
      '<p class="res-score">' + ar(g.score) + ' من ' + ar(g.total) + '</p>' +
      '<p class="res-time">الوقت اللي خدته: ' + mmss(rec.spentMs || 0) + '</p>' +
      '</div></div>' +
      '<div class="exam-actions">' +
      '<button type="button" class="btn-ghost" id="retryExam">أعد الامتحان</button>' +
      '<a class="btn-primary" href="#/unit">ارجع للوحدة</a>' +
      '</div>';
    app.appendChild(res);

    $("#retryExam").addEventListener("click", function () {
      var all = loadExams();
      delete all[EXAM_KEY];
      saveExams(all);
      route();
    });

    var wrong = g.wrong;

    var rev = el("div", "block");
    rev.innerHTML = '<div class="block-head"><span class="block-ico">' + ico("check") + '</span><h3>' +
      (wrong.length ? 'غلطاتك (' + ar(wrong.length) + ')' : "مفيش ولا غلطة") + '</h3></div>';
    if (!wrong.length) {
      var ok = el("div", "explain");
      ok.innerHTML = "<p>كل الإجابات صح. اعدّل الوحدة دي خلصت فعلاً — تقدر تعدّي للوحدة التانية أول ما تنزل.</p>";
      rev.appendChild(ok);
    } else {
      var list = el("div", "rev");
      wrong.forEach(function (w) {
        var row = el("div", "rev-row");
        var pickTxt = w.pick == null ? "مجاوبتش" : w.it.opts[w.pick];
        row.innerHTML =
          '<p class="rev-q"><span class="rev-n">' + ar(w.i + 1) + '</span>' + inline(w.it.q) + '</p>' +
          '<p class="rev-line bad"><span class="tag">إجابتك</span>' + inline(pickTxt) + '</p>' +
          '<p class="rev-line good"><span class="tag">الصح</span>' + inline(w.it.opts[w.it.a]) + '</p>' +
          '<p class="rev-why">' + inline(w.it.why) + '</p>';
        list.appendChild(row);
      });
      rev.appendChild(list);
    }
    app.appendChild(rev);
  }


  /* ---------- unit 2 (فيديوهات) ---------- */
  function renderU2Home() {
    var app = $("#app");
    var hero = el("section", "hero");
    hero.innerHTML =
      '<span class="kicker"><span class="dot"></span>' + esc(U2.unit.part) + '</span>' +
      '<h1>' + esc(U2.unit.label) + ' — <em>' + esc(U2.unit.title) + '</em></h1>' +
      '<p class="lead">' + esc(U2.unit.tagline) + '</p>' +
      '<div class="hero-meta"><span class="chip"><strong>' + ar(U2.unit.lessons.length) + '</strong> دروس</span>' +
      '<span class="chip">فيديو لكل درس</span><span class="chip">نطق بالحروف العربية</span></div>';
    app.appendChild(hero);

    var note = el("div", "block");
    note.innerHTML = '<div class="explain"><p>' + esc(U2.unit.note) + '</p></div>';
    app.appendChild(note);

    var head = el("div", "section-head");
    head.innerHTML = '<h2>دروس الوحدة</h2><span>خمس فيديوهات، بالترتيب</span>';
    app.appendChild(head);

    var grid = el("div", "u2-grid");
    grid.style.cssText = "display:flex;flex-direction:row;flex-wrap:wrap;gap:14px;margin:6px 0 22px";
    U2.unit.lessons.forEach(function (l, i) {
      var a = el("a", "u2-card");
      a.style.cssText = "flex:1 1 260px;min-width:0;width:auto;max-width:360px;display:flex;flex-direction:column";
      a.href = "#/u2/" + l.id;
      a.innerHTML =
        '<span class="lnum">' + ar(i + 1) + '</span>' +
        '<h3>' + esc(l.title) + '</h3>' +
        '<p>' + esc(l.tagline) + '</p>' +
        '<span class="lmeta"><span class="pill ready">فيديو</span>' +
        '<span>' + esc(l.num) + '</span><span>' + esc(l.length) + '</span></span>';
      grid.appendChild(a);
    });
    app.appendChild(grid);

    var back = el("div", "block");
    back.innerHTML = '<div class="explain"><p><a class="btn-primary" href="#/">ارجع للرئيسية</a> ' +
      '<a class="btn-ghost" href="#/unit">الوحدة الأولى</a></p></div>';
    app.appendChild(back);
  }

  function renderU2Lesson(id) {
    var app = $("#app");
    var L = U2.lessons[id];
    if (!L) {
      app.innerHTML = '<div class="block"><div class="explain"><p>الدرس مش موجود.</p>' +
        '<p><a href="#/u2">ارجع للوحدة</a></p></div></div>';
      return;
    }
    var idx = U2.unit.lessons.map(function (l) { return l.id; }).indexOf(id);

    var crumb = el("div", "breadcrumb");
    crumb.innerHTML = '<a href="#/">الرئيسية</a><span>›</span><a href="#/u2">' + esc(U2.unit.label) + '</a>' +
      '<span>›</span><span>' + esc(L.num) + '</span>';
    app.appendChild(crumb);

    var hero = el("section", "lesson-hero");
    hero.innerHTML =
      '<span class="kicker">' + esc(L.num) + '</span>' +
      '<h1>' + esc(L.title) + '</h1>' +
      '<p class="lead">' + esc(L.tagline) + '</p>' +
      '<p class="goal"><strong>الهدف:</strong> ' + esc(L.goal) + '</p>';
    app.appendChild(hero);

    app.appendChild(videoBlock(L.video, L));

    if (L.bullets && L.bullets.length) {
      var b = el("div", "block");
      b.innerHTML = '<div class="block-head"><span class="block-ico">' + ico("book") + '</span>' +
        '<h3>اللي في الفيديو</h3></div><div class="explain">' +
        L.bullets.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + '</div>';
      app.appendChild(b);
    }

    if (L.keys && L.keys.length) {
      var k = el("div", "block");
      k.innerHTML = '<div class="block-head"><span class="block-ico">' + ico("sound") + '</span>' +
        '<h3>الفرنساوي اللي في الدرس</h3></div><div class="explain">' +
        L.keys.map(function (x) {
          return '<p><strong dir="ltr">' + esc(x.fr) + '</strong> ' +
            '<span class="ipa" dir="ltr">[' + esc(x.ipa) + ']</span> — ' + esc(x.ar) + '</p>';
        }).join("") + '</div>';
      app.appendChild(k);
    }

    var nav = el("div", "lesson-nav2");
    var prev = idx > 0 ? U2.unit.lessons[idx - 1] : null;
    var next = idx < U2.unit.lessons.length - 1 ? U2.unit.lessons[idx + 1] : null;
    nav.innerHTML =
      (prev ? '<a class="nav-prev" href="#/u2/' + prev.id + '">→ ' + esc(prev.num) + '</a>' : '<a class="nav-prev" href="#/u2">→ الوحدة</a>') +
      (next ? '<a class="nav-next" href="#/u2/' + next.id + '">' + esc(next.num) + ' ←</a>' : '<a class="nav-next" href="#/">الرئيسية ←</a>');
    app.appendChild(nav);
  }

  function stopTick() { if (examTick) { clearInterval(examTick); examTick = null; } }

  document.addEventListener("DOMContentLoaded", boot);
})();
