/* ==========================================================================
   NADIA'S DIARY — HOME EXTRAS (Phase 2 Glam Edition, Dec 2026)
   --------------------------------------------------------------------------
   • Note of the day     — wax-sealed daily note (letters or loveJar reasons)
   • Remember this? ♡    — daily-picked captionless "us" photo pair + lightbox
   • Little dashboard    — real numbers with champagne-gold SVG icons
   • Bottom tab bar      — sleek SVG mobile nav (Home / Noël / Gallery / Journal / Menu)
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const load = (k, fb) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fb : v; } catch (e) { return fb; }
  };
  const IS_HOME = location.pathname === "/" || /\/(index\.html)?(\?.*)?$/.test(location.pathname) || /\/index$/.test(location.pathname);
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const dayNumber = () => Math.floor(Date.now() / 86400000);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ------------------------------------------------------------------ */
  /* 1) DAILY SEALED NOTE (uses NADIA_DATA.letters or existing loveJar)  */
  /* ------------------------------------------------------------------ */
  function renderLetter() {
    const letters = (window.NADIA_DATA && window.NADIA_DATA.letters) || [];
    const reasons = (window.NADIA_DATA && window.NADIA_DATA.loveJar && window.NADIA_DATA.loveJar.reasons) || [];
    const pool = letters.length
      ? letters
      : reasons.map((text) => ({ text, from: "always yours ♡" }));
    const host = $("#letterOfDay");
    if (!host || !pool.length) return;

    const idx = dayNumber() % pool.length;
    const L = pool[idx];
    const readKey = "nadiaDailyNote_" + todayStr();
    const isRead = localStorage.getItem(readKey) === "1";

    host.innerHTML = `
      <button type="button" class="letter-card ${isRead ? "is-open" : "is-sealed"}" id="letterCard" aria-expanded="${isRead}">
        <p class="letter-eyebrow">A NOTE FOR TODAY ✦</p>
        ${isRead
          ? `<p class="letter-body">“${escapeHtml(L.text)}”</p><p class="letter-sign">— ${escapeHtml(L.from || "always yours ♡")}</p>`
          : `<div class="letter-sealed">
               <span class="letter-seal-badge" aria-hidden="true">♡</span>
               <p class="letter-sealed-title">Today's sealed note</p>
               <span class="letter-hint">tap the wax seal to open</span>
             </div>`}
      </button>`;
    const card = $("#letterCard");
    if (!isRead && card) {
      card.addEventListener("click", () => {
        try { localStorage.setItem(readKey, "1"); } catch (e) {}
        renderLetter();
        if (window.DiaryMagic && window.DiaryMagic.burstConfetti) {
          try { window.DiaryMagic.burstConfetti(1800); } catch (e) {}
        }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 2) REMEMBER THIS? — daily captionless "us" photo pair               */
  /* ------------------------------------------------------------------ */
  function renderMemory() {
    const host = $("#rememberThis");
    if (!host) return;
    const photos = ((window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos) || []).filter((p) => !p.isVideo && (p.tags || []).includes("us"));
    if (!photos.length) { host.hidden = true; return; }
    const seed = dayNumber();
    const pool = photos.filter((p) => !/pov-collage/.test(p.src));
    const list = pool.length ? pool : photos;
    const a = list[seed % list.length];
    let b = list[(seed * 7 + 3) % list.length];
    if (b === a && list.length > 1) b = list[(seed * 7 + 4) % list.length];
    const pair = [a, b];
    const lbItems = pair.map((p) => ({ src: p.src, alt: p.alt || "", caption: "" }));

    host.innerHTML = `
      <p class="eyebrow">Remember this? ♡</p>
      <h2 class="memory-title">Picked from our album for today</h2>
      <div class="memory-pair">
        ${pair.map((p, i) => `
          <figure class="memory-polaroid">
            <button type="button" class="memory-photo-btn" data-idx="${i}" aria-label="Open photo">
              <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.alt || "")}" loading="lazy" decoding="async" />
            </button>
          </figure>`).join("")}
      </div>`;
    $$(".memory-photo-btn", host).forEach((btn) => btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx) || 0;
      const lb = window.DiaryMagic && window.DiaryMagic.lightbox;
      if (lb && typeof lb.open === "function") lb.open(lbItems, idx);
      else window.open(pair[idx].src, "_blank");
    }));
  }

  /* ------------------------------------------------------------------ */
  /* 3) LITTLE DASHBOARD — real numbers + gold SVG icons                 */
  /* ------------------------------------------------------------------ */
  function journalStreak(entries) {
    const days = new Set((entries || []).map((e) => e.date).filter(Boolean));
    if (!days.size) return { streak: 0, total: 0 };
    let streak = 0; const d = new Date();
    if (!days.has(todayStr())) d.setDate(d.getDate() - 1);
    while (days.has(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))) {
      streak++; d.setDate(d.getDate() - 1);
    }
    return { streak, total: (entries || []).length };
  }

  const DASH_ICONS = {
    flame: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3c2.5 3 5 5.6 5 9.2a5 5 0 1 1-10 0C7 9.6 8.5 7.4 10 5.8c0 1.8 1 2.7 2 3.2 0-2.1-.5-4.1 0-6z"/></svg>',
    book: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3v-18z"/><path d="M5 19.5a3 3 0 0 1 3-3h11"/></svg>',
    leaf: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M19 5c-7 0-13 4-14 14 10-1 14-7 14-14z"/><path d="M5 19l8-8"/></svg>',
    star: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3l2.4 5.2 5.6.8-4.1 3.9 1 5.6L12 15.8 7.1 18.5l1-5.6L4 9l5.6-.8L12 3z"/></svg>',
    camera: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.5" r="3.2"/><path d="M8.5 6l1.2-2h4.6l1.2 2"/></svg>',
    heart: '<svg class="dash-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.5 7.9 4 4.5 7.4 4.5c2 0 3.6 1.1 4.6 2.7 1-1.6 2.6-2.7 4.6-2.7 3.4 0 5.9 3.4 4.6 6.8-1.7 4.5-9.2 9.2-9.2 9.2z"/></svg>'
  };

  function renderDashboard() {
    const host = $("#littleDashboard");
    if (!host) return;
    const journal = load("nadiaJournal", []);
    const { streak, total } = journalStreak(journal);
    const wishes = load("nadiaWishes", load("nadia_wishes", []));
    const plants = (load("nadiaPlantGarden", []) || []).length;
    const vine = (load("nadiaGardenFlowers", []) || []).length;
    const galleryCount = ((window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos) || []).length;
    const first = window.NADIA_DATA && window.NADIA_DATA.site && window.NADIA_DATA.site.firstDay;
    let dayN = 0;
    if (first) { const s = new Date(first + "T00:00:00"); dayN = Math.max(1, Math.round((Date.now() - s.getTime()) / 86400000)); }
    const stats = [
      { n: streak ? streak + "-day" : "—", l: "journal streak", svg: DASH_ICONS.flame, href: "./journal.html", note: streak ? "" : "write today ♡" },
      { n: total, l: "journal pages", svg: DASH_ICONS.book, href: "./journal.html" },
      { n: plants + vine, l: "blooms", svg: DASH_ICONS.leaf, href: "./garden.html" },
      { n: wishes.length, l: "wishes made", svg: DASH_ICONS.star, href: "./wish.html" },
      { n: galleryCount, l: "photos kept", svg: DASH_ICONS.camera, href: "./gallery.html" },
      { n: dayN ? "Day " + dayN : "—", l: "of us", svg: DASH_ICONS.heart, href: "./anniversary.html" }
    ];
    host.innerHTML = `<div class="dash-grid">${stats.map((s) => `
      <a class="dash-stat reveal is-visible" href="${s.href}">
        <span aria-hidden="true">${s.svg}</span>
        <span class="dash-num">${s.n}${s.note ? `<small>${s.note}</small>` : ""}</span>
        <span class="dash-label">${s.l}</span>
      </a>`).join("")}</div>`;
  }

  /* ------------------------------------------------------------------ */
  /* 4) BOTTOM TAB BAR (phones, all pages — crisp SVG icons)             */
  /* ------------------------------------------------------------------ */
  const TAB_ICONS = {
    home: '<svg class="tabbar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>',
    xmas: '<svg class="tabbar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2.5l2 4.6 4.8 1.9-4.8 1.9-2 4.6-2-4.6-4.8-1.9 4.8-1.9 2-4.6z"/><path d="M12 15.5V21.5M9 21.5h6"/></svg>',
    gallery: '<svg class="tabbar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.5" r="3"/><path d="M8.5 6l1.2-2h4.6l1.2 2"/></svg>',
    journal: '<svg class="tabbar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3v-18z"/><path d="M5 19.5a3 3 0 0 1 3-3h11"/></svg>',
    menu: '<svg class="tabbar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>'
  };

  function mountTabBar() {
    if ($(".tabbar")) return;
    const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
    const items = [
      { href: "./index.html", label: "Home", svg: TAB_ICONS.home, match: () => path === "/" || /index$/.test(path) },
      { href: "./christmas.html", label: "Noël", svg: TAB_ICONS.xmas, cls: " tabbar-xmas", match: () => /christmas/.test(path) },
      { href: "./gallery.html", label: "Gallery", svg: TAB_ICONS.gallery, match: () => /gallery/.test(path) },
      { href: "./journal.html", label: "Journal", svg: TAB_ICONS.journal, match: () => /journal/.test(path) }
    ];
    const bar = document.createElement("nav");
    bar.className = "tabbar";
    bar.setAttribute("aria-label", "Quick navigation");
    bar.innerHTML = items.map((it) => `<a href="${it.href}" class="tabbar-item${it.cls || ""}${it.match() ? " active" : ""}" ${it.match() ? 'aria-current="page"' : ""}>${it.svg}<span>${it.label}</span></a>`).join("") +
      `<button type="button" class="tabbar-item tabbar-more" id="tabbarMore" aria-label="Open menu">${TAB_ICONS.menu}<span>Menu</span></button>`;
    document.body.appendChild(bar);
    $("#tabbarMore").addEventListener("click", () => {
      if (window.DiaryMagic && typeof window.DiaryMagic.toggleMenu === "function") {
        window.DiaryMagic.toggleMenu();
      } else {
        const toggle = $(".nav-toggle");
        if (toggle) toggle.click();
      }
    });
    document.body.classList.add("has-tabbar");
  }

  /* ------------------------------------------------------------------ */
  /* mount                                                               */
  /* ------------------------------------------------------------------ */
  function mountHome() {
    if (!IS_HOME) return;
    const main = $("main");
    if (!main) return;
    if (!$("#dailySection")) {
      const sec = document.createElement("section");
      sec.id = "dailySection";
      sec.className = "daily-section";
      sec.setAttribute("aria-label", "Today's highlights");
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
    if (!$("#littleDashboard")) {
      const dash = document.createElement("section");
      dash.id = "littleDashboard";
      dash.className = "dash-section";
      dash.setAttribute("aria-label", "Our numbers");
      const cards = $("#sectionCards");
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
