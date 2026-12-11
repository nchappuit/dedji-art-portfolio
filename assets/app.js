/* Dédji Chappuit — single mockup.
   Three kinds of view in one page: the home (opening + series as chapters), one page per work, and About.
   The address after # says which one: #w-sillage (a work), #s-walking (a chapter), #about, #contact. */
(function () {
  "use strict";

  var D = window.SITE;
  var doc = document;
  var byId = function (id) { return doc.getElementById(id); };
  var all = function (selector, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(selector)); };

  var seriesById = {}, workBySlug = {};
  D.series.forEach(function (s) { seriesById[s.id] = s; });
  D.works.forEach(function (w, i) { w.index = i; workBySlug[w.slug] = w; });

  // The work that opens each of these chapters with a presentation of its own.
  var FEATURED = { "the-cashew": "houendomabou", "unfixed": "a-space-within", "artists-book": "almost-nothing", "video": "untitled-video" };

  var SIZES_CARD = "(max-width: 599px) 44vw, (max-width: 1259px) 46vw, 400px";
  var SIZES_STAGE = "(max-width: 899px) 90vw, 640px";
  var SIZES_WORK = "(max-width: 899px) 92vw, 780px";

  /* ---------- small helpers ---------- */
  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // Her texts carry only <i> and <sup> marks; everything else is shown exactly as written.
  function rich(text) { return esc(text).replace(/&lt;(\/?)(i|sup)&gt;/g, "<$1$2>"); }
  function plain(text) { return String(text).replace(/<\/?(i|sup)>/g, ""); }
  function fixed(n) { return (Math.round(n * 10) / 10).toString(); }

  function titleHtml(w) { return "<i" + (w.lang ? ' lang="' + w.lang + '"' : "") + ">" + esc(w.title) + "</i>"; }
  function titleLine(w) { return titleHtml(w) + (w.year ? ", " + esc(w.year) : ""); }
  function plainTitle(w) { return w.title + (w.year ? ", " + w.year : ""); }
  function viewByLabel(w, label) {
    for (var i = 0; i < w.views.length; i++) if (w.views[i].label === label) return i;
    return 0;
  }

  // An image with a lighter file for lists and the full file for large displays.
  function picture(view, sizes, options) {
    options = options || {};
    return '<img src="' + view.thumb + '" srcset="' + view.thumb + " " + view.tw + "w, " + view.src + " " + view.w + 'w" sizes="' + sizes + '"' +
      ' width="' + view.w + '" height="' + view.h + '" alt="' + esc(options.alt != null ? options.alt : view.alt) + '"' +
      (options.eager ? "" : ' loading="lazy"') + ' decoding="async">';
  }

  // The little figure of 1.70 m beside the work, both drawn to the same scale.
  function scaleIcon(cm) {
    if (!cm) return "";
    var person = 170, box = 40, base = box - 2;
    var k = (box - 6) / Math.max(person, cm[0]);
    var p = person * k, h = Math.max(2, cm[0] * k), w = Math.max(2, cm[1] * k);
    var head = Math.max(1.8, p * 0.09), headY = base - p + head, shoulders = headY + head * 1.9, hips = base - p * 0.42;
    var width = Math.ceil(18 + w + 3);
    return '<svg width="' + width + '" height="' + box + '" viewBox="0 0 ' + width + " " + box + '" fill="none" role="img" aria-label="Size beside a figure of 1.70 m">' +
      "<title>Size beside a figure of 1.70 m</title>" +
      '<path d="M1 ' + base + "H" + (width - 1) + '" stroke="currentColor" stroke-opacity=".3"/>' +
      '<circle cx="8" cy="' + fixed(headY) + '" r="' + fixed(head) + '" stroke="currentColor" stroke-width="1.1"/>' +
      '<path d="M5 ' + fixed(shoulders) + "L11 " + fixed(shoulders) + "L10.5 " + fixed(hips) + "L12 " + base + "M5.5 " + fixed(hips) + "L4.5 " + base +
        '" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="18" y="' + fixed(base - h) + '" width="' + fixed(w) + '" height="' + fixed(h) + '" stroke="#DF561E" stroke-width="1.3" fill="rgba(223,86,30,.12)"/></svg>';
  }

  function shortDimensions(text) {
    var found = /(approx\.\s*)?\d+(?:\.\d+)?(?:\s*×\s*\d+(?:\.\d+)?){1,2}\s*cm/.exec(text);
    return found && text.length > 24 ? found[0] : text;
  }
  function dimensions(w) {
    if (!w.dimensions) return "";
    var short = shortDimensions(w.dimensions);
    var label = short === w.dimensions ? esc(short)
      : '<span class="long">' + esc(w.dimensions) + '</span><span class="short">' + esc(short) + "</span>";
    return '<p class="dims"><span>' + label + "</span>" + scaleIcon(w.cm) + "</p>";
  }
  function facts(w) {
    if (!w.dimensions) return esc(w.medium);
    return esc(w.medium) + (/^[A-Z]/.test(w.dimensions) ? ". " : ", ") + esc(w.dimensions);
  }
  function paragraphs(list) { return (list || []).map(function (p) { return "<p>" + rich(p) + "</p>"; }).join(""); }

  // Under each work: where it is and whether it can be had, with a way to ask about it.
  // Which works are no longer available is her own list, and so is the wording for them; the rest are in the studio.
  var STATUS = {
    available: { parts: ["Studio, London", "Available"], dot: true, ask: true },
    collection: { parts: ["Private Collection"], ask: false },
    // the installation and the video; where the line is short the wording folds before "&"
    loan: { parts: ["Institutional Loan", "& Site-Specific"], ask: true },
    edition: { parts: ["Exhibition Edition", "& Loan"], ask: true }
  };
  function statusHtml(w) {
    var state = STATUS[w.status];
    if (!state) return "";
    return '<p class="status status-' + w.status + '"><span class="status-dot" aria-hidden="true"></span><span class="status-text">' +
      state.parts.map(function (part) { return "<span>" + esc(part) + "</span>"; }).join(state.dot ? ' <span class="status-sep">·</span> ' : " ") + "</span></p>";
  }
  function mention(w) {
    var state = STATUS[w.status];
    if (!state) return "";
    return '<div class="mention">' + statusHtml(w) +
      (state.ask ? '<button type="button" class="inquire" data-inquire="' + w.slug + '" aria-label="Inquire about ' + esc(plainTitle(w)) +
        '"><span aria-hidden="true">+ </span>Inquire</button>' : "") + "</div>";
  }

  /* ---------- home: chapters ---------- */
  function card(w) {
    var chips = "";
    if (w.views.length > 1) {
      chips = '<div class="card-views" role="group" aria-label="Views of ' + esc(w.title) + '">' + w.views.slice(0, 4).map(function (v, i) {
        return '<button type="button" data-view="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(v.label) + "</button>";
      }).join("") + "</div>";
    }
    return '<article class="card" data-slug="' + w.slug + '">' +
      '<a class="card-img" href="#w-' + w.slug + '" tabindex="-1" aria-hidden="true">' + picture(w.views[0], SIZES_CARD, { alt: "" }) + "</a>" + chips +
      '<h3 class="card-title"><a href="#w-' + w.slug + '">' + titleLine(w) + "</a></h3>" +
      '<p class="card-medium">' + esc(w.medium) + '</p><div class="card-foot">' + dimensions(w) + mention(w) + "</div></article>";
  }

  function chapterTitle(s, count) {
    return '<h2 class="chapter-title" id="t-' + s.id + '">' + esc(s.title) + "</h2>" +
      '<p class="chapter-count">' + count + (count > 1 ? " works" : " work") + "</p>";
  }
  function chapterHead(s, count) {
    return '<header class="chapter-head"><div>' + chapterTitle(s, count) + "</div>" +
      (s.text ? '<p class="chapter-text">' + rich(s.text) + "</p>" : "") + "</header>";
  }

  // A work given room inside its chapter: its name, the work itself, then the words and controls.
  function feature(head, stage, body, lead) {
    return '<div class="feature' + (lead ? " lead" : "") + '"><div class="feature-head">' + head + '</div>' +
      '<div class="feature-stage">' + stage + '</div><div class="feature-body">' + body + "</div></div>";
  }
  function workHead(w) {
    return '<h3 class="feature-title">' + titleLine(w) + '</h3><p class="feature-facts">' + facts(w) + "</p>" + mention(w);
  }
  function pageLink(w) { return '<a class="more" href="#w-' + w.slug + '">The page of ' + titleHtml(w) + "</a>"; }

  // The cashew opens on Houendomabou, seen from three places.
  function stanceFeature(s, w, count) {
    return feature(
      chapterTitle(s, count),
      '<button type="button" class="stage-frame" id="stance-frame" aria-label="Enlarge ' + esc(w.title) + '">' + picture(w.views[0], SIZES_STAGE, { eager: true }) + "</button>" +
        '<p class="stage-note">' + titleLine(w) + ". " + facts(w) + "</p>" + mention(w),
      '<p class="chapter-text">' + rich(s.text) + "</p>" +
        '<div class="stance">' +
          '<p class="stance-head"><strong>Choose where you stand</strong><span>' + titleLine(w) + "</span></p>" +
          '<div class="stance-buttons" role="group" aria-label="Three points of view on ' + esc(w.title) + '">' +
            '<button type="button" data-stance="0" aria-pressed="true">I · From a distance</button>' +
            '<button type="button" data-stance="1" aria-pressed="false">II · From the side</button>' +
            '<button type="button" data-stance="2" aria-pressed="false">III · In the roots</button>' +
          "</div>" +
          '<div class="stance-caption" id="stance-caption" aria-live="polite"></div>' +
        "</div>" + pageLink(w),
      true);
  }

  // Unfixed opens on A Space Within, standing in its triangle.
  function prismFeature(w) {
    var panels = ["Panel I", "Panel II", "Panel III"].map(function (label) { return w.views[viewByLabel(w, label)]; });
    return feature(
      workHead(w),
      '<div class="prism" id="prism" tabindex="0" role="group" aria-label="The three panels of ' + esc(w.title) + ', arranged in a triangle. Use the left and right arrow keys to walk around.">' +
        '<div class="prism-scene" id="prism-scene">' + panels.map(function (v) {
          return '<div class="prism-face">' + picture(v, "240px") + "</div>";
        }).join("") + '<div class="prism-leg"></div><div class="prism-leg"></div><div class="prism-leg"></div></div>' +
        '<p class="prism-hint"><span id="prism-label">Panel I in view</span><span>Drag to walk around</span></p>' +
      "</div>" +
      '<div class="choices" role="group" aria-label="Turn the triptych">' + ["I", "II", "III"].map(function (n, i) {
        return '<button type="button" data-panel="' + i + '" aria-pressed="' + (i === 0) + '">Panel ' + n + "</button>";
      }).join("") + "</div>",
      '<div class="feature-words">' + paragraphs(w.text) + "</div>" + pageLink(w));
  }

  // The artist's book: from the closed book to the unfolded pages.
  var UNFOLD_ORDER = ["Closed book", "Main view", "Installation view", "View from the other side", "Unfolding the pages", "Drawn page", "Haiku page", "Unfolded"];
  function unfoldFeature(w) {
    var first = w.views[viewByLabel(w, UNFOLD_ORDER[0])];
    return feature(
      workHead(w),
      '<div class="unfold-stage"><button type="button" id="unfold-frame" aria-label="Enlarge this view of ' + esc(w.title) + '">' + picture(first, SIZES_STAGE) + "</button></div>",
      '<label class="unfold-label" for="unfold-range">Unfold the book: <strong id="unfold-name">' + esc(first.label) + "</strong></label>" +
        '<input class="unfold-range" id="unfold-range" type="range" min="0" max="' + (UNFOLD_ORDER.length - 1) + '" value="0" step="1">' +
        (w.quote ? '<blockquote class="haiku">' + w.quote.map(function (line) { return "<span>" + esc(line) + "</span>"; }).join("") + "</blockquote>" : "") +
        pageLink(w));
  }

  // A series made of a single work.
  /* ---------- the video, played in its parts ---------- */
  // She chose to show it through the ten horizontal parts she cut from it. They play one after the other,
  // so the work can be watched whole; the numbers let a visitor go to any part.
  function clock(seconds) {
    var s = Math.round(seconds);
    return Math.floor(s / 60) + " min " + ("0" + (s % 60)).slice(-2) + " s";
  }
  function filmHtml(w) {
    var parts = w.film.parts, groups = [];
    parts.forEach(function (part, i) {
      var last = groups[groups.length - 1];
      if (!last || last.question !== part.question) groups.push(last = { question: part.question, items: [] });
      last.items.push(i);
    });
    return '<div class="film" data-film="' + w.slug + '">' +
      '<div class="film-screen"><video class="film-video" controls playsinline preload="none" poster="' + w.views[0].src + '" src="' + parts[0].src +
        '" aria-label="' + esc(plainTitle(w)) + ', video"></video></div>' +
      '<p class="film-now" aria-live="polite"></p>' +
      '<div class="film-parts" role="group" aria-label="Parts of the video">' + groups.map(function (group) {
        return '<span class="film-group"><span class="film-q">Question ' + group.question + '</span><span class="film-row">' + group.items.map(function (i) {
          return '<button type="button" data-part="' + i + '" aria-pressed="false" aria-label="Part ' + (i + 1) + ", " + clock(parts[i].seconds) + '">' + (i + 1) + "</button>";
        }).join("") + "</span></span>";
      }).join("") + "</div></div>";
  }
  function initFilms(root) {
    all(".film", root).forEach(function (el) {
      var parts = workBySlug[el.getAttribute("data-film")].film.parts;
      var video = el.querySelector("video"), now = el.querySelector(".film-now"), buttons = all("[data-part]", el), at = 0;
      function show(i, play) {
        at = i;
        buttons.forEach(function (b, k) { b.setAttribute("aria-pressed", String(k === i)); });
        now.textContent = "Part " + (i + 1) + " of " + parts.length + " · " + clock(parts[i].seconds);
        if (video.getAttribute("src") !== parts[i].src) video.setAttribute("src", parts[i].src);
        if (play) { var started = video.play(); if (started && started.catch) started.catch(function () {}); }
      }
      buttons.forEach(function (b) {
        b.addEventListener("click", function () { show(Number(b.getAttribute("data-part")), true); });
      });
      // one part leads to the next; after the last, back to the first, at rest
      video.addEventListener("ended", function () {
        if (at + 1 < parts.length) show(at + 1, true);
        else { show(0, false); video.load(); }
      });
      show(0, false);
    });
  }
  function pauseFilms() { all(".film-video").forEach(function (video) { if (!video.paused) video.pause(); }); }

  function singleFeature(w) {
    return feature(
      workHead(w),
      w.film ? '<div class="stage-frame film-frame">' + filmHtml(w) + "</div>" :
      '<a class="stage-frame stage-link" href="#w-' + w.slug + '" aria-label="Open the page of ' + esc(plainTitle(w)) + '">' + picture(w.views[0], SIZES_STAGE, { alt: "" }) + "</a>",
      '<div class="feature-words">' + paragraphs((w.text || []).slice(0, 1)) + "</div>" +
        '<a class="more" href="#w-' + w.slug + '">Read about this work</a>');
  }

  function renderHome() {
    byId("opening-role").textContent = D.role;
    byId("opening-line").textContent = "“" + D.line + "”";
    var book = workBySlug["almost-nothing"];
    byId("opening-haiku").textContent = book && book.quote ? "“" + book.quote.join(" / ") + "”" : "";

    var links = D.series.map(function (s) { return '<a href="#s-' + s.id + '">' + esc(s.title) + "</a>"; });
    byId("series-index").innerHTML = links.join("");
    byId("menu-series").innerHTML = links.map(function (a) { return "<li>" + a + "</li>"; }).join("");

    byId("chapters").innerHTML = D.series.map(function (s) {
      var works = D.works.filter(function (w) { return w.series === s.id; });
      var star = workBySlug[FEATURED[s.id]];
      var rest = works.filter(function (w) { return w !== star; });
      var inner;
      if (s.id === "the-cashew" && star) inner = stanceFeature(s, star, works.length);
      else inner = chapterHead(s, works.length) + (star ? (s.id === "unfixed" ? prismFeature(star) : s.id === "artists-book" ? unfoldFeature(star) : singleFeature(star)) : "");
      return '<section class="chapter" id="s-' + s.id + '" aria-labelledby="t-' + s.id + '"><div class="wrap">' + inner +
        (rest.length ? '<div class="cards">' + rest.map(card).join("") + "</div>" : "") + "</div></section>";
    }).join("");

    initStance(); initPrism(); initUnfold(); initFilms(byId("view-home"));

    // On a card, the small buttons change the view shown.
    byId("chapters").addEventListener("click", function (event) {
      var chip = event.target.closest ? event.target.closest(".card-views button") : null;
      if (!chip) return;
      var cardEl = chip.closest(".card"), w = workBySlug[cardEl.getAttribute("data-slug")];
      var index = Number(chip.getAttribute("data-view"));
      cardEl.querySelector(".card-img").innerHTML = picture(w.views[index], SIZES_CARD, { alt: "", eager: true });
      all(".card-views button", cardEl).forEach(function (b) { b.setAttribute("aria-pressed", String(b === chip)); });
    });
  }

  function initStance() {
    var w = workBySlug.houendomabou, frame = byId("stance-frame"), caption = byId("stance-caption");
    if (!w || !frame) return;
    var side = viewByLabel(w, "Side view");
    var first = (w.text && w.text[0]) || "", cut = first.indexOf(". ");
    // Her own text, shared between the three places: the name, the canvas left unstretched, what the roots hold.
    var words = [
      cut > 0 ? [first.slice(0, cut + 1)] : [],
      (w.text || []).slice(1),
      cut > 0 ? [first.slice(cut + 2)] : [first]
    ];
    var current = 0;
    function show(n) {
      current = n;
      all("[data-stance]").forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-stance")) === n)); });
      // looked at closely, the canvas needs its full file
      frame.innerHTML = picture(w.views[n === 1 ? side : 0], n === 2 ? "1600px" : SIZES_STAGE, { eager: true });
      // the third place is the same canvas, looked at closely, low on the left
      if (n === 2) { var img = frame.querySelector("img"); img.getBoundingClientRect(); img.classList.add("in-roots"); }
      caption.innerHTML = paragraphs(words[n]);
      caption.hidden = !words[n].length;
    }
    all("[data-stance]").forEach(function (b) {
      b.addEventListener("click", function () { show(Number(b.getAttribute("data-stance"))); });
    });
    frame.addEventListener("click", function () { openLightbox(w, current === 1 ? side : 0, frame); });
    show(0);
  }

  function initPrism() {
    var box = byId("prism"), scene = byId("prism-scene"), label = byId("prism-label");
    if (!box) return;
    var buttons = all("[data-panel]"), angle = -18, dragging = false, startX = 0, startAngle = 0;
    function turn(deg, smooth) {
      angle = deg;
      scene.style.transition = smooth ? "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)" : "none";
      scene.style.transform = "rotateX(-4deg) rotateY(" + angle.toFixed(1) + "deg)";
      var around = (((-Math.round(angle)) % 360) + 360) % 360;
      var panel = around >= 60 && around < 180 ? 1 : around >= 180 && around < 300 ? 2 : 0;
      label.textContent = "Panel " + ["I", "II", "III"][panel] + " in view";
      buttons.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === panel)); });
    }
    box.addEventListener("pointerdown", function (event) {
      dragging = true; startX = event.clientX; startAngle = angle;
      if (box.setPointerCapture) box.setPointerCapture(event.pointerId);
    });
    box.addEventListener("pointermove", function (event) { if (dragging) turn(startAngle + (event.clientX - startX) * 0.55, false); });
    ["pointerup", "pointercancel"].forEach(function (type) { box.addEventListener(type, function () { dragging = false; }); });
    box.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") { turn(angle + 30, true); event.preventDefault(); }
      if (event.key === "ArrowRight") { turn(angle - 30, true); event.preventDefault(); }
    });
    buttons.forEach(function (b, i) { b.addEventListener("click", function () { turn(-120 * i, true); }); });
    turn(-18, false);
  }

  function initUnfold() {
    var w = workBySlug["almost-nothing"], range = byId("unfold-range"), frame = byId("unfold-frame"), name = byId("unfold-name");
    if (!w || !range) return;
    function index() { return viewByLabel(w, UNFOLD_ORDER[Number(range.value)]); }
    range.addEventListener("input", function () {
      var view = w.views[index()];
      frame.innerHTML = picture(view, SIZES_STAGE, { eager: true });
      name.textContent = view.label;
    });
    frame.addEventListener("click", function () { openLightbox(w, index(), frame); });
  }

  /* ---------- one page per work ---------- */
  function renderWork(w) {
    var s = seriesById[w.series];
    // "Private collection" is already said by the line under the dimensions
    var notes = (w.notes || []).filter(function (n) { return !(w.status === "collection" && /^private collection\.?$/i.test(n)); });
    var before = D.works[w.index - 1], after = D.works[w.index + 1];
    var film = !!w.film;      // the video plays in place of the main picture; its stills open enlarged
    var thumbs = w.views.length > 1 ? '<div class="work-thumbs" role="group" aria-label="Views">' + w.views.map(function (v, i) {
      return '<button type="button" data-thumb="' + i + '"' + (film ? "" : ' aria-pressed="' + (i === 0) + '"') + ' aria-label="' + (film ? "Enlarge: " : "") + esc(v.label) +
        '"><img src="' + v.thumb + '" alt="" loading="lazy" decoding="async"></button>';
    }).join("") + "</div>" : "";

    byId("view-work").innerHTML = '<article class="work wrap" aria-labelledby="work-title">' +
      '<a class="back" href="#s-' + s.id + '">← ' + esc(s.title) + "</a>" +
      '<div class="work-grid">' +
        "<div>" +
          (film ? '<div class="work-main film-frame">' + filmHtml(w) + "</div>" :
            '<button type="button" class="work-main" id="work-main" aria-label="Enlarge">' + picture(w.views[0], SIZES_WORK, { eager: true }) + "</button>") +
          '<p class="work-view" id="work-view">' + (!film && w.views.length > 1 ? esc(w.views[0].label) : "") + "</p>" + thumbs +
        "</div>" +
        '<div class="work-info">' +
          '<h1 class="work-title" id="work-title" tabindex="-1">' + titleHtml(w) + "</h1>" +
          '<p class="work-facts">' + (w.year ? esc(w.year) + "<br>" : "") + esc(w.medium) + "</p>" +
          dimensions(w) + mention(w) +
          (w.text || w.quote ? '<div class="work-text">' + paragraphs(w.text) +
            (w.quote ? '<blockquote class="haiku">' + w.quote.map(function (line) { return "<span>" + esc(line) + "</span>"; }).join("") + "</blockquote>" : "") + "</div>" : "") +
          (notes.length ? '<ul class="work-notes">' + notes.map(function (n) { return "<li>" + rich(n) + "</li>"; }).join("") + "</ul>" : "") +
        "</div>" +
      "</div>" +
      '<nav class="work-pager" aria-label="Other works">' +
        (before ? '<a href="#w-' + before.slug + '"><small>Previous</small><span>' + titleLine(before) + "</span></a>" : "") +
        (after ? '<a href="#w-' + after.slug + '"><small>Next</small><span>' + titleLine(after) + "</span></a>" : "") +
      "</nav></article>";

    var shown = 0, main = byId("work-main");
    all("[data-thumb]").forEach(function (b) {
      b.addEventListener("click", function () {
        shown = Number(b.getAttribute("data-thumb"));
        if (film) { openLightbox(w, shown, b); return; }
        main.innerHTML = picture(w.views[shown], SIZES_WORK, { eager: true });
        byId("work-view").textContent = w.views[shown].label;
        all("[data-thumb]").forEach(function (other) { other.setAttribute("aria-pressed", String(other === b)); });
      });
    });
    if (main) main.addEventListener("click", function () { openLightbox(w, shown, main); });
    if (film) initFilms(byId("view-work"));
    doc.title = plain(plainTitle(w)) + " — " + D.artist;
  }

  /* ---------- about ---------- */
  function renderAbout() {
    var sillage = workBySlug.sillage, windowView = sillage ? sillage.views[viewByLabel(sillage, "Exhibition gallery window")] : null;
    byId("view-about").innerHTML = '<article class="about wrap" aria-labelledby="about-title">' +
      '<h1 class="about-title" id="about-title" tabindex="-1">About</h1>' +
      '<div class="about-grid">' +
        '<div class="statement">' + paragraphs(D.statement) +
          '<ol class="statement-notes">' + D.statementNotes.map(function (n) { return "<li>" + rich(n) + "</li>"; }).join("") + "</ol></div>" +
        "<div>" +
          (windowView ? '<figure class="about-figure">' + picture(windowView, "(max-width: 899px) 92vw, 560px") +
            "<figcaption><i>Sillage</i>, solo exhibition, Galerie de l’Europe, Paris, 2026</figcaption></figure>" : "") +
          '<p class="about-bio">' + rich(D.bio) + "</p>" +
          D.cv.map(function (section) {
            return '<section class="cv-section"><h3>' + esc(section.heading) + "</h3><ul>" + section.rows.map(function (row) {
              return '<li><span class="cv-year">' + esc(row.year) + "</span><span>" + rich(row.text) + "</span></li>";
            }).join("") + "</ul></section>";
          }).join("") +
          '<p class="collections">' + rich(D.collections) + "</p>" +
        "</div>" +
      "</div></article>";
  }

  function renderFoot() {
    var email = byId("foot-email"), insta = byId("foot-instagram");
    email.href = "mailto:" + D.email; email.textContent = D.email;
    insta.href = D.instagram.url; insta.target = "_blank"; insta.textContent = "Instagram " + D.instagram.handle;
    var yt = byId("foot-youtube");
    if (yt && D.youtube) { yt.href = D.youtube.url; yt.target = "_blank"; yt.textContent = "YouTube " + D.youtube.handle; }
    byId("foot-note").textContent = D.origin;
    // One work beside the contact details, on the Contact page only (the band at the foot of the other pages stays as it is).
    var art = D.contactWork && D.works.filter(function (w) { return w.slug === D.contactWork; })[0];
    if (art) {
      byId("foot-art").innerHTML = '<a href="#w-' + art.slug + '">' + picture(art.views[0], "(max-width: 899px) 88vw, 560px") + "</a>" +
        '<figcaption><a href="#w-' + art.slug + '">' + titleLine(art) + "</a></figcaption>";
      byId("contact").classList.add("has-art");
    }
  }

  /* ---------- enlarged view ---------- */
  var box = byId("lightbox"), boxStage = byId("lightbox-stage"), boxImg = byId("lightbox-img");
  var boxState = { work: null, index: 0, opener: null };
  function showInBox() {
    var w = boxState.work, v = w.views[boxState.index], many = w.views.length > 1;
    boxStage.classList.remove("zoomed");
    boxImg.src = v.src; boxImg.alt = v.alt;
    byId("lightbox-label").innerHTML = titleLine(w) + (many ? "<br>" + esc(v.label) : "");
    byId("lightbox-nav").hidden = !many;
    byId("lightbox-count").textContent = (boxState.index + 1) + " / " + w.views.length;
  }
  function openLightbox(w, index, opener) {
    boxState = { work: w, index: index, opener: opener };
    box.hidden = false; doc.body.classList.add("locked");
    showInBox(); byId("lightbox-close").focus();
  }
  function closeLightbox(quiet) {
    if (box.hidden) return;
    box.hidden = true; doc.body.classList.remove("locked"); boxImg.removeAttribute("src");
    if (!quiet && boxState.opener && boxState.opener.focus) boxState.opener.focus();
  }
  function stepInBox(by) {
    var n = boxState.work.views.length;
    boxState.index = (boxState.index + by + n) % n; showInBox();
  }
  byId("lightbox-close").addEventListener("click", function () { closeLightbox(); });
  byId("lightbox-prev").addEventListener("click", function () { stepInBox(-1); });
  byId("lightbox-next").addEventListener("click", function () { stepInBox(1); });
  // A click on the image looks closer, around the place clicked; another click steps back.
  boxStage.addEventListener("click", function (event) {
    if (event.target !== boxImg) { closeLightbox(); return; }
    var r = boxImg.getBoundingClientRect(), fx = (event.clientX - r.left) / r.width, fy = (event.clientY - r.top) / r.height;
    var zoomed = boxStage.classList.toggle("zoomed");
    if (zoomed) {
      var z = boxImg.getBoundingClientRect();
      boxStage.scrollLeft = z.width * fx - boxStage.clientWidth / 2;
      boxStage.scrollTop = z.height * fy - boxStage.clientHeight / 2;
    }
  });

  /* ---------- the rebar down the side ---------- */
  // Same drawing as in the first mockup: a rod that runs down the left margin, bends a little
  // before the middle of the window, and casts a wider, paler shadow to its right.
  function drawRail() {
    var width = doc.documentElement.clientWidth, height = window.innerHeight;
    var margin = parseFloat(getComputedStyle(byId("bar")).paddingLeft) || 20;      // where the page's column starts
    var wide = width >= 900;
    var x = wide ? Math.round(Math.min(width * 0.032, margin * 0.3)) : 6;
    var bend = wide ? Math.round(Math.min(22, margin * 0.22)) : 6;
    var cast = wide ? Math.min(9.4, margin * 0.1) : 3;
    function rod(left) {
      return "M" + left + " 0V" + (height * 0.42).toFixed(1) + "L" + (left + bend) + " " + (height * 0.46).toFixed(1) + "V" + (height + 600);
    }
    var shadow = byId("rail-shadow"), steel = byId("rail-steel");
    shadow.setAttribute("d", rod(x + cast)); shadow.setAttribute("stroke-width", wide ? 9 : 5);
    steel.setAttribute("d", rod(x)); steel.setAttribute("stroke-width", wide ? 2.5 : 2);
  }
  drawRail();
  window.addEventListener("resize", drawRail);

  /* ---------- asking about a work ---------- */
  var ask = byId("inquiry"), askOpener = null;
  function openInquiry(w, opener) {
    askOpener = opener || null;
    byId("inquiry-title").innerHTML = "Inquire about " + titleHtml(w);
    byId("inquiry-work").innerHTML = '<span class="inquiry-thumb"><img src="' + w.views[0].thumb + '" alt=""></span>' +
      '<div><p class="inquiry-facts">' + (w.year ? esc(w.year) + ". " : "") + facts(w) + "</p>" + statusHtml(w) + "</div>";
    byId("inquiry-email").textContent = D.email;
    byId("inquiry-write").href = "mailto:" + D.email + "?subject=" + encodeURIComponent("Inquiry: " + plainTitle(w));
    byId("inquiry-done").textContent = "";
    ask.hidden = false; doc.body.classList.add("locked");
    byId("inquiry-title").focus();
  }
  function closeInquiry(quiet) {
    if (ask.hidden) return;
    ask.hidden = true; doc.body.classList.remove("locked");
    if (!quiet && askOpener && doc.contains(askOpener)) askOpener.focus();
    askOpener = null;
  }
  doc.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest("[data-inquire]") : null;
    var w = button ? workBySlug[button.getAttribute("data-inquire")] : null;
    if (w) openInquiry(w, button);
  });
  byId("inquiry-close").addEventListener("click", function () { closeInquiry(); });
  ask.addEventListener("click", function (event) { if (event.target === ask) closeInquiry(); });
  byId("inquiry-copy").addEventListener("click", function () {
    var done = byId("inquiry-done"), address = byId("inquiry-email");
    // Where copying is not allowed, the address is selected so that it can be copied by hand.
    function select() {
      try {
        var range = doc.createRange(), selection = window.getSelection();
        range.selectNodeContents(address); selection.removeAllRanges(); selection.addRange(range);
      } catch (error) { /* the address stays readable */ }
      done.textContent = "The address is selected: copy it from here.";
    }
    try { navigator.clipboard.writeText(D.email).then(function () { done.textContent = "Address copied."; }, select); }
    catch (error) { select(); }
  });
  // Tab stays inside the panel while it is open.
  ask.addEventListener("keydown", function (event) {
    if (event.key !== "Tab") return;
    var stops = all("a[href], button", ask), first = stops[0], last = stops[stops.length - 1], at = doc.activeElement;
    if (event.shiftKey && (at === first || at === byId("inquiry-title"))) { last.focus(); event.preventDefault(); }
    else if (!event.shiftKey && at === last) { first.focus(); event.preventDefault(); }
  });

  /* ---------- menu (phone) ---------- */
  var menu = byId("menu");
  function openMenu() { menu.hidden = false; doc.body.classList.add("locked"); byId("menu-close").focus(); }
  function closeMenu(quiet) {
    if (menu.hidden) return;
    menu.hidden = true; doc.body.classList.remove("locked");
    if (!quiet) byId("menu-open").focus();
  }
  byId("menu-open").addEventListener("click", openMenu);
  byId("menu-close").addEventListener("click", function () { closeMenu(); });
  menu.addEventListener("click", function (event) { if (event.target.closest && event.target.closest("a")) closeMenu(true); });

  doc.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { if (!ask.hidden) closeInquiry(); else if (!box.hidden) closeLightbox(); else closeMenu(); }
    if (!box.hidden && event.key === "ArrowLeft") stepInBox(-1);
    if (!box.hidden && event.key === "ArrowRight") stepInBox(1);
  });

  /* ---------- which view is shown ---------- */
  var views = { home: byId("view-home"), work: byId("view-work"), about: byId("view-about") };
  var current = "home", homeScroll = 0, aboutReady = false;
  var opening = doc.querySelector(".opening"), openingName = doc.querySelector(".opening-name");

  function jump(y) { window.scrollTo({ top: y, left: 0, behavior: "instant" }); }
  function show(name) {
    if (current === "home" && name !== "home") homeScroll = window.scrollY;
    Object.keys(views).forEach(function (key) { views[key].hidden = key !== name; });
    doc.body.classList.toggle("contact-page", name === "contact");   // Contact: the contact band alone, as a page of its own
    current = name;
  }
  // The bar is light-on-dark while the opening or the Contact page is behind it, dark-on-light everywhere else.
  function paintBar() {
    var overOpening = current === "home" && window.scrollY < opening.offsetHeight - 56;
    var nameOnScreen = current === "home" && openingName.getBoundingClientRect().bottom > 56;
    doc.body.classList.toggle("at-opening", nameOnScreen);      // the large name is on screen: the bar does not repeat it
    doc.body.classList.toggle("over-dark", overOpening || current === "contact");
  }
  function markLinks(hash) {
    all(".bar-links a").forEach(function (a) {
      var target = a.getAttribute("href").slice(1);
      var on = ((target === "about" || target === "contact") && hash === target) || (target.indexOf("s-") === 0 && (hash.indexOf("s-") === 0 || hash.indexOf("w-") === 0));
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }

  function route() {
    var hash = decodeURIComponent(location.hash.replace(/^#/, ""));
    var back = !!(history.state && history.state.seen);
    if (!back) { try { history.replaceState({ seen: true }, ""); } catch (error) { /* no history here: nothing to restore */ } }
    closeLightbox(true); closeMenu(true); closeInquiry(true); pauseFilms();
    var w = hash.indexOf("w-") === 0 ? workBySlug[hash.slice(2)] : null;
    if (w) {
      renderWork(w); show("work"); jump(0);
      byId("work-title").focus({ preventScroll: true });
    } else if (hash === "about") {
      if (!aboutReady) { renderAbout(); aboutReady = true; }
      show("about"); jump(0); doc.title = "About — " + D.artist;
      byId("about-title").focus({ preventScroll: true });
    } else if (hash === "contact") {
      show("contact"); jump(0); doc.title = "Contact — " + D.artist;
      byId("contact-title").focus({ preventScroll: true });
    } else {
      var wasHome = current === "home";
      show("home"); doc.title = D.artist + ", painter and sculptor";
      var chapter = hash.indexOf("s-") === 0 ? byId(hash) : null;
      if (!wasHome && back) jump(homeScroll);                 // back from a work: where the visitor was
      else if (chapter && !wasHome) chapter.scrollIntoView({ behavior: "instant", block: "start" });
      else if (!chapter && !wasHome) jump(0);
    }
    markLinks(hash); paintBar();
  }

  window.addEventListener("hashchange", route);
  window.addEventListener("scroll", paintBar, { passive: true });
  window.addEventListener("resize", paintBar);

  renderHome(); renderFoot(); route();
})();
