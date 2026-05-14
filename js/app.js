// ─── State ────────────────────────────────────────────────────────────────────
const state = {
  lang: "en",
  testament: "OT",
  currentBook: null,
  currentChapter: 1,
};

// ─── Translation helper ───────────────────────────────────────────────────────
function t(key) {
  return (TRANSLATIONS[state.lang] || TRANSLATIONS.en)[key] || TRANSLATIONS.en[key] || key;
}

function bookName(book) {
  if (state.lang === "th" && BOOK_TH[book.name]) return BOOK_TH[book.name].name;
  return book.name;
}

function bookIntro(book) {
  if (state.lang === "th" && BOOK_TH[book.name]) return BOOK_TH[book.name].intro;
  return book.intro;
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initTabs();
  initLangToggle();
  renderBookList("OT");
  renderTimeline();
  renderMap();
  initSearch();
  bindTestamentTabs();
  bindChapterNav();
  bindQuickLinks();
});

// ─── Language Toggle ──────────────────────────────────────────────────────────
function initLangToggle() {
  const btn = document.getElementById("lang-toggle");
  if (!btn) return;
  btn.addEventListener("click", () => {
    state.lang = state.lang === "en" ? "th" : "en";
    btn.textContent = state.lang === "en" ? "ไทย" : "EN";
    btn.title = state.lang === "en" ? "Switch to Thai" : "สลับเป็นภาษาอังกฤษ";
    updateStaticText();
    renderBookList(state.testament || "OT");
    renderTimeline();
    if (state.currentBook) {
      loadChapter(state.currentBook.id, state.currentChapter);
    } else {
      renderWelcome();
    }
  });
}

function updateStaticText() {
  // nav buttons
  document.querySelector('[data-tab="reader"]').textContent   = t("navRead");
  document.querySelector('[data-tab="search"]').textContent   = t("navSearch");
  document.querySelector('[data-tab="timeline"]').textContent = t("navTimeline");
  document.querySelector('[data-tab="maps"]').textContent     = t("navMaps");
  // testament tabs
  document.querySelector('[data-testament="OT"]').textContent = t("oldTestament");
  document.querySelector('[data-testament="NT"]').textContent = t("newTestament");
  // breadcrumb if no book loaded
  if (!state.currentBook) {
    document.getElementById("location-breadcrumb").textContent = t("selectBook");
  }
  // commentary header
  document.querySelector(".commentary-header h3").textContent = t("verseCommentary");
  // search
  document.querySelector(".search-header h2").textContent = t("searchTitle");
  document.getElementById("search-input").placeholder     = t("searchPlaceholder");
  document.querySelector(".search-header .themes-label").textContent = t("themesLabel");
  updateSuggestionChips();
  // timeline
  document.querySelector("#tab-timeline .section-title").textContent = t("timelineTitle");
  document.querySelector("#tab-timeline .section-desc").textContent  = t("timelineDesc");
  // maps
  document.querySelector("#tab-maps .section-title").textContent = t("mapsTitle");
  document.querySelector("#tab-maps .section-desc").textContent  = t("mapsDesc");
  // version badge
  const vb = document.getElementById("version-badge");
  if (vb) vb.textContent = t("bibleVersion");
}

function updateSuggestionChips() {
  const chips = document.querySelectorAll(".suggestion-chip");
  const themeKeys = ["tLove","tFaith","tHope","tGrace","tPeace","tPrayer","tWisdom","tStrength","tForgiveness","tSalvation"];
  chips.forEach((chip, i) => {
    if (themeKeys[i]) chip.textContent = t(themeKeys[i]);
  });
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function initTabs() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    });
  });
}

// ─── Testament Tabs ───────────────────────────────────────────────────────────
function bindTestamentTabs() {
  document.querySelectorAll(".testament-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".testament-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.testament = btn.dataset.testament;
      renderBookList(btn.dataset.testament);
    });
  });
}

// ─── Book List ────────────────────────────────────────────────────────────────
function renderBookList(testament) {
  state.testament = testament;
  const list = document.getElementById("book-list");
  const books = BIBLE_BOOKS.filter(b => b.testament === testament);
  let curCat = "";
  list.innerHTML = books.map(book => {
    let hdr = "";
    if (book.category !== curCat) {
      curCat = book.category;
      hdr = `<div class="book-category">${t(book.category)}</div>`;
    }
    const displayName = bookName(book);
    const isActive = state.currentBook && state.currentBook.name === book.name ? " active" : "";
    return `${hdr}<button class="book-item${isActive}" data-book="${book.name}" data-id="${book.id}">${displayName}</button>`;
  }).join("");

  list.querySelectorAll(".book-item").forEach(btn => {
    btn.addEventListener("click", () => {
      list.querySelectorAll(".book-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      selectBook(btn.dataset.book, btn.dataset.id);
    });
  });
}

// ─── Book Selection ───────────────────────────────────────────────────────────
function selectBook(bookName, bookId) {
  state.currentBook = { name: bookName, id: bookId };
  state.currentChapter = 1;
  const bookData = BIBLE_BOOKS.find(b => b.name === bookName);

  const container = document.getElementById("verse-container");
  container.innerHTML = `<div class="loading-spinner">${t("loading")}…</div>`;

  const controls = document.getElementById("chapter-controls");
  const select = document.getElementById("chapter-select");
  controls.style.display = "flex";
  select.innerHTML = Array.from({ length: bookData.chapters }, (_, i) =>
    `<option value="${i + 1}">${t("chapter")} ${i + 1}</option>`
  ).join("");

  updateBreadcrumb();
  loadChapter(bookId, 1);
}

// ─── Chapter Loading ──────────────────────────────────────────────────────────
async function loadChapter(bookId, chapter) {
  const container = document.getElementById("verse-container");
  const bookData  = BIBLE_BOOKS.find(b => b.id === bookId);
  container.innerHTML = `<div class="loading-spinner">${t("loading")} ${t("chapter").toLowerCase()} ${chapter}…</div>`;

  try {
    let verses;
    if (state.lang === "th") {
      verses = await loadChapterThai(bookId, chapter);
    } else {
      verses = await loadChapterEn(bookId, chapter);
    }
    renderChapter(bookData, chapter, verses);
  } catch (err) {
    container.innerHTML = `<div class="loading-spinner" style="color:#c94040">${t("loadError")}</div>`;
  }
}

async function loadChapterEn(bookId, chapter) {
  const resp = await fetch(`https://bible-api.com/${bookId}+${chapter}?translation=kjv`);
  if (!resp.ok) throw new Error("API error");
  const data = await resp.json();
  return (data.verses || []).map(v => ({ verse: v.verse, text: v.text.trim() }));
}

async function loadChapterThai(bookId, chapter) {
  const bookData = BIBLE_BOOKS.find(b => b.id === bookId);
  if (!bookData) throw new Error("Unknown book");
  const thData = BOOK_TH[bookData.name];
  if (!thData) throw new Error("No Thai data");
  const num = thData.num;

  // Primary: getbible.net v2 — CORS-friendly, has Thai translation
  try {
    const resp = await fetch(`https://api.getbible.net/v2/thai/${num}/${chapter}.json`);
    if (resp.ok) {
      const data = await resp.json();
      const verses = Object.values(data.verses || {})
        .map(v => ({ verse: parseInt(v.verse), text: v.text.trim() }))
        .sort((a, b) => a.verse - b.verse);
      if (verses.length > 0) return verses;
    }
  } catch (_) { /* fall through */ }

  // Fallback: bolls.life TNCV
  try {
    const resp2 = await fetch(`https://bolls.life/get-passage/TNCV/${num}/${chapter}/`);
    if (resp2.ok) {
      const data2 = await resp2.json();
      if (Array.isArray(data2) && data2.length > 0)
        return data2.map(v => ({ verse: parseInt(v.verse), text: v.text }));
    }
  } catch (_) { /* fall through */ }

  throw new Error("Thai Bible unavailable");
}

function renderChapter(bookData, chapter, verses) {
  const container = document.getElementById("verse-container");
  const intro = bookIntro(bookData);
  const displayName = state.lang === "th" && BOOK_TH[bookData.name]
    ? BOOK_TH[bookData.name].name
    : bookData.name;

  let html = `
    <div class="book-intro">
      <h2 class="book-intro-title">${displayName}</h2>
      <p class="book-intro-text">${intro}</p>
    </div>
    <div class="verses-wrapper">
      <div class="chapter-block">
        <h3 class="chapter-title">${t("chapter")} ${chapter}</h3>
  `;

  verses.forEach(v => {
    const key = `${bookData.name}:${chapter}:${v.verse}`;
    const commentary = state.lang === "th"
      ? THAI_COMMENTARY[key]
      : VERSE_COMMENTARY[key];
    const hasCom = !!commentary;

    html += `
      <p class="verse${hasCom ? " has-commentary" : ""}"
         data-verse="${v.verse}" data-chapter="${chapter}" data-book="${bookData.name}">
        <span class="verse-num">${v.verse}</span>
        <span class="verse-text">${v.text}</span>
      </p>`;
  });

  html += `</div></div>`;
  container.innerHTML = html;
  container.scrollTop = 0;

  container.querySelectorAll(".verse").forEach(el => {
    el.addEventListener("click", () => {
      container.querySelectorAll(".verse").forEach(e => e.classList.remove("selected"));
      el.classList.add("selected");
      const verseNum = parseInt(el.dataset.verse);
      const text = el.querySelector(".verse-text").textContent;
      showCommentary(bookData.name, chapter, verseNum, text);
    });
  });
}

function renderWelcome() {
  const container = document.getElementById("verse-container");
  container.innerHTML = buildWelcomeHTML();
  bindQuickLinksInContainer(container);
}

function buildWelcomeHTML() {
  return `
    <div class="welcome-screen">
      <div class="welcome-icon">✦</div>
      <h2>${t("welcomeTitle")}</h2>
      <p>${t("welcomeDesc")}</p>
      <div class="quick-links">
        <h3>${t("popularPassages")}</h3>
        <button class="quick-link" data-book="John" data-chapter="3">${t("ql1")}</button>
        <button class="quick-link" data-book="Psalms" data-chapter="23">${t("ql2")}</button>
        <button class="quick-link" data-book="Genesis" data-chapter="1">${t("ql3")}</button>
        <button class="quick-link" data-book="Romans" data-chapter="8">${t("ql4")}</button>
        <button class="quick-link" data-book="Matthew" data-chapter="5">${t("ql5")}</button>
        <button class="quick-link" data-book="Isaiah" data-chapter="53">${t("ql6")}</button>
        <button class="quick-link" data-book="1 Corinthians" data-chapter="13">${t("ql7")}</button>
        <button class="quick-link" data-book="Revelation" data-chapter="21">${t("ql8")}</button>
      </div>
    </div>`;
}

// ─── Commentary ───────────────────────────────────────────────────────────────
function showCommentary(book, chapter, verse, text) {
  const panel   = document.getElementById("commentary-content");
  const key     = `${book}:${chapter}:${verse}`;
  const comData = state.lang === "th" ? THAI_COMMENTARY[key] : VERSE_COMMENTARY[key];
  const ref     = `${book} ${chapter}:${verse}`;

  if (comData) {
    const ctxLabel  = t("historicalContext");
    const xrefLabel = t("crossReferences");
    panel.innerHTML = `
      <div class="commentary-ref">${ref}</div>
      <div class="commentary-verse-text">"${text}"</div>
      <h4 class="commentary-subtitle">${comData.title}</h4>
      <p class="commentary-body">${comData.commentary}</p>
      ${comData.context ? `<h5 class="commentary-label">${ctxLabel}</h5><p class="commentary-body">${comData.context}</p>` : ""}
      ${comData.crossRefs ? `
        <h5 class="commentary-label">${xrefLabel}</h5>
        <ul class="cross-refs">
          ${comData.crossRefs.map(r => `<li class="cross-ref-item" data-ref="${r}">${r}</li>`).join("")}
        </ul>` : ""}
    `;
    panel.querySelectorAll(".cross-ref-item").forEach(el => {
      el.addEventListener("click", () => loadRefFromString(el.dataset.ref));
    });
  } else {
    panel.innerHTML = `
      <div class="commentary-ref">${ref}</div>
      <div class="commentary-verse-text">"${text}"</div>
      <p class="commentary-body commentary-hint">${t("noCommentary")}</p>
    `;
  }
}

function loadRefFromString(refStr) {
  const match = refStr.match(/^(\d?\s?[A-Za-z฀-๿]+(?:\s[A-Za-z฀-๿]+)?)\s+(\d+)(?::(\d+))?/);
  if (!match) return;
  const bName = match[1].trim();
  const chap  = parseInt(match[2]);
  const bData = BIBLE_BOOKS.find(b =>
    b.name.toLowerCase().startsWith(bName.toLowerCase()) ||
    b.name.toLowerCase() === bName.toLowerCase()
  );
  if (!bData) return;
  switchToReader(bData.name, bData.id, chap);
}

// ─── Chapter Navigation ───────────────────────────────────────────────────────
function bindChapterNav() {
  document.getElementById("prev-chapter").addEventListener("click", () => {
    if (!state.currentBook || state.currentChapter <= 1) return;
    state.currentChapter--;
    updateChapterSelector();
    updateBreadcrumb();
    loadChapter(state.currentBook.id, state.currentChapter);
  });
  document.getElementById("next-chapter").addEventListener("click", () => {
    if (!state.currentBook) return;
    const bd = BIBLE_BOOKS.find(b => b.name === state.currentBook.name);
    if (state.currentChapter >= bd.chapters) return;
    state.currentChapter++;
    updateChapterSelector();
    updateBreadcrumb();
    loadChapter(state.currentBook.id, state.currentChapter);
  });
  document.getElementById("chapter-select").addEventListener("change", function () {
    state.currentChapter = parseInt(this.value);
    updateBreadcrumb();
    loadChapter(state.currentBook.id, state.currentChapter);
  });
}

function updateChapterSelector() {
  document.getElementById("chapter-select").value = state.currentChapter;
}

function updateBreadcrumb() {
  const bc = document.getElementById("location-breadcrumb");
  if (state.currentBook) {
    const displayName = state.lang === "th" && BOOK_TH[state.currentBook.name]
      ? BOOK_TH[state.currentBook.name].name
      : state.currentBook.name;
    bc.textContent = `${displayName}  ›  ${t("chapter")} ${state.currentChapter}`;
  } else {
    bc.textContent = t("selectBook");
  }
}

// ─── Quick Links ──────────────────────────────────────────────────────────────
function bindQuickLinks() {
  bindQuickLinksInContainer(document);
}

function bindQuickLinksInContainer(container) {
  container.querySelectorAll(".quick-link").forEach(btn => {
    btn.addEventListener("click", () => {
      const bName = btn.dataset.book;
      const chap  = parseInt(btn.dataset.chapter);
      const bData = BIBLE_BOOKS.find(b => b.name === bName);
      if (!bData) return;
      switchToReader(bName, bData.id, chap);
    });
  });
}

// ─── Search ───────────────────────────────────────────────────────────────────
function initSearch() {
  const input = document.getElementById("search-input");
  const btn   = document.getElementById("search-btn");
  const doSearch = () => runSearch(input.value.trim());
  btn.addEventListener("click", doSearch);
  input.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });

  const themeKeys = ["love","faith","hope","grace","peace","prayer","wisdom","strength","forgiveness","salvation"];
  document.querySelectorAll(".suggestion-chip").forEach((chip, i) => {
    chip.dataset.query = themeKeys[i];
    chip.addEventListener("click", () => {
      input.value = chip.dataset.query;
      runSearch(chip.dataset.query);
    });
  });
}

async function runSearch(query) {
  if (!query) return;
  const resultsEl = document.getElementById("search-results");
  resultsEl.innerHTML = `<div class="loading-spinner">${t("searching")}</div>`;

  // 1. Verse reference
  const refMatch = query.match(/^(\d?\s?[A-Za-z]+(?:\s[A-Za-z]+)?)\s+(\d+)(?::(\d+))?$/i);
  if (refMatch) {
    const bName = refMatch[1].trim();
    const chap  = parseInt(refMatch[2]);
    const verse = refMatch[3] ? parseInt(refMatch[3]) : null;
    const bData = BIBLE_BOOKS.find(b =>
      b.name.toLowerCase() === bName.toLowerCase() ||
      b.name.toLowerCase().startsWith(bName.toLowerCase())
    );
    if (bData) {
      try {
        let verses;
        if (state.lang === "th") {
          verses = await loadChapterThai(bData.id, chap);
          if (verse) verses = verses.filter(v => v.verse === verse);
        } else {
          const apiRef = verse ? `${bData.id}+${chap}:${verse}` : `${bData.id}+${chap}`;
          const resp   = await fetch(`https://bible-api.com/${apiRef}?translation=kjv`);
          const data   = await resp.json();
          verses = (data.verses || []).map(v => ({ verse: v.verse, text: v.text.trim() }));
        }
        const displayName = state.lang === "th" && BOOK_TH[bData.name]
          ? BOOK_TH[bData.name].name : bData.name;
        const refLabel = verse ? `${displayName} ${chap}:${verse}` : `${displayName} ${chap}`;

        resultsEl.innerHTML = `
          <div class="results-header">
            <span class="results-count">${verses.length} ${t("verse")} — ${refLabel}</span>
            <button class="open-reader-btn" data-book="${bData.name}" data-id="${bData.id}" data-chapter="${chap}">
              ${t("openInReader")}
            </button>
          </div>
          ${verses.map(v => `
            <div class="search-verse" data-book="${bData.name}" data-bid="${bData.id}" data-chapter="${chap}">
              <span class="search-ref">${displayName} ${chap}:${v.verse}</span>
              <span class="search-text">${v.text}</span>
            </div>`).join("")}
        `;
        resultsEl.querySelector(".open-reader-btn")?.addEventListener("click", btn => {
          switchToReader(bData.name, bData.id, chap);
        });
        resultsEl.querySelectorAll(".search-verse").forEach(el => {
          el.addEventListener("click", () => switchToReader(el.dataset.book, el.dataset.bid, parseInt(el.dataset.chapter)));
        });
        return;
      } catch {}
    }
  }

  // 2. Theme search
  const ql = query.toLowerCase();
  const themeKey = Object.keys(THEME_SEARCHES).find(k => k === ql || ql.includes(k) || THEME_SEARCHES[k].label.toLowerCase().includes(ql));
  if (themeKey) {
    const theme = THEME_SEARCHES[themeKey];
    resultsEl.innerHTML = `
      <div class="results-header">
        <span class="results-count">${t("themeOf")} ${theme.label} — ${theme.description}</span>
      </div>
      <div class="theme-refs">
        ${theme.refs.map(r => `<button class="theme-ref-btn" data-ref="${r}">${r}</button>`).join("")}
      </div>
      <div id="theme-verse-results"></div>
    `;
    const tvr = document.getElementById("theme-verse-results");
    for (const ref of theme.refs) {
      try {
        const parts = parseRef(ref);
        if (!parts) continue;
        let verses;
        if (state.lang === "th") {
          verses = await loadChapterThai(parts.bookId, parts.chapter);
          if (parts.verseStart) verses = verses.filter(v => v.verse >= parts.verseStart && v.verse <= (parts.verseEnd || parts.verseStart));
        } else {
          const resp = await fetch(`https://bible-api.com/${parts.apiRef}?translation=kjv`);
          const data = await resp.json();
          verses = (data.verses || []).map(v => ({ verse: v.verse, text: v.text.trim() }));
        }
        const displayName = state.lang === "th" && BOOK_TH[parts.bookName]
          ? BOOK_TH[parts.bookName].name : parts.bookName;

        verses.forEach(v => {
          const el = document.createElement("div");
          el.className = "search-verse";
          el.innerHTML = `
            <span class="search-ref">${displayName} ${parts.chapter}:${v.verse}</span>
            <span class="search-text">${v.text}</span>`;
          el.addEventListener("click", () => switchToReader(parts.bookName, parts.bookId, parts.chapter));
          tvr.appendChild(el);
        });
      } catch {}
    }
    resultsEl.querySelectorAll(".theme-ref-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const parts = parseRef(btn.dataset.ref);
        if (parts) switchToReader(parts.bookName, parts.bookId, parts.chapter);
      });
    });
    return;
  }

  // 3. No match
  resultsEl.innerHTML = `
    <div class="no-results">
      <p>${t("noResultsFor")} <strong>"${query}"</strong>.</p>
      <p>${t("tryRef")} <em>John 3:16</em> ${t("orTheme")} <em>love</em>.</p>
    </div>`;
}

function parseRef(refStr) {
  const match = refStr.match(/^(\d?\s?[A-Za-z]+(?:\s[A-Za-z]+)?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?/i);
  if (!match) return null;
  const bName = match[1].trim();
  const chapter = parseInt(match[2]);
  const verseStart = match[3] ? parseInt(match[3]) : null;
  const verseEnd   = match[4] ? parseInt(match[4]) : null;
  const bData = BIBLE_BOOKS.find(b =>
    b.name.toLowerCase() === bName.toLowerCase() ||
    b.name.toLowerCase().startsWith(bName.toLowerCase())
  );
  if (!bData) return null;
  let apiRef = `${bData.id}+${chapter}`;
  if (verseStart) { apiRef += `:${verseStart}`; if (verseEnd) apiRef += `-${verseEnd}`; }
  return { bookName: bData.name, bookId: bData.id, chapter, verseStart, verseEnd, apiRef };
}

// ─── Switch to Reader ─────────────────────────────────────────────────────────
function switchToReader(bName, bId, chapter) {
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
  document.querySelector('[data-tab="reader"]').classList.add("active");
  document.getElementById("tab-reader").classList.add("active");

  const bData = BIBLE_BOOKS.find(b => b.name === bName);
  if (!bData) return;

  const testament = bData.testament;
  state.testament = testament;
  document.querySelectorAll(".testament-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.testament === testament);
  });
  renderBookList(testament);

  setTimeout(() => {
    const btn = document.querySelector(`.book-item[data-book="${bName}"]`);
    if (btn) { btn.classList.add("active"); btn.scrollIntoView({ block: "nearest" }); }

    state.currentBook = { name: bName, id: bId };
    state.currentChapter = chapter;

    const controls = document.getElementById("chapter-controls");
    const sel = document.getElementById("chapter-select");
    controls.style.display = "flex";
    sel.innerHTML = Array.from({ length: bData.chapters }, (_, i) =>
      `<option value="${i + 1}">${t("chapter")} ${i + 1}</option>`
    ).join("");
    sel.value = chapter;
    updateBreadcrumb();
    loadChapter(bId, chapter);
  }, 50);
}

// ─── Timeline ─────────────────────────────────────────────────────────────────
function renderTimeline() {
  const container = document.getElementById("timeline-container");
  const events    = TIMELINE_EVENTS;
  const thEvents  = THAI_TIMELINE;
  let curEra = "";

  container.innerHTML = events.map((ev, i) => {
    const th  = thEvents[i] || {};
    const era = state.lang === "th" ? (th.era  || ev.era)   : ev.era;
    const evt = state.lang === "th" ? (th.event || ev.event) : ev.event;
    const dsc = state.lang === "th" ? (th.desc  || ev.desc)  : ev.desc;

    let eraHdr = "";
    if (era !== curEra) { curEra = era; eraHdr = `<div class="timeline-era">${era}</div>`; }

    return `
      ${eraHdr}
      <div class="timeline-item" style="--accent:${ev.color}">
        <div class="timeline-dot" style="background:${ev.color}">${ev.icon}</div>
        <div class="timeline-body">
          <div class="timeline-date">${ev.date}</div>
          <div class="timeline-event">${evt}</div>
          <div class="timeline-desc">${dsc}</div>
          <div class="timeline-ref" data-idx="${i}">📖 ${ev.ref}</div>
        </div>
      </div>`;
  }).join("");

  container.querySelectorAll(".timeline-ref").forEach(el => {
    el.style.cursor = "pointer";
    el.addEventListener("click", () => {
      const ref = TIMELINE_EVENTS[parseInt(el.dataset.idx)]?.ref?.split(";")[0].trim();
      if (ref) loadRefFromString(ref);
    });
  });
}

// ─── Maps ─────────────────────────────────────────────────────────────────────
function renderMap() {
  const mapContainer = document.querySelector(".map-svg-container");
  const W = 440, H = 420;
  mapContainer.innerHTML = `
<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="bible-map">
  <rect width="${W}" height="${H}" fill="#C8DFF0" rx="6"/>
  <polygon points="100,10 280,10 295,30 305,60 300,90 290,120 295,150 290,180 300,220 295,260 280,300 255,330 220,360 190,370 160,365 140,340 130,310 135,280 140,250 130,220 125,190 130,160 120,130 115,100 110,70 105,40" fill="#E8D5A8"/>
  <polygon points="60,310 105,310 120,350 115,390 95,415 70,420 50,405 45,380 50,350" fill="#D4C490"/>
  <rect x="0" y="310" width="70" height="110" fill="#D4C490" rx="3"/>
  <text x="25" y="375" class="map-region" text-anchor="middle">EGYPT</text>
  <rect x="350" y="120" width="90" height="100" fill="#E8D5A8" rx="3"/>
  <text x="390" y="165" class="map-region" text-anchor="middle">BABYLON</text>
  <text x="390" y="180" class="map-region" text-anchor="middle">(Mesopotamia)</text>
  <line x1="295" y1="200" x2="355" y2="195" stroke="#B8A878" stroke-width="1" stroke-dasharray="4,3"/>
  <text x="62" y="185" class="map-region" text-anchor="middle" transform="rotate(-75,62,185)">MEDITERRANEAN SEA</text>
  <path d="M215,60 Q220,90 220,110 Q225,140 222,170 Q220,200 218,230 Q215,255 210,270" stroke="#4A7FA8" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="220" cy="90" rx="14" ry="20" fill="#4A7FA8" opacity="0.85"/>
  <text x="220" y="94" class="map-lake" text-anchor="middle">Sea of</text>
  <text x="220" y="104" class="map-lake" text-anchor="middle">Galilee</text>
  <ellipse cx="220" cy="250" rx="12" ry="30" fill="#4A7FA8" opacity="0.75"/>
  <text x="220" y="248" class="map-lake" text-anchor="middle">Dead</text>
  <text x="220" y="258" class="map-lake" text-anchor="middle">Sea</text>
  ${BIBLE_LOCATIONS.filter(l => l.x < 340).map(loc => `
    <g class="map-location" data-id="${loc.id}" style="cursor:pointer">
      <circle cx="${loc.x}" cy="${loc.y}" r="7" fill="#8B6914" stroke="white" stroke-width="1.5" class="loc-dot"/>
      <text x="${loc.x + 10}" y="${loc.y + 4}" class="map-label">${loc.name}</text>
    </g>`).join("")}
  <g transform="translate(30,30)">
    <circle cx="0" cy="0" r="14" fill="white" opacity="0.8"/>
    <text x="0" y="-5" text-anchor="middle" class="compass">N</text>
    <text x="0" y="10" text-anchor="middle" class="compass">S</text>
    <text x="-9" y="4" text-anchor="middle" class="compass">W</text>
    <text x="9" y="4" text-anchor="middle" class="compass">E</text>
    <line x1="0" y1="-11" x2="0" y2="11" stroke="#666" stroke-width="0.5"/>
    <line x1="-11" y1="0" x2="11" y2="0" stroke="#666" stroke-width="0.5"/>
  </g>
</svg>`;

  mapContainer.querySelectorAll(".map-location").forEach(el => {
    el.addEventListener("click", () => showLocation(el.dataset.id));
    el.addEventListener("mouseenter", function() { this.querySelector(".loc-dot").setAttribute("r","9"); });
    el.addEventListener("mouseleave", function() { this.querySelector(".loc-dot").setAttribute("r","7"); });
  });
}

function showLocation(id) {
  const loc    = BIBLE_LOCATIONS.find(l => l.id === id);
  const locTh  = THAI_LOCATIONS[id];
  if (!loc) return;

  document.querySelectorAll(".loc-dot").forEach(d => d.style.fill = "#8B6914");
  const dot = document.querySelector(`[data-id="${id}"] .loc-dot`);
  if (dot) dot.style.fill = "#C94040";

  const name   = state.lang === "th" && locTh ? locTh.name   : loc.name;
  const desc   = state.lang === "th" && locTh ? locTh.desc   : loc.desc;
  const events = state.lang === "th" && locTh ? locTh.events : loc.events;

  const detail = document.getElementById("location-detail");
  detail.innerHTML = `
    <div class="loc-name">${name}</div>
    <p class="loc-desc">${desc}</p>
    <h4 class="loc-events-title">${t("keyEvents")}</h4>
    <ul class="loc-events">${events.map(e => `<li>${e}</li>`).join("")}</ul>
    <div class="loc-refs">
      ${loc.refs.map(r => `<button class="loc-ref-btn" data-ref="${r}">${r}</button>`).join("")}
    </div>`;

  detail.querySelectorAll(".loc-ref-btn").forEach(btn => {
    btn.addEventListener("click", () => loadRefFromString(btn.dataset.ref));
  });
}
