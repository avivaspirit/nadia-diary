/* ==========================================================================
   NADIA'S DIARY — CHRISTMAS MODE 🎄 (Dec 1–26, auto on/off)
   --------------------------------------------------------------------------
   Snowfall canvas · Decoratable tree · Advent calendar · Gift box · Wishlist
   Own IIFE (like travel.js) — defines its own $ / $$. Uses window.DiaryStore,
   window.DiaryMedia, window.DiaryMagic (lightweight: confetti, lightbox).
   Loaded on every page AFTER store.js. UI mounts on Home; snow everywhere.
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const Store = window.DiaryStore;
  const Media = window.DiaryMedia;

  /* ------------------------------------------------------------ dates */
  const now = new Date();
  const M = now.getMonth(), D = now.getDate();          // 0-11, 1-31
  const IS_XMAS = (M === 11 && D >= 1 && D <= 26) || /[?&]xmas=1/.test(location.search);
  const IS_XMAS_EVE = M === 11 && D === 24;
  const IS_XMAS_DAY = M === 11 && D === 25;
  const IS_HOME = /\/(index\.html)?(\?|$)/.test(location.pathname) || location.pathname === "/" || /\/index$/.test(location.pathname);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const KEYS = {
    tree: "nadiaXmasTree",
    opened: "nadiaXmasAdvent",
    gift: "nadiaXmasGift",
    wish: "nadiaXmasWishlist"
  };
  const load = (k, fb) => (Store ? Store.load(k, fb) : (() => { try { return JSON.parse(localStorage.getItem(k)) || fb; } catch (e) { return fb; } })());
  const save = (k, v) => (Store ? Store.save(k, v).ok : (localStorage.setItem(k, JSON.stringify(v)), true));

  /* content: photo picks for advent/gift come from the site gallery (us-tagged first) */
  function xmasPhotos() {
    const g = window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos;
    if (!g) return [];
    const us = g.filter((p) => !p.isVideo && (p.tags || []).includes("us"));
    const me = g.filter((p) => !p.isVideo && (p.tags || []).includes("me"));
    const rest = g.filter((p) => !p.isVideo);
    return { us, me, rest };
  }

  /* =====================================================================
     1) SNOWFALL — soft, layered, auto-fades after ~40s, reduced-motion off
     ===================================================================== */
  function initSnow() {
    if (!IS_XMAS || reducedMotion) return;
    if ($(".xmas-snow")) return;
    const canvas = document.createElement("canvas");
    canvas.className = "xmas-snow";
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:56;";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let W, H, flakes = [], raf = 0, alive = true;
    const start = performance.now();
    const LIFE = 42000;             // snow lives ~42s then fades (entrance moment, not permanent)
    const FADE = 6000;

    function resize() {
      W = canvas.width = innerWidth; H = canvas.height = innerHeight;
      const n = Math.min(140, Math.max(40, Math.round(W / 10)));
      flakes = Array.from({ length: n }, () => spawn(true));
    }
    function spawn(anywhere) {
      const r = 1.2 + Math.random() * 3.2;
      return {
        x: Math.random() * W, y: anywhere ? Math.random() * H : -10,
        r, vy: 0.35 + r * 0.22, vx: (Math.random() - 0.5) * 0.5,
        ph: Math.random() * Math.PI * 2, tw: 0.5 + Math.random(),
        a: 0.55 + Math.random() * 0.45, big: Math.random() < 0.08
      };
    }
    function frame(t) {
      if (!alive) return;
      const age = t - start;
      const global = age > LIFE ? Math.max(0, 1 - (age - LIFE) / FADE) : 1;
      if (global <= 0) { canvas.remove(); alive = false; return; }
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.ph += 0.01 * f.tw;
        f.x += f.vx + Math.sin(f.ph) * 0.35;
        f.y += f.vy;
        if (f.y > H + 12 || f.x < -20 || f.x > W + 20) Object.assign(f, spawn(false));
        const twinkle = 0.75 + 0.25 * Math.sin(f.ph * 3);
        ctx.globalAlpha = f.a * twinkle * global;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        if (f.big) {           // soft glow on the big flakes
          ctx.globalAlpha = 0.18 * global;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 3, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    resize();
    addEventListener("resize", resize, { passive: true });
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(raf); else if (alive) raf = requestAnimationFrame(frame);
    });
  }

  /* =====================================================================
     2) MOUNT POINT — Christmas corner on Home (tree + advent + gift + wishlist)
     ===================================================================== */
  function mountHome() {
    if (!IS_XMAS || !IS_HOME) return;
    const main = $("main");
    if (!main || $("#xmasSection")) return;
    const section = document.createElement("section");
    section.id = "xmasSection";
    section.className = "xmas-section";
    section.setAttribute("aria-label", "Christmas at Nadia's Diary");
    section.innerHTML = `
      <div class="xmas-head">
        <p class="eyebrow">🎄 Christmas at Nadia's Diary</p>
        <h2>Our little Christmas corner ♡</h2>
        <p class="xmas-lede">Decorate the tree, open a door each day, and tell Santa what you're wishing for.</p>
      </div>
      <div class="xmas-grid">
        <article class="xmas-card xmas-card-tree">
          <header><h3>🎄 Decorate our tree</h3><p>Tap a bauble, then tap the tree to hang it. Drag to move.</p></header>
          <div class="xmas-tree-stage" id="xmasTreeStage"></div>
          <div class="xmas-tree-tools" id="xmasTreeTools"></div>
        </article>
        <article class="xmas-card xmas-card-advent">
          <header><h3>📅 Advent calendar</h3><p class="xmas-advent-sub" id="xmasAdventSub"></p></header>
          <div class="xmas-advent" id="xmasAdvent"></div>
        </article>
        <article class="xmas-card xmas-card-gift">
          <header><h3>🎁 A present for you</h3></header>
          <div class="xmas-gift-stage" id="xmasGiftStage"></div>
        </article>
        <article class="xmas-card xmas-card-wish">
          <header><h3>⭐ Santa's list</h3><p>Write what you're wishing for — it flies straight to Santa's helper. 🎅</p></header>
          <ul class="xmas-wish-list" id="xmasWishList"></ul>
          <form class="xmas-wish-form" id="xmasWishForm">
            <input type="text" id="xmasWishInput" maxlength="120" placeholder="I wish for…" autocomplete="off" />
            <button type="submit">Send to Santa ✨</button>
          </form>
          <p class="xmas-wish-note" id="xmasWishNote" hidden></p>
        </article>
      </div>`;
    main.insertBefore(section, $("#sectionCards") || main.lastElementChild);
  }

  /* =====================================================================
     3) CHRISTMAS TREE — SVG, hang baubles/photos, drag, persist
     ===================================================================== */
  const ORNAMENTS = [
    { id: "ball-rose", label: "🌸", svg: "ball", c1: "#e58aa0", c2: "#a04a60" },
    { id: "ball-gold", label: "✨", svg: "ball", c1: "#f3ddb9", c2: "#d9a866" },
    { id: "ball-mint", label: "🌿", svg: "ball", c1: "#ddeee6", c2: "#7fc8a9" },
    { id: "ball-lav", label: "💜", svg: "ball", c1: "#e8e2f6", c2: "#a08ed4" },
    { id: "candy",    label: " cane", svg: "candy", c1: "#fff", c2: "#e05a6a" },
    { id: "star",     label: "⭐", svg: "star", c1: "#f6d365", c2: "#d9a866" },
    { id: "heart",    label: "💗", svg: "heart", c1: "#f6a5bb", c2: "#e05a7a" },
    { id: "sock",     label: "🧦", svg: "sock", c1: "#fff", c2: "#e58aa0" }
  ];
  const TREE_W = 420, TREE_H = 460;
  let treeItems = load(KEYS.tree, []);
  if (!Array.isArray(treeItems)) treeItems = [];
  let selectedOrn = "ball-rose";

  function treeSVG() {
    return `
    <svg viewBox="0 0 ${TREE_W} ${TREE_H}" class="xmas-tree-svg" xmlns="http://www.w3.org/2000/svg" aria-label="Christmas tree">
      <defs>
        <linearGradient id="xt-trunk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a3c"/><stop offset="1" stop-color="#5c3a26"/></linearGradient>
        <linearGradient id="xt-needle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f9a73"/><stop offset="1" stop-color="#2f6e4e"/></linearGradient>
        <radialGradient id="xt-glow" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="rgba(255,230,180,0.55)"/><stop offset="1" stop-color="rgba(255,230,180,0)"/></radialGradient>
        <filter id="xt-soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2.2" flood-color="#46282f" flood-opacity="0.28"/></filter>
        <clipPath id="xt-photo-clip"><circle cx="0" cy="0" r="19"/></clipPath>
      </defs>
      <ellipse cx="${TREE_W / 2}" cy="${TREE_H - 14}" rx="120" ry="16" fill="rgba(70,40,47,0.10)"/>
      <ellipse cx="${TREE_W / 2}" cy="200" rx="200" ry="210" fill="url(#xt-glow)"/>
      <rect x="${TREE_W / 2 - 14}" y="${TREE_H - 78}" width="28" height="70" rx="6" fill="url(#xt-trunk)"/>
      <polygon points="${TREE_W / 2},30 ${TREE_W / 2 + 78},170 ${TREE_W / 2 - 78},170" fill="url(#xt-needle)"/>
      <polygon points="${TREE_W / 2},118 ${TREE_W / 2 + 108},285 ${TREE_W / 2 - 108},285" fill="url(#xt-needle)" opacity="0.96"/>
      <polygon points="${TREE_W / 2},225 ${TREE_W / 2 + 140},${TREE_H - 72} ${TREE_W / 2 - 140},${TREE_H - 72}" fill="url(#xt-needle)" opacity="0.92"/>
      <g class="xt-lights" aria-hidden="true"></g>
      <path d="M${TREE_W / 2} 8 l7.5 15.5 17 2.5 -12.3 12 2.9 17 -15.1 -8 -15.1 8 2.9 -17 -12.3 -12 17 -2.5z" fill="#f6d365" filter="url(#xt-soft)"/>
      <g class="xt-items"></g>
    </svg>`;
  }

  function inTree(x, y) {   // rough triangle hit-test for the 3 tiers
    const cx = TREE_W / 2;
    if (y < 30 || y > TREE_H - 70) return false;
    const half = y < 170 ? ((y - 30) / 140) * 78 : y < 285 ? ((y - 118) / 167) * 108 : ((y - 225) / (TREE_H - 297)) * 140;
    return Math.abs(x - cx) <= half;
  }

  function ornNode(item) {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "xt-item" + (item.kind === "photo" ? " xt-item-photo" : ""));
    g.setAttribute("transform", `translate(${item.x} ${item.y})`);
    g.dataset.id = item.id;
    const def = ORNAMENTS.find((o) => o.id === item.orn) || ORNAMENTS[0];
    let inner = "";
    if (item.kind === "photo" && item.src) {
      inner = `<circle r="23" fill="#fffdf9" filter="url(#xt-soft)"/><image href="${item.src}" x="-19" y="-19" width="38" height="38" preserveAspectRatio="xMidYMid slice" clip-path="url(#xt-photo-clip)"/><circle r="19" fill="none" stroke="${def.c2}" stroke-width="2.5"/><path d="M0 -23 v-7" stroke="#a04a60" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (def.svg === "ball") {
      inner = `<path d="M0 -21 v-6" stroke="#a04a60" stroke-width="1.6" stroke-linecap="round"/><rect x="-4" y="-25" width="8" height="6" rx="2" fill="#d9a866"/><circle r="19" fill="url(#xt-grad-${def.id})"/><ellipse cx="-6" cy="-7" rx="6" ry="8" fill="rgba(255,255,255,0.55)"/>`;
    } else if (def.svg === "candy") {
      inner = `<path d="M-3 14 v-20 a8 8 0 0 1 16 0" fill="none" stroke="${def.c2}" stroke-width="6" stroke-linecap="round"/><path d="M-3 14 v-20 a8 8 0 0 1 16 0" fill="none" stroke="${def.c1}" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 5"/>`;
    } else if (def.svg === "star") {
      inner = `<path d="M0 -22 l6.4 13 14.3 2.1 -10.3 10 2.4 14.2 -12.8 -6.7 -12.8 6.7 2.4 -14.2 -10.3 -10 14.3 -2.1z" fill="${def.c1}" stroke="${def.c2}" stroke-width="1.5" filter="url(#xt-soft)"/>`;
    } else if (def.svg === "heart") {
      inner = `<path d="M0 20 C-24 2 -18 -20 0 -10 C18 -20 24 2 0 20z" fill="${def.c1}" stroke="${def.c2}" stroke-width="1.5" filter="url(#xt-soft)"/>`;
    } else {
      inner = `<path d="M-9 -22 h18 v26 a10 10 0 0 1 -10 10 h-2 a10 10 0 0 1 -10 -10 v-6 h10 v6 a2 2 0 0 0 4 0 v-26z" fill="${def.c1}" stroke="${def.c2}" stroke-width="1.6"/><rect x="-9" y="-22" width="18" height="8" rx="2" fill="${def.c2}"/>`;
    }
    g.innerHTML = inner;
    return g;
  }

  function ensureGrads(svg) {
    const defs = svg.querySelector("defs");
    ORNAMENTS.filter((o) => o.svg === "ball").forEach((o) => {
      if (defs.querySelector("#xt-grad-" + o.id)) return;
      const lg = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
      lg.id = "xt-grad-" + o.id; lg.setAttribute("x1", "0"); lg.setAttribute("y1", "0"); lg.setAttribute("x2", "1"); lg.setAttribute("y2", "1");
      lg.innerHTML = `<stop offset="0" stop-color="${o.c1}"/><stop offset="1" stop-color="${o.c2}"/>`;
      defs.appendChild(lg);
    });
    // fairy lights: tiny bulbs along the tier edges
    const lights = svg.querySelector(".xt-lights");
    if (lights && !lights.children.length) {
      const cols = ["#ffd166", "#ff8fab", "#8ed1b2", "#c9b6ff"];
      const cx = TREE_W / 2;
      const pts = [];
      const tiers = [[40, 165, 20, 72], [125, 280, 24, 100], [232, TREE_H - 80, 30, 130]];
      tiers.forEach(([y0, y1, x0, x1]) => {
        for (let i = 0; i <= 9; i++) {
          const t = i / 9, y = y0 + (y1 - y0) * t, x = x0 + (x1 - x0) * t;
          pts.push([cx - x, y]); pts.push([cx + x, y]);
        }
      });
      pts.forEach(([x, y], i) => {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", "3.2");
        c.setAttribute("fill", cols[i % cols.length]); c.setAttribute("class", "xt-bulb");
        c.style.animationDelay = (i * 0.13) + "s";
        lights.appendChild(c);
      });
    }
  }

  function renderTree() {
    const stage = $("#xmasTreeStage");
    if (!stage) return;
    stage.innerHTML = treeSVG();
    const svg = $("svg", stage);
    ensureGrads(svg);
    const layer = svg.querySelector(".xt-items");
    treeItems.forEach((it) => layer.appendChild(ornNode(it)));

    /* interactions — pointer capture so drags keep working past the svg edge */
    let drag = null;
    const pt = (e) => {
      const r = svg.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * TREE_W, y: (e.clientY - r.top) / r.height * TREE_H };
    };
    const findItem = (id) => treeItems.find((i) => i.id === id);
    const onDown = (e) => {
      const g = e.target.closest(".xt-item");
      if (!g) return;
      drag = { id: g.dataset.id, moved: false, start: pt(e), pointerId: e.pointerId };
      g.classList.add("dragging");
      try { svg.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!drag) return;
      const p = pt(e);
      if (Math.abs(p.x - drag.start.x) + Math.abs(p.y - drag.start.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      const it = findItem(drag.id); if (!it) return;
      /* keep the ornament on the tree (clamp to the foliage box) */
      it.x = Math.round(Math.min(TREE_W - 10, Math.max(10, p.x)));
      it.y = Math.round(Math.min(TREE_H - 72, Math.max(34, p.y)));
      const g = layer.querySelector(`[data-id="${it.id}"]`); if (g) g.setAttribute("transform", `translate(${it.x} ${it.y})`);
      e.preventDefault();
    };
    const onUp = (e) => {
      if (!drag) return;
      const g = layer.querySelector(`[data-id="${drag.id}"]`); if (g) g.classList.remove("dragging");
      try { svg.releasePointerCapture(drag.pointerId); } catch (err) {}
      if (drag.moved) save(KEYS.tree, treeItems);
      drag = null;
    };
    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerup", onUp);
    svg.addEventListener("pointercancel", onUp);
    svg.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".xt-item")) return;          // hang a new one (not when grabbing an existing one)
      const p = pt(e);
      if (!inTree(p.x, p.y)) return;
      if (treeItems.length >= 24) { toast("The tree is full ♡ 24 is plenty!"); return; }
      const it = { id: "o" + Date.now().toString(36), x: Math.round(p.x), y: Math.round(p.y), orn: selectedOrn, kind: "orn" };
      treeItems.push(it); layer.appendChild(ornNode(it)); save(KEYS.tree, treeItems);
      if (window.DiaryMagic && window.DiaryMagic.burstConfetti) { try { window.DiaryMagic.burstConfetti(); } catch (err) {} }
    });
    /* remove on long-press (600ms) without moving */
    let lpTimer = 0;
    svg.addEventListener("pointerdown", (e) => {
      const g = e.target.closest(".xt-item"); if (!g) return;
      lpTimer = setTimeout(() => {
        if (drag && drag.moved) return;
        const id = g.dataset.id;
        const it = treeItems.find((i) => i.id === id);
        if (it && it.kind === "photo" && it.idbRef && Media) Media.remove(it.idbRef).catch(() => {});
        treeItems = treeItems.filter((i) => i.id !== id); save(KEYS.tree, treeItems); renderTree(); toast("Taken off the tree ♡");
      }, 600);
    });
    svg.addEventListener("pointerup", () => clearTimeout(lpTimer));
    svg.addEventListener("pointermove", () => clearTimeout(lpTimer));
  }

  function renderTreeTools() {
    const tools = $("#xmasTreeTools");
    if (!tools) return;
    tools.innerHTML = "";
    ORNAMENTS.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "xmas-orn-btn" + (o.id === selectedOrn ? " active" : "");
      b.title = o.label; b.setAttribute("aria-label", "Bauble " + o.label);
      b.innerHTML = `<span class="xo xo-${o.svg}" style="--c1:${o.c1};--c2:${o.c2}"></span>`;
      b.addEventListener("click", () => { selectedOrn = o.id; renderTreeTools(); });
      tools.appendChild(b);
    });
    const photoBtn = document.createElement("button");
    photoBtn.type = "button"; photoBtn.className = "xmas-orn-btn xmas-orn-photo"; photoBtn.title = "Hang a photo";
    photoBtn.innerHTML = `<span class="xo">📸</span>`;
    photoBtn.addEventListener("click", pickPhotoForTree);
    tools.appendChild(photoBtn);
    const clear = document.createElement("button");
    clear.type = "button"; clear.className = "xmas-orn-clear"; clear.textContent = "Start over";
    clear.addEventListener("click", async () => {
      if (!confirm("Take everything off the tree?")) return;
      for (const it of treeItems) if (it.kind === "photo" && it.idbRef && Media) { try { await Media.remove(it.idbRef); } catch (e) {} }
      treeItems = []; save(KEYS.tree, treeItems); renderTree();
    });
    tools.appendChild(clear);
  }

  async function hydrateTreePhotos() {
    let changed = false;
    for (const it of treeItems) {
      if (it.kind === "photo" && it.idbRef && Media) { it.src = (await Media.url(it.idbRef)) || it.src; changed = true; }
    }
    return changed;
  }

  async function pickPhotoForTree() {
    const photos = (window.NADIA_DATA?.gallery?.photos || []).filter((p) => !p.isVideo);
    const pick = await openPhotoPicker(photos, "Pick a photo to hang 📸");
    if (!pick) return;
    if (treeItems.length >= 24) { toast("The tree is full ♡ 24 is plenty!"); return; }
    let src = pick.src, idbRef = null;
    /* gallery photos are remote URLs — store as-is (no IndexedDB needed); keep it light */
    const stage = $("#xmasTreeStage");
    const svg = stage && $("svg", stage);
    const x = TREE_W / 2 + (Math.random() - 0.5) * 60, y = 150 + Math.random() * 180;
    const it = { id: "o" + Date.now().toString(36), x: Math.round(x), y: Math.round(y), orn: "ball-rose", kind: "photo", src };
    treeItems.push(it); save(KEYS.tree, treeItems); renderTree();
    toast("Hung on the tree ♡  drag it where you like");
  }

  /* tiny photo picker modal (reuse .diary-backup-panel look) */
  function openPhotoPicker(photos, title) {
    return new Promise((resolve) => {
      const ov = document.createElement("div");
      ov.className = "xmas-picker";
      ov.innerHTML = `<div class="xmas-picker-inner"><div class="xmas-picker-head"><h3>${title}</h3><button type="button" class="xp-close" aria-label="Close">✕</button></div><div class="xmas-picker-grid">${photos.slice(0, 120).map((p, i) => `<button type="button" data-i="${i}"><img src="${p.src}" alt="" loading="lazy"/></button>`).join("")}</div></div>`;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add("show"));
      const close = (v) => { ov.classList.remove("show"); setTimeout(() => ov.remove(), 200); resolve(v); };
      $(".xp-close", ov).addEventListener("click", () => close(null));
      ov.addEventListener("click", (e) => { if (e.target === ov) close(null); const b = e.target.closest("[data-i]"); if (b) close(photos[+b.dataset.i]); });
    });
  }

  /* =====================================================================
     4) ADVENT CALENDAR — 24 doors, locked by date, photo + line
     ===================================================================== */
  function adventLine(day) {
    /* UI copy only (no romantic lines). Factual, playful, English. */
    const lines = [
      "Day 1 — the tree is up. Tap a bauble and hang it! 🎄", "Hot chocolate day ☕ make it extra foamy.",
      "Put on the coziest socks you own 🧦", "Watch one Christmas movie tonight 🎬", "Text someone a snowflake emoji ❄️",
      "Light a candle (or a lamp) and just breathe 🕯️", "Listen to your favourite song, twice 🎶", "Wear something sparkly today ✨",
      "Take a photo of something red ❤️", "Wrap yourself in a blanket like a burrito 🌯", "Eat something sweet, no guilt 🍰",
      "Write down one thing that made you smile today 📝", "Look up. Find the prettiest light in the room 💡", "Call someone you love 📞",
      "Dance for one full song 💃", "Make a paper snowflake ✂️", "Have a picnic — indoors counts 🧺", "Wear red or green today 🎄",
      "Drink something warm and hold the mug with both hands 🤲", "Give yourself a compliment. Out loud. 😌", "Watch the sky for 2 minutes 🌅",
      "Sing along to a Christmas song, loudly 🎤", "Wrap a little something for someone 🎁", "It's Christmas Eve — hang one more bauble 🎄",
      "Merry Christmas, Nadia 🎁 open your present below!"
    ];
    return lines[day - 1] || "";
  }

  let opened = load(KEYS.opened, []);
  if (!Array.isArray(opened)) opened = [];

  function renderAdvent() {
    const grid = $("#xmasAdvent");
    if (!grid) return;
    const today = M === 11 ? D : (M < 11 ? 0 : 26);
    const sub = $("#xmasAdventSub");
    if (sub) sub.textContent = IS_XMAS_DAY ? "It's Christmas Day — every door is open 🎄" : `December ${Math.min(D, 26)} — ${opened.length} of 24 doors opened`;
    grid.innerHTML = "";
    for (let d = 1; d <= 24; d++) {
      const isOpen = opened.includes(d) || d <= today;
      const canOpen = d <= today;
      const locked = !canOpen;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "xmas-door" + (opened.includes(d) ? " opened" : "") + (locked ? " locked" : "") + (d === today ? " today" : "");
      cell.dataset.day = d;
      cell.innerHTML = `<span class="xd-num">${locked ? "🔒" : d}</span><span class="xd-art">${["🎄","⭐","🎁","❄️","🦌","🔔","🧦","🕯️","🍬","🎅","🌨️","🕯️"][d % 12]}</span>`;
      cell.addEventListener("click", () => openDoor(d));
      grid.appendChild(cell);
    }
  }

  async function openDoor(d) {
    const today = M === 11 ? D : (M < 11 ? 0 : 26);
    if (d > today) { toast(`${d} December — not yet ♡`); return; }
    if (!opened.includes(d)) { opened.push(d); save(KEYS.opened, opened); }
    const cell = $(`.xmas-door[data-day="${d}"]`); if (cell) cell.classList.add("opened");
    const { us, rest } = xmasPhotos();
    const pool = us.length ? us : rest;
    const photo = pool.length ? pool[(d * 7) % pool.length] : null;
    const ov = document.createElement("div");
    ov.className = "xmas-door-pop";
    ov.innerHTML = `<div class="xmas-door-pop-inner">
        <button type="button" class="xd-close" aria-label="Close">✕</button>
        <p class="xd-date">December ${d}</p>
        ${photo ? `<figure class="xd-photo"><img src="${photo.src}" alt=""/><figcaption>${(photo.caption || "").replace(/[<>&]/g, "")}</figcaption></figure>` : ""}
        <p class="xd-line">${adventLine(d)}</p>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add("show"));
    const close = () => { ov.classList.remove("show"); setTimeout(() => ov.remove(), 220); };
    $(".xd-close", ov).addEventListener("click", close);
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    if (window.DiaryMagic && window.DiaryMagic.burstConfetti) { try { window.DiaryMagic.burstConfetti(); } catch (e) {} }
    renderAdvent();
  }

  /* =====================================================================
     5) GIFT BOX — opens Dec 25 (preview: shake), confetti + photo + line
     ===================================================================== */
  let giftState = load(KEYS.gift, { opened: false });

  function renderGift() {
    const stage = $("#xmasGiftStage");
    if (!stage) return;
    const openable = IS_XMAS_DAY || D >= 25 && M === 11 || /[?&]xmas=1/.test(location.search);
    stage.innerHTML = `
      <button type="button" class="xmas-gift ${giftState.opened ? "is-open" : ""}" id="xmasGiftBtn" aria-label="${openable ? "Open present" : "Present — opens on Christmas Day"}">
        <svg viewBox="0 0 200 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs><linearGradient id="xg-box" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e58aa0"/><stop offset="1" stop-color="#c96884"/></linearGradient>
          <linearGradient id="xg-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ddb9"/><stop offset="1" stop-color="#e4c48f"/></linearGradient></defs>
          <ellipse cx="100" cy="168" rx="72" ry="9" fill="rgba(70,40,47,0.10)"/>
          <rect x="38" y="78" width="124" height="86" rx="8" fill="url(#xg-box)"/>
          <rect x="92" y="78" width="16" height="86" fill="url(#xg-lid)"/>
          <g class="xg-lid"><rect x="30" y="60" width="140" height="26" rx="7" fill="url(#xg-lid)"/><rect x="92" y="60" width="16" height="26" fill="#d9a866"/></g>
          <g class="xg-bow"><path d="M100 58 c-10 -22 -36 -18 -30 -4 c4 10 18 8 30 4z" fill="#f3ddb9" stroke="#d9a866" stroke-width="2"/><path d="M100 58 c10 -22 36 -18 30 -4 c-4 10 -18 8 -30 4z" fill="#f3ddb9" stroke="#d9a866" stroke-width="2"/><circle cx="100" cy="58" r="6" fill="#d9a866"/></g>
          <g class="xg-spark" fill="#f6d365"><path d="M50 40 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/><path d="M150 46 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5z"/><circle cx="120" cy="30" r="2"/></g>
        </svg>
        <span class="xg-label">${giftState.opened ? "Opened ♡ tap to see again" : openable ? "Tap to open 🎁" : "Opens on Christmas Day 🎄"}</span>
      </button>`;
    $("#xmasGiftBtn").addEventListener("click", () => {
      if (!openable) { toast("A little patience ♡ it opens on the 25th"); return; }
      openGift();
    });
  }

  function openGift() {
    giftState.opened = true; save(KEYS.gift, giftState);
    renderGift();
    const { us, rest } = xmasPhotos();
    const pool = us.length ? us : rest;
    const photo = pool.length ? pool[(Date.now() / 86400000 | 0) % pool.length] : null;
    const ov = document.createElement("div");
    ov.className = "xmas-door-pop xmas-gift-pop";
    ov.innerHTML = `<div class="xmas-door-pop-inner">
        <button type="button" class="xd-close" aria-label="Close">✕</button>
        <p class="xd-date">Merry Christmas 🎄</p>
        ${photo ? `<figure class="xd-photo"><img src="${photo.src}" alt=""/><figcaption>${(photo.caption || "").replace(/[<>&]/g, "")}</figcaption></figure>` : ""}
        <p class="xd-line">This whole website is your present — and it keeps growing. 💝</p>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add("show"));
    const close = () => { ov.classList.remove("show"); setTimeout(() => ov.remove(), 220); };
    $(".xd-close", ov).addEventListener("click", close);
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    if (window.DiaryMagic && window.DiaryMagic.burstConfetti) { try { window.DiaryMagic.burstConfetti(); setTimeout(() => window.DiaryMagic.burstConfetti(), 350); } catch (e) {} }
  }

  /* =====================================================================
     6) WISHLIST — local list + optional Telegram send (bot config below)
     ===================================================================== */
  let wishes = load(KEYS.wish, []);
  if (!Array.isArray(wishes)) wishes = [];

  /* Telegram: fill in after you create the bot chat (see README in skill).
     Leave TELEGRAM null to keep the wishlist local-only (still cute). */
  const TELEGRAM = (window.NADIA_DATA && window.NADIA_DATA.xmas && window.NADIA_DATA.xmas.telegram) || null;

  function renderWishes() {
    const ul = $("#xmasWishList");
    if (!ul) return;
    ul.innerHTML = wishes.length ? wishes.map((w, i) => `<li><span>${String(w.text).replace(/[<>&]/g, "")}</span><button type="button" data-del="${i}" aria-label="Remove">✕</button></li>`).join("")
      : `<li class="xmas-wish-empty">Nothing yet — what are you wishing for? ⭐</li>`;
    $$("[data-del]", ul).forEach((b) => b.addEventListener("click", () => { wishes.splice(+b.dataset.del, 1); save(KEYS.wish, wishes); renderWishes(); }));
  }

  async function sendWish(text) {
    if (!TELEGRAM || !TELEGRAM.botToken || !TELEGRAM.chatId) return { sent: false };
    try {
      const msg = `🎄 *Nadia's Christmas wishlist*\n${text}`;
      const r = await fetch(`https://api.telegram.org/bot${TELEGRAM.botToken}/sendMessage?chat_id=${TELEGRAM.chatId}&parse_mode=Markdown&text=${encodeURIComponent(msg)}`);
      return { sent: r.ok };
    } catch (e) { return { sent: false }; }
  }

  function bindWishForm() {
    const form = $("#xmasWishForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const inp = $("#xmasWishInput");
      const text = (inp.value || "").trim();
      if (!text) return;
      wishes.push({ text, ts: Date.now() });
      save(KEYS.wish, wishes); inp.value = ""; renderWishes();
      const note = $("#xmasWishNote");
      const res = await sendWish(text);
      if (note) { note.hidden = false; note.textContent = res.sent ? "Sent to Santa's helper ✨" : "Added to your list ♡"; note.className = "xmas-wish-note ok"; setTimeout(() => { note.hidden = true; }, 2600); }
      if (window.DiaryMagic && window.DiaryMagic.burstConfetti) { try { window.DiaryMagic.burstConfetti(); } catch (err) {} }
    });
  }

  /* ------------------------------------------------------------ toast */
  function toast(msg) {
    if (Store && Store.notify) { Store.notify(msg); return; }
    console.log("[xmas]", msg);
  }

  /* ------------------------------------------------------------ init */
  async function init() {
    if (!IS_XMAS) return;
    document.body.classList.add("xmas-on");
    try { initSnow(); } catch (e) { console.warn("snow:", e.message); }
    if (!IS_HOME) return;
    mountHome();
    await hydrateTreePhotos();
    try { renderTree(); renderTreeTools(); } catch (e) { console.warn("tree:", e.message); }
    try { renderAdvent(); } catch (e) { console.warn("advent:", e.message); }
    try { renderGift(); } catch (e) { console.warn("gift:", e.message); }
    try { renderWishes(); bindWishForm(); } catch (e) { console.warn("wish:", e.message); }
    if (window.DiaryMagic && window.DiaryMagic.initReveals) { try { window.DiaryMagic.initReveals(); } catch (e) {} }
    window.NadiaXmas = { treeItems, opened, wishes, renderTree, renderAdvent, renderGift, renderWishes };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
  else init();
})();
