/* ==========================================================================
   NADIA'S DIARY — HOME EXTRAS (Phase 2, Dec 2026)
   --------------------------------------------------------------------------
   • Letter of the day   — one note per day from NADIA_DATA.letters (rotates by date)
   • Remember this? ♡    — a daily-picked "us" photo (deterministic by date)
   • Little dashboard    — real numbers: journal streak, pages, wishes, plants, photos
   • Bottom tab bar      — thumb-friendly nav on phones (Home / Journal / Gallery / More)
   Own IIFE. Home only (except the tab bar: every page, phones only).
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const Store = window.DiaryStore;
  const load = (k, fb) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fb : v; } catch (e) { return fb; }
  };
  const IS_HOME = location.pathname === "/" || /\/(index\.html)?(\?.*)?$/.test(location.pathname) || /\/index$/.test(location.pathname);
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const dayNumber = () => Math.floor(Date.now() / 86400000);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ------------------------------------------------------------------ */
  /* 1) LETTER OF THE DAY                                                */
  /* ------------------------------------------------------------------ */
  function renderLetter() {
    const letters = (window.NADIA_DATA && window.NADIA_DATA.letters) || [];
    const host = $("#letterOfDay");
    if (!host) return;
    if (!letters.length) {
      /* No letters written yet — show a gentle placeholder instead of invented copy. */
      host.innerHTML = `
        <div class="letter-card letter-placeholder">
          <div class="letter-washi"></div>
          <p class="letter-eyebrow">A little note for today 💌</p>
          <p class="letter-body">This spot is saved for a note from someone who loves you — one for every day. Check back soon ♡</p>
          <p class="letter-sign">— your diary</p>
        </div>`;
      return;
    }
    const idx = dayNumber() % letters.length;
    const L = letters[idx];
    const read = new Set(load("nadiaLettersRead", []));
    const isRead = read.has(idx);
    host.innerHTML = `
      <button type="button" class="letter-card ${isRead ? "is-open" : "is-sealed"}" id="letterCard" aria-expanded="${isRead}">
        <div class="letter-washi"></div>
        <p class="letter-eyebrow">A little note for today 💌</p>
        ${isRead
          ? `<p class="letter-body">${escapeHtml(L.text)}</p><p class="letter-sign">— ${escapeHtml(L.from || "someone who loves you")}</p>`
          : `<div class="letter-sealed"><span class="letter-envelope">✉️</span><span class="letter-hint">tap to open</span></div>`}
      </button>`;
    const card = $("#letterCard");
    if (!isRead) {
      card.addEventListener("click", () => {
        read.add(idx); try { localStorage.setItem("nadiaLettersRead", JSON.stringify([...read])); } catch (e) {}
        renderLetter();
        if (window.DiaryMagic && window.DiaryMagic.burstConfetti) { try { window.DiaryMagic.burstConfetti(); } catch (e) {} }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 2) REMEMBER THIS? — daily "us" photo                                */
  /* ------------------------------------------------------------------ */
  function renderMemory() {
    const host = $("#rememberThis");
    if (!host) return;
    const photos = ((window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos) || []).filter((p) => !p.isVideo && (p.tags || []).includes("us"));
    if (!photos.length) { host.hidden = true; return; }
    const seed = dayNumber();
    /* deterministic pick that avoids the hero collage */
    const pool = photos.filter((p) => !/pov-collage/.test(p.src));
    const list = (pool.length ? pool : photos);
    const a = list[seed % list.length];
    let b = list[(seed * 7 + 3) % list.length];
    if (b === a && list.length > 1) b = list[(seed * 7 + 4) % list.length];
    host.innerHTML = `
      <p class="eyebrow">Remember this? ♡</p>
      <h2 class="memory-title">A little throwback, picked for today</h2>
      <div class="memory-pair">
        ${[a, b].map((p, i) => `
          <figure class="memory-polaroid tilt-${i ? "r" : "l"}">
            <button type="button" class="memory-photo-btn" data-src="${p.src}" data-cap="${escapeHtml(p.caption || "")}" aria-label="Open photo">
              <img src="${p.src}" alt="${escapeHtml(p.alt || "")}" loading="lazy"/>
            </button>
            <figcaption>${escapeHtml(p.caption || "us ♡")}</figcaption>
          </figure>`).join("")}
      </div>
      <p class="memory-sub">Same two photos all day — tomorrow brings two more.</p>`;
    $$(".memory-photo-btn", host).forEach((btn) => btn.addEventListener("click", () => {
      const lb = window.DiaryMagic && window.DiaryMagic.lightbox;
      if (lb) lb(btn.dataset.src, btn.dataset.cap); else window.open(btn.dataset.src, "_blank");
    }));
  }

  /* ------------------------------------------------------------------ */
  /* 3) LITTLE DASHBOARD — real numbers only                              */
  /* ------------------------------------------------------------------ */
  function journalStreak(entries) {
    const days = new Set((entries || []).map((e) => e.date).filter(Boolean));
    if (!days.size) return { streak: 0, total: 0 };
    let streak = 0; const d = new Date();
    /* today not written yet doesn't break the streak until the day is over */
    if (!days.has(todayStr())) d.setDate(d.getDate() - 1);
    while (days.has(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))) {
      streak++; d.setDate(d.getDate() - 1);
    }
    return { streak, total: (entries || []).length };
  }

  function renderDashboard() {
    const host = $("#littleDashboard");
    if (!host) return;
    const journal = load("nadiaJournal", []);
    const { streak, total } = journalStreak(journal);
    const wishes = load("nadiaWishes", load("nadiaWishWall", []));
    const plants = (load("nadiaPlantGarden", []) || []).length;
    const vine = (load("nadiaGardenFlowers", []) || []).length;
    const galleryCount = ((window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos) || []).length;
    const first = window.NADIA_DATA && window.NADIA_DATA.site && window.NADIA_DATA.site.firstDay;
    let dayN = 0;
    if (first) { const s = new Date(first + "T00:00:00"); dayN = Math.max(0, Math.floor((Date.now() - s.getTime()) / 86400000)); }
    const stats = [
      { n: streak ? streak + "-day" : "—", l: "journal streak", e: "🔥", href: "./journal.html", note: streak ? "" : "write today ♡" },
      { n: total, l: "journal pages", e: "📔", href: "./journal.html" },
      { n: plants + vine, l: "flowers blooming", e: "🌿", href: "./garden.html" },
      { n: wishes.length, l: "wishes made", e: "🌠", href: "./wish.html" },
      { n: galleryCount, l: "photos kept", e: "📸", href: "./gallery.html" },
      { n: dayN ? "Day " + dayN : "—", l: "of us", e: "💗", href: "./anniversary.html" }
    ];
    host.innerHTML = `<div class="dash-grid">${stats.map((s) => `
      <a class="dash-stat reveal is-visible" href="${s.href}">
        <span class="dash-emoji">${s.e}</span>
        <span class="dash-num">${s.n}${s.note ? `<small>${s.note}</small>` : ""}</span>
        <span class="dash-label">${s.l}</span>
      </a>`).join("")}</div>`;
  }

  /* ------------------------------------------------------------------ */
  /* 4) BOTTOM TAB BAR (phones, all pages)                                */
  /* ------------------------------------------------------------------ */
  function mountTabBar() {
    if ($(".tabbar")) return;
    const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
    const items = [
      { href: "./index.html", label: "Home", e: "🏠", match: () => path === "/" || /index$/.test(path) },
      { href: "./journal.html", label: "Journal", e: "📔", match: () => /journal/.test(path) },
      { href: "./gallery.html", label: "Gallery", e: "📸", match: () => /gallery/.test(path) },
      { href: "./wish.html", label: "Wish", e: "🌠", match: () => /wish/.test(path) }
    ];
    const bar = document.createElement("nav");
    bar.className = "tabbar";
    bar.setAttribute("aria-label", "Quick navigation");
    bar.innerHTML = items.map((it) => `<a href="${it.href}" class="tabbar-item${it.match() ? " active" : ""}" ${it.match() ? 'aria-current="page"' : ""}><span class="tabbar-emoji">${it.e}</span><span>${it.label}</span></a>`).join("") +
      `<button type="button" class="tabbar-item tabbar-more" id="tabbarMore" aria-label="More pages"><span class="tabbar-emoji">🧸</span><span>More</span></button>`;
    document.body.appendChild(bar);
    /* "More" opens the existing hamburger menu (same links, no duplication) */
    $("#tabbarMore").addEventListener("click", () => {
      const toggle = $(".nav-toggle");
      if (toggle) { toggle.click(); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else location.href = "./index.html#sectionCards";
    });
    /* lift floating buttons above the bar */
    document.body.classList.add("has-tabbar");
  }

  /* ------------------------------------------------------------------ */
  /* mount                                                               */
  /* ------------------------------------------------------------------ */
  function mountHome() {
    if (!IS_HOME) return;
    const main = $("main");
    if (!main) return;
    /* Letter + memory: one section right after the hero (the "new every day" moment) */
    if (!$("#dailySection")) {
      const sec = document.createElement("section");
      sec.id = "dailySection";
      sec.className = "daily-section";
      sec.setAttribute("aria-label", "A little something for today");
      sec.innerHTML = `
        <div class="daily-grid">
          <div id="letterOfDay" class="daily-letter-host"></div>
          <div id="rememberThis" class="daily-memory-host"></div>
        </div>`;
      const hero = $(".hero", main);
      if (hero && hero.nextSibling) main.insertBefore(sec, hero.nextSibling); else main.insertBefore(sec, main.firstChild);
    }
    try { renderLetter(); } catch (e) { console.warn("letter:", e.message); }
    try { renderMemory(); } catch (e) { console.warn("memory:", e.message); }
    /* Dashboard: just above the section cards */
    if (!$("#littleDashboard")) {
      const dash = document.createElement("section");
      dash.id = "littleDashboard";
      dash.className = "dash-section";
      dash.setAttribute("aria-label", "Your little numbers");
      const cards = $("#sectionCards") || $("#xmasSection");
      if (cards && cards.parentNode) cards.parentNode.insertBefore(dash, cards); else main.appendChild(dash);
    }
    try { renderDashboard(); } catch (e) { console.warn("dash:", e.message); }
  }

  function init() {
    try { mountTabBar(); } catch (e) { console.warn("tabbar:", e.message); }
    try { mountHome(); } catch (e) { console.warn("home extras:", e.message); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.NadiaHome2 = { renderLetter, renderMemory, renderDashboard, journalStreak };
})();
