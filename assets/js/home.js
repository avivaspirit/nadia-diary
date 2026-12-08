/* Renders the home page (Dianeyy) from window.NADIA_DATA. */
(() => {
  "use strict";
  const { $, el, escapeHtml, stagger, initReveals, lightbox } = window.DiaryMagic;
  const data = window.NADIA_DATA;
  const home = data.home;

  function setText(sel, value) {
    const node = $(sel);
    if (node) node.textContent = value ?? "";
  }
  function setImage(sel, photo) {
    const node = $(sel);
    if (!node || !photo) return;
    node.src = photo.src;
    node.alt = photo.alt || "";
    node.loading = "lazy";
    node.decoding = "async";
  }

  document.title = data.site.title;
  setText("#siteTitle", data.site.title);
  setText("#siteFooter", data.site.footerLine);

  /* hero */
  setText("#homeEyebrow", home.eyebrow);
  setText("#homeDescription", home.description);
  const headline = $("#homeHeadline");
  headline.textContent = home.headline;

  const actions = $("#heroActions");
  [[home.ctaPrimary, "primary"], [home.ctaGhost, "ghost"]].forEach(([cta, kind]) => {
    if (!cta) return;
    const a = el("a", `button ${kind}`);
    a.href = cta.href;
    a.textContent = cta.label;
    actions.appendChild(a);
  });

  const heroImg = $("#heroPhoto");
  heroImg.src = home.heroPhoto.src;
  heroImg.alt = home.heroPhoto.alt || "";
  heroImg.fetchPriority = "high";

  /* days counter — "X months ♡ Y days" pair */
  const daysHost = $("#daysCounter");
  if (daysHost && data.site.firstDay) {
    const startParts = data.site.firstDay.split("-").map(Number);
    const s = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const now = new Date();
    const n = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.max(1, Math.round((n - s) / 86400000));

    let months = (n.getFullYear() - s.getFullYear()) * 12 + (n.getMonth() - s.getMonth());
    let anchor = new Date(s.getFullYear(), s.getMonth() + months, s.getDate());
    if (anchor > n) {
      months -= 1;
      anchor = new Date(s.getFullYear(), s.getMonth() + months, s.getDate());
    }
    const extraDays = Math.max(0, Math.round((n - anchor) / 86400000));
    const monthLabel = months === 1 ? "month" : "months";
    const dayLabel = extraDays === 1 ? "day" : "days";

    if (months > 0) {
      daysHost.innerHTML =
        `<span class="days-number">${months}</span> <span>${monthLabel}</span>` +
        ` <span class="days-heart">♡</span>` +
        ` <span class="days-number">${extraDays}</span> <span>${dayLabel}</span>` +
        ` <span>together</span>` +
        ` <span class="days-sub">Day ${days.toLocaleString("en-US")}</span>`;
    } else {
      daysHost.innerHTML = `<span>Day</span> <span class="days-number">${days}</span> <span>together</span> <span class="days-heart">♡</span>`;
    }
    window.__homeCounter = { months, extraDays, days };
  }

  /* bio */
  setText("#bioEyebrow", home.bio.eyebrow);
  setText("#bioTitle", home.bio.title);
  setText("#bioText", home.bio.text);
  setImage("#bioPhoto", home.bio.photo);

  /* sticky notes */
  setText("#notesEyebrow", home.notes.eyebrow);
  setText("#notesTitle", home.notes.title);
  const board = $("#notesBoard");
  const tones = ["tone-a", "tone-b", "tone-c", "tone-d"];
  home.notes.items.forEach((note, i) => {
    const card = el("div", `sticky-note ${tones[i % tones.length]}`);
    card.style.setProperty("--tilt", `${((i * 53) % 5) - 2}deg`);
    card.style.setProperty("--tape-tilt", `${((i * 31) % 7) - 3}deg`);
    card.innerHTML = `<span class="note-num">no. ${String(i + 1).padStart(2, "0")}</span>${escapeHtml(note)}`;
    board.appendChild(card);
  });
  stagger(board, 0.05, 0.45);

  setImage("#notesFeaturePhoto", home.notes.featurePhoto);

  /* moments — clean editorial gallery trio (no captions under photos) */
  setText("#momentsEyebrow", home.moments.eyebrow);
  setText("#momentsTitle", home.moments.title);
  const wall = $("#momentsWall");
  const galleryItems = home.moments.items.map((m) => ({ src: m.src, alt: m.alt || "", caption: "" }));

  home.moments.items.forEach((moment, i) => {
    const fig = el("button", "polaroid");
    fig.type = "button";
    fig.setAttribute("aria-label", `Open photo: ${moment.alt || "memory"}`);
    fig.style.setProperty("--tilt", `${i === 0 ? -1.4 : i === 2 ? 1.4 : 0}deg`);
    fig.innerHTML = `<img src="${escapeHtml(moment.src)}" alt="${escapeHtml(moment.alt || "")}" loading="lazy" decoding="async" />`;
    fig.addEventListener("click", () => lightbox.open(galleryItems, i));
    wall.appendChild(fig);
  });
  stagger(wall, 0.09, 0.4);

  /* love jar */
  const jarHost = $("#loveJarSection");
  if (jarHost && data.loveJar) {
    const lj = data.loveJar;
    setText("#loveJarEyebrow", lj.eyebrow);
    setText("#loveJarTitle", lj.title);

    const jarEl = $("#loveJar");
    const noteEl = $("#loveJarNote");
    const hintEl = $("#loveJarHint");
    setText("#loveJarHint", lj.hint);

    const reasons = [...lj.reasons];
    let lastIdx = -1;

    jarEl.addEventListener("click", () => {
      let idx;
      do { idx = Math.floor(Math.random() * reasons.length); }
      while (idx === lastIdx && reasons.length > 1);
      lastIdx = idx;
      const reason = reasons[idx];

      jarEl.style.transform = "scale(0.95) rotate(-2deg)";
      setTimeout(() => { jarEl.style.transform = "scale(1.02) rotate(1.5deg)"; }, 140);
      setTimeout(() => { jarEl.style.transform = ""; }, 320);

      noteEl.hidden = false;
      noteEl.textContent = reason;
      noteEl.className = "jar-paper";
      void noteEl.offsetWidth;
      hintEl.style.opacity = "0";
    });
  }

  /* section preview cards — complete 15-chapter balanced editorial collection */
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
  const CARD_SVG = {
    christmas: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l2.2 5.4L20 9.6l-5.8 2.2L12 17.2l-2.2-5.4L4 9.6l5.8-2.2L12 2z"/><path d="M12 17.2V22"/></svg>',
    heart: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.5 7.9 4 4.5 7.4 4.5c2 0 3.6 1.1 4.6 2.7 1-1.6 2.6-2.7 4.6-2.7 3.4 0 5.9 3.4 4.6 6.8-1.7 4.5-9.2 9.2-9.2 9.2z"/></svg>',
    star: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.3l6-.8L12 3z"/></svg>',
    camera: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.5" r="3.2"/><path d="M8.5 6l1.2-2h4.6l1.2 2"/></svg>',
    book: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3v-18z"/><path d="M5 19.5a3 3 0 0 1 3-3h11"/></svg>',
    leaf: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 5c-7 0-13 4-14 14 10-1 14-7 14-14z"/><path d="M5 19l8-8"/></svg>',
    spark: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3v18M3 12h18M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    globe: '<svg class="card-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>'
  };

  function iconFor(href) {
    if (/christmas/.test(href)) return CARD_SVG.christmas;
    if (/anniversary|story|index/.test(href)) return CARD_SVG.heart;
    if (/gallery/.test(href)) return CARD_SVG.camera;
    if (/journal/.test(href)) return CARD_SVG.book;
    if (/garden/.test(href)) return CARD_SVG.leaf;
    if (/travel|space/.test(href)) return CARD_SVG.globe;
    if (/wish|birthday/.test(href)) return CARD_SVG.star;
    return CARD_SVG.spark;
  }

  const extraChapters = [
    {
      title: "Christmas Wonderland",
      text: "A dedicated Noël atelier with a couture tree to decorate, a swirling crystal snowglobe, 24 gilded advent doors, and Santa's stationery.",
      href: "./christmas.html",
      featured: true
    },
    {
      title: "Happy Meal",
      text: "Favorite dishes, date-night cravings, and cozy food picks saved in one delicious menu.",
      href: "./meal.html"
    },
    {
      title: "Travel",
      text: "Every city explored together and the dream destinations pinned for our next flight.",
      href: "./travel.html"
    },
    {
      title: "Space Voyage",
      text: "Drift through constellations and cosmic wonders in our own midnight stargazing corner.",
      href: "./space.html"
    }
  ];

  const allChapters = [
    extraChapters[0],
    ...home.sections,
    ...extraChapters.slice(1).filter((e) => !home.sections.some((s) => s.href === e.href))
  ];

  const cards = $("#sectionCards");
  cards.innerHTML = "";
  allChapters.forEach((section, idx) => {
    const card = el("a", "preview-link-card" + (section.featured ? " card-featured-xmas" : ""));
    card.href = section.href;
    card.setAttribute("aria-label", `Open ${section.title}`);
    card.innerHTML = `
      <div class="card-top">
        <span class="card-icon">${section.featured ? "Noël ✦" : `Ch. ${ROMAN[idx] || idx + 1}`}</span>
        <span aria-hidden="true">${iconFor(section.href)}</span>
      </div>
      <h3>${escapeHtml(section.title)}</h3>
      <p>${escapeHtml(section.text)}</p>
      <span class="card-go">${section.featured ? "Enter Wonderland →" : "Explore →"}</span>`;
    cards.appendChild(card);
  });
  stagger(cards, 0.06, 0.42);

  initReveals();
  if (window.DiaryMagic.init3DTilt) window.DiaryMagic.init3DTilt();
  if (window.DiaryMagic.initMagneticPills) window.DiaryMagic.initMagneticPills();
  if (window.DiaryMagic.initHeroEntrance) window.DiaryMagic.initHeroEntrance();
})();
