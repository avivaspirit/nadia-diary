/* ==========================================================================
   NADIA'S DIARY — NOËL WONDERLAND (christmas-page.js)
   --------------------------------------------------------------------------
   • 3-Layer Cinematic Snow & Golden Bokeh Canvas (Gentle / Blizzard / Off)
   • Web Audio Celesta Holiday Music Box
   • Live Luxury Countdown
   • Act I: Haute-Couture Botanical Spruce Tree Atelier + Lockets + PNG Export
   • Act II: Interactive Crystal Snowglobe with Swirl Physics
   • Act III: 24-Door Gilded Advent Coffret (with Preview toggle)
   • Act IV: Satin Couture Gift Box + Gilded Santa Stationery Wishlist
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const Store = window.DiaryStore;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const KEYS = {
    tree: "nadiaXmasTreeV2",
    prefs: "nadiaXmasPrefs",
    globe: "nadiaXmasGlobePhoto",
    opened: "nadiaXmasAdvent",
    gift: "nadiaXmasGift",
    wish: "nadiaXmasWishlist"
  };

  const load = (k, fb) =>
    Store
      ? Store.load(k, fb)
      : (() => {
          try {
            const v = JSON.parse(localStorage.getItem(k));
            return v == null ? fb : v;
          } catch (e) {
            return fb;
          }
        })();
  const save = (k, v) =>
    Store
      ? Store.save(k, v).ok
      : (localStorage.setItem(k, JSON.stringify(v)), true);

  function toast(msg, kind) {
    if (Store && Store.notify) Store.notify(msg, kind);
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function getGalleryPools() {
    const g = (window.NADIA_DATA && window.NADIA_DATA.gallery && window.NADIA_DATA.gallery.photos) || [];
    const imgs = g.filter((p) => !p.isVideo && p.src && !/img_6539\.jpg/i.test(p.src));
    const us = imgs.filter((p) => (p.tags || []).includes("us") && !/pov-collage/.test(p.src));
    return { us: us.length ? us : imgs, all: imgs };
  }

  /* =====================================================================
     1) CINEMATIC 3-LAYER SNOW & GOLDEN BOKEH SKY
     ===================================================================== */
  let snowLevel = reducedMotion ? 0 : 1; // 0=off, 1=gentle, 2=blizzard
  let pointerWind = 0;

  function initSkyCanvas() {
    const canvas = $("#noelSkyCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    let bokeh = [], flakes = [], dust = [];

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      bokeh = Array.from({ length: W < 700 ? 12 : 20 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 22 + Math.random() * 54,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -0.06 - Math.random() * 0.14,
        a: 0.04 + Math.random() * 0.08,
        gold: Math.random() < 0.72,
        ph: Math.random() * Math.PI * 2
      }));

      const fCount = W < 700 ? 58 : 110;
      flakes = Array.from({ length: fCount }, () => makeFlake(true));
      dust = Array.from({ length: W < 700 ? 24 : 44 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 1.8,
        vy: 0.15 + Math.random() * 0.35,
        ph: Math.random() * Math.PI * 2,
        a: 0.25 + Math.random() * 0.55
      }));
    }

    function makeFlake(anywhere) {
      const crystal = Math.random() < 0.22;
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : -16,
        r: crystal ? 4.2 + Math.random() * 4.5 : 1.1 + Math.random() * 2.5,
        vy: crystal ? 0.45 + Math.random() * 0.55 : 0.35 + Math.random() * 0.9,
        vx: (Math.random() - 0.5) * 0.35,
        ph: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.015,
        a: crystal ? 0.52 + Math.random() * 0.36 : 0.4 + Math.random() * 0.5,
        crystal
      };
    }

    function drawCrystal(x, y, r, rot, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(214, 150, 170, ${alpha * 0.72})`;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(r * 0.26, -r * 0.78);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(-r * 0.26, -r * 0.78);
        ctx.stroke();
      }
      ctx.restore();
    }

    window.addEventListener("pointermove", (e) => {
      if (!W) return;
      pointerWind = ((e.clientX / W) - 0.5) * 1.1;
    }, { passive: true });

    resize();
    window.addEventListener("resize", resize, { passive: true });

    let running = true;
    document.addEventListener("visibilitychange", () => {
      running = !document.hidden;
      if (running) requestAnimationFrame(tick);
    });

    function tick(t) {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      if (snowLevel > 0) {
        const mult = snowLevel === 2 ? 1.85 : 1;
        // 1. Soft champagne & rose bokeh orbs
        for (const b of bokeh) {
          b.x += b.vx;
          b.y += b.vy;
          b.ph += 0.008;
          if (b.y < -b.r) b.y = H + b.r;
          if (b.x < -b.r) b.x = W + b.r;
          if (b.x > W + b.r) b.x = -b.r;
          const pulse = 0.75 + 0.25 * Math.sin(b.ph);
          const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
          const c = b.gold ? "238, 198, 122" : "232, 156, 176";
          g.addColorStop(0, `rgba(${c}, ${b.a * pulse})`);
          g.addColorStop(1, `rgba(${c}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // 2. Snowflakes + geometric crystals
        const activeCount = snowLevel === 2 ? flakes.length : Math.floor(flakes.length * 0.68);
        for (let i = 0; i < activeCount; i++) {
          const f = flakes[i];
          f.ph += 0.014;
          f.x += (f.vx + Math.sin(f.ph) * 0.35 + pointerWind * 0.45) * mult;
          f.y += f.vy * mult;
          f.rot += f.vrot;
          if (f.y > H + 18 || f.x < -24 || f.x > W + 24) Object.assign(f, makeFlake(false));
          if (f.crystal) {
            drawCrystal(f.x, f.y, f.r, f.rot, f.a);
          } else {
            ctx.globalAlpha = f.a * 0.9;
            ctx.fillStyle = "#ffffff";
            ctx.shadowColor = "rgba(217, 109, 140, 0.25)";
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r + 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
        // 3. Golden stardust
        for (const d of dust) {
          d.ph += 0.035;
          d.y += d.vy * 0.5;
          if (d.y > H + 10) { d.y = -10; d.x = Math.random() * W; }
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(d.ph));
          ctx.globalAlpha = d.a * tw;
          ctx.fillStyle = "#dfa754";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    const btn = $("#toggleSnowBtn");
    const label = $("#snowBtnLabel");
    if (btn && label) {
      const sync = () => {
        const names = ["Snow: Off", "Snow", "Blizzard"];
        label.textContent = names[snowLevel];
        btn.classList.toggle("is-active", snowLevel > 0);
        btn.setAttribute("aria-pressed", snowLevel > 0 ? "true" : "false");
      };
      sync();
      btn.addEventListener("click", () => {
        snowLevel = (snowLevel + 1) % 3;
        sync();
      });
    }
  }

  /* =====================================================================
     2) WEB AUDIO CELESTA HOLIDAY MUSIC BOX
     ===================================================================== */
  function initMusicBox() {
    const btn = $("#toggleChimesBtn");
    const label = $("#chimesBtnLabel");
    if (!btn || !label) return;

    let audioCtx = null;
    let playing = false;
    let timer = 0;
    let step = 0;

    // Gentle celesta arrangement (frequencies in Hz, duration in beats): We Wish You a Merry Christmas + Silent Night motif
    const MELODY = [
      [392.0, 1], [523.25, 1], [523.25, 0.5], [587.33, 0.5], [523.25, 0.5], [493.88, 0.5],
      [440.0, 1], [440.0, 1], [440.0, 1], [587.33, 1], [587.33, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 0.5],
      [493.88, 1], [392.0, 1], [392.0, 1], [659.25, 1], [659.25, 0.5], [698.46, 0.5], [659.25, 0.5], [587.33, 0.5],
      [523.25, 1], [440.0, 1], [392.0, 0.5], [392.0, 0.5], [440.0, 1], [587.33, 1], [493.88, 1], [523.25, 2.2],
      [0, 0.8],
      // Silent Night opening phrase
      [392.0, 1.5], [440.0, 0.5], [392.0, 1], [329.63, 2.4],
      [392.0, 1.5], [440.0, 0.5], [392.0, 1], [329.63, 2.4],
      [587.33, 1.8], [587.33, 0.8], [493.88, 2.2],
      [523.25, 1.8], [523.25, 0.8], [392.0, 2.4],
      [0, 1.0]
    ];

    function playBell(freq) {
      if (!audioCtx || !freq) return;
      const now = audioCtx.currentTime;
      const master = audioCtx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.075, now + 0.018);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
      master.connect(audioCtx.destination);

      const osc1 = audioCtx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(master);

      const osc2 = audioCtx.createOscillator();
      const overGain = audioCtx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, now);
      overGain.gain.setValueAtTime(0.22, now);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc2.connect(overGain);
      overGain.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.6);
      osc2.stop(now + 0.6);
    }

    function scheduleNext() {
      if (!playing) return;
      const [freq, beats] = MELODY[step % MELODY.length];
      step++;
      if (freq > 0) playBell(freq);
      timer = setTimeout(scheduleNext, beats * 430);
    }

    btn.addEventListener("click", () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { toast("Audio not supported in this browser"); return; }
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      playing = !playing;
      btn.classList.toggle("is-active", playing);
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      label.textContent = playing ? "Playing ♪" : "Music Box";
      clearTimeout(timer);
      if (playing) scheduleNext();
    });
  }

  /* =====================================================================
     3) LIVE CHRISTMAS COUNTDOWN
     ===================================================================== */
  function initCountdown() {
    function targetDate() {
      const now = new Date();
      if (now.getMonth() === 11 && now.getDate() === 25) return null;
      const y = now.getFullYear();
      const t = new Date(y, 11, 25, 0, 0, 0);
      return now > t ? new Date(y + 1, 11, 25, 0, 0, 0) : t;
    }
    function tick() {
      const t = targetDate();
      const sub = $("#ncSubtitle");
      const set = (id, v) => { const el = $(id); if (el) el.textContent = String(v).padStart(2, "0"); };
      if (!t) {
        set("#ncDays", 0); set("#ncHours", 0); set("#ncMins", 0); set("#ncSecs", 0);
        if (sub) sub.textContent = "Merry Christmas, Nadia ✦ Today is the day";
        return;
      }
      const diff = Math.max(0, t.getTime() - Date.now());
      set("#ncDays", Math.floor(diff / 86400000));
      set("#ncHours", Math.floor((diff % 86400000) / 3600000));
      set("#ncMins", Math.floor((diff % 3600000) / 60000));
      set("#ncSecs", Math.floor((diff % 60000) / 1000));
    }
    tick();
    setInterval(tick, 1000);
  }

  /* =====================================================================
     4) ACT I — HAUTE-COUTURE BOTANICAL SPRUCE TREE ATELIER
     ===================================================================== */
  const TW = 480, TH = 560;
  const LIGHT_PALETTES = {
    champagne: ["#fff6d6", "#f8d888", "#ffebb3", "#e6b85c"],
    rose: ["#ffd6e0", "#ff9ebb", "#fff0c9", "#f4a5be"],
    frost: ["#e4f4ff", "#ffffff", "#b8dcff", "#d8ecff"],
    classic: ["#ffd875", "#ff6b8a", "#72e0a8", "#fff3cc"]
  };

  const ORNAMENTS = [
    { id: "rose-orb", name: "Rose Quartz" },
    { id: "gold-filigree", name: "Gold Filigree" },
    { id: "emerald-orb", name: "Emerald Orb" },
    { id: "pearl-drop", name: "Pearl Finial" },
    { id: "crystal-flake", name: "Snowflake" },
    { id: "velvet-bow", name: "Velvet Bow" },
    { id: "gold-heart", name: "Gilded Heart" },
    { id: "candy-cane", name: "Peppermint" }
  ];

  let prefs = load(KEYS.prefs, { lights: "champagne", topper: "star" });
  if (!prefs || typeof prefs !== "object") prefs = { lights: "champagne", topper: "star" };
  let treeItems = load(KEYS.tree, null);
  let selectedOrn = "rose-orb";
  let selectedItemId = null;

  function buildStarterTree() {
    const { us } = getGalleryPools();
    const starter = [
      { id: "s1", x: 240, y: 156, orn: "gold-filigree", kind: "orn", scale: 1 },
      { id: "s2", x: 204, y: 212, orn: "rose-orb", kind: "orn", scale: 1 },
      { id: "s3", x: 278, y: 220, orn: "crystal-flake", kind: "orn", scale: 1 },
      { id: "s4", x: 174, y: 288, orn: "velvet-bow", kind: "orn", scale: 1.05 },
      { id: "s5", x: 298, y: 292, orn: "gold-filigree", kind: "orn", scale: 1 },
      { id: "s6", x: 152, y: 368, orn: "rose-orb", kind: "orn", scale: 1.05 },
      { id: "s7", x: 238, y: 362, orn: "gold-heart", kind: "orn", scale: 1.05 },
      { id: "s8", x: 326, y: 374, orn: "pearl-drop", kind: "orn", scale: 1.05 },
      { id: "s9", x: 188, y: 428, orn: "emerald-orb", kind: "orn", scale: 1 },
      { id: "s10", x: 292, y: 428, orn: "velvet-bow", kind: "orn", scale: 1.05 }
    ];
    if (us.length) {
      starter.push({ id: "sl1", x: 240, y: 278, orn: "gold-filigree", kind: "photo", src: us[0].src, scale: 1.05 });
    }
    return starter;
  }

  if (!Array.isArray(treeItems)) {
    treeItems = buildStarterTree();
    save(KEYS.tree, treeItems);
  }

  function ornamentMarkup(id, previewOnly) {
    const s = previewOnly ? "" : 'filter="url(#nt-drop)"';
    switch (id) {
      case "rose-orb":
        return `
          <g ${s}>
            <line x1="0" y1="-22" x2="0" y2="-16" stroke="#f0d394" stroke-width="1.4"/>
            <rect x="-4" y="-18" width="8" height="5" rx="1.5" fill="url(#nt-gold)"/>
            <circle cx="0" cy="0" r="15.5" fill="url(#nt-rose-glass)" stroke="rgba(255,235,240,0.45)" stroke-width="0.8"/>
            <path d="M-14 2 Q0 10 14 -2" fill="none" stroke="url(#nt-gold)" stroke-width="1.6" opacity="0.85"/>
            <ellipse cx="-5" cy="-5.5" rx="4.2" ry="6.2" transform="rotate(-24 -5 -5.5)" fill="rgba(255,255,255,0.52)"/>
          </g>`;
      case "gold-filigree":
        return `
          <g ${s}>
            <line x1="0" y1="-22" x2="0" y2="-16" stroke="#f0d394" stroke-width="1.4"/>
            <rect x="-4" y="-18" width="8" height="5" rx="1.5" fill="url(#nt-gold)"/>
            <circle cx="0" cy="0" r="15.5" fill="url(#nt-champagne-orb)" stroke="rgba(255,248,225,0.55)" stroke-width="0.9"/>
            <path d="M-13 0 L0 -8 L13 0 L0 8 Z" fill="none" stroke="#fff7df" stroke-width="1.1" opacity="0.72"/>
            <circle cx="0" cy="0" r="2.2" fill="#fffaf0"/>
            <ellipse cx="-5" cy="-5" rx="3.8" ry="5.5" transform="rotate(-22 -5 -5)" fill="rgba(255,255,255,0.55)"/>
          </g>`;
      case "emerald-orb":
        return `
          <g ${s}>
            <line x1="0" y1="-22" x2="0" y2="-16" stroke="#f0d394" stroke-width="1.4"/>
            <rect x="-4" y="-18" width="8" height="5" rx="1.5" fill="url(#nt-gold)"/>
            <circle cx="0" cy="0" r="15.5" fill="url(#nt-emerald-orb)" stroke="rgba(229,190,117,0.55)" stroke-width="0.9"/>
            <path d="M0 -7 L1.9 -1.9 L7 0 L1.9 1.9 L0 7 L-1.9 1.9 L-7 0 L-1.9 -1.9 Z" fill="#fae3b2"/>
            <ellipse cx="-5.5" cy="-5.5" rx="3.5" ry="5.5" transform="rotate(-24 -5.5 -5.5)" fill="rgba(255,255,255,0.40)"/>
          </g>`;
      case "pearl-drop":
        return `
          <g ${s}>
            <line x1="0" y1="-24" x2="0" y2="-17" stroke="#f0d394" stroke-width="1.4"/>
            <rect x="-3.5" y="-19" width="7" height="4.5" rx="1.5" fill="url(#nt-gold)"/>
            <path d="M0 -15 C9 -6 11 4 0 19 C-11 4 -9 -6 0 -15 Z" fill="url(#nt-pearl-drop)" stroke="url(#nt-gold)" stroke-width="1"/>
            <circle cx="0" cy="2" r="3" fill="url(#nt-gold)"/>
            <ellipse cx="-3" cy="-3" rx="2" ry="5" fill="rgba(255,255,255,0.72)"/>
          </g>`;
      case "crystal-flake":
        return `
          <g ${s} stroke="#f7fbff" stroke-width="1.8" stroke-linecap="round">
            <line x1="0" y1="-17" x2="0" y2="17"/>
            <line x1="-14.7" y1="-8.5" x2="14.7" y2="8.5"/>
            <line x1="14.7" y1="-8.5" x2="-14.7" y2="8.5"/>
            <path d="M-3 -12 L0 -9 L3 -12 M-3 12 L0 9 L3 12 M-11 -4 L-8 -5 L-9 -8 M11 4 L8 5 L9 8 M11 -4 L8 -5 L9 -8 M-11 4 L-8 5 L-9 8" fill="none" stroke-width="1.3"/>
            <circle cx="0" cy="0" r="3.4" fill="#fae3b2" stroke="none"/>
          </g>`;
      case "velvet-bow":
        return `
          <g ${s}>
            <path d="M0 0 C-10 -12 -22 -8 -18 2 C-14 10 -4 5 0 0 Z" fill="url(#nt-velvet)" stroke="#f0c8d2" stroke-width="0.7"/>
            <path d="M0 0 C10 -12 22 -8 18 2 C14 10 4 5 0 0 Z" fill="url(#nt-velvet)" stroke="#f0c8d2" stroke-width="0.7"/>
            <path d="M-2 2 L-11 19 L-4 16 L1 3 Z" fill="url(#nt-velvet)"/>
            <path d="M2 2 L11 19 L4 16 L-1 3 Z" fill="url(#nt-velvet)"/>
            <circle cx="0" cy="0" r="4.2" fill="url(#nt-gold)"/>
          </g>`;
      case "gold-heart":
        return `
          <g ${s}>
            <line x1="0" y1="-20" x2="0" y2="-11" stroke="#f0d394" stroke-width="1.4"/>
            <path d="M0 15 C-19 2 -16 -15 0 -7 C16 -15 19 2 0 15 Z" fill="url(#nt-rose-glass)" stroke="url(#nt-gold)" stroke-width="1.8"/>
            <ellipse cx="-5" cy="-4" rx="2.6" ry="4" transform="rotate(-20 -5 -4)" fill="rgba(255,255,255,0.52)"/>
          </g>`;
      case "candy-cane":
      default:
        return `
          <g ${s}>
            <path d="M-4 17 L-4 -6 A8.5 8.5 0 0 1 13 -6" fill="none" stroke="#fffaf3" stroke-width="6.5" stroke-linecap="round"/>
            <path d="M-4 17 L-4 -6 A8.5 8.5 0 0 1 13 -6" fill="none" stroke="#c83e5b" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="4.5 5.5"/>
            <circle cx="-4" cy="-2" r="3" fill="url(#nt-gold)"/>
          </g>`;
    }
  }

  function topperMarkup(kind) {
    if (kind === "bow") {
      return `
        <g transform="translate(240 48)" filter="url(#nt-glow-filter)">
          <circle cx="0" cy="0" r="34" fill="url(#nt-topper-aura)" class="nt-topper-halo"/>
          <path d="M0 0 C-18 -24 -44 -14 -34 6 C-26 20 -8 10 0 0 Z" fill="url(#nt-velvet)" stroke="#f6dfad" stroke-width="1.3"/>
          <path d="M0 0 C18 -24 44 -14 34 6 C26 20 8 10 0 0 Z" fill="url(#nt-velvet)" stroke="#f6dfad" stroke-width="1.3"/>
          <path d="M-4 4 L-20 40 L-7 33 L2 6 Z" fill="url(#nt-velvet)" stroke="#f6dfad" stroke-width="0.9"/>
          <path d="M4 4 L20 40 L7 33 L-2 6 Z" fill="url(#nt-velvet)" stroke="#f6dfad" stroke-width="0.9"/>
          <circle cx="0" cy="0" r="8" fill="url(#nt-gold)" stroke="#fff6de" stroke-width="1.2"/>
        </g>`;
    }
    if (kind === "crown") {
      return `
        <g transform="translate(240 46)" filter="url(#nt-glow-filter)">
          <circle cx="0" cy="0" r="36" fill="url(#nt-topper-aura)" class="nt-topper-halo"/>
          <path d="M-22 14 L-26 -8 L-10 4 L0 -18 L10 4 L26 -8 L22 14 Z" fill="url(#nt-gold)" stroke="#fff7df" stroke-width="1.4" stroke-linejoin="round"/>
          <rect x="-22" y="13" width="44" height="6" rx="3" fill="url(#nt-gold)"/>
          <circle cx="0" cy="-20" r="3.5" fill="#fffaf0"/>
          <circle cx="-26" cy="-10" r="2.8" fill="#ffd6e0"/>
          <circle cx="26" cy="-10" r="2.8" fill="#ffd6e0"/>
          <circle cx="0" cy="7" r="3" fill="#e88aa0"/>
        </g>`;
    }
    // Star of Noël (8-point sculpted champagne starburst)
    return `
      <g transform="translate(240 44)" filter="url(#nt-glow-filter)">
        <circle cx="0" cy="0" r="42" fill="url(#nt-topper-aura)" class="nt-topper-halo"/>
        <path d="M0 -30 L6 -9 L27 -16 L11 0 L27 16 L6 9 L0 30 L-6 9 L-27 16 L-11 0 L-27 -16 L-6 -9 Z" fill="url(#nt-gold)" stroke="#fff8e3" stroke-width="1.2"/>
        <path d="M0 -20 L3.5 -3.5 L20 0 L3.5 3.5 L0 20 L-3.5 3.5 L-20 0 L-3.5 -3.5 Z" fill="#fffaf0" opacity="0.9"/>
        <circle cx="0" cy="0" r="4.5" fill="#fffdf6"/>
      </g>`;
  }

  function buildTreeSVG() {
    const palette = LIGHT_PALETTES[prefs.lights] || LIGHT_PALETTES.champagne;
    // 7 organic scalloped botanical pine tiers (from wide bottom up to delicate crown)
    const tiers = [
      // Bottom tier (y 380..466, half-width 176)
      { yTop: 342, yBot: 458, w: 174, fill: "url(#nt-pine-dark)", snow: true },
      { yTop: 294, yBot: 408, w: 152, fill: "url(#nt-pine-mid)", snow: true },
      { yTop: 244, yBot: 356, w: 132, fill: "url(#nt-pine-dark)", snow: true },
      { yTop: 196, yBot: 302, w: 112, fill: "url(#nt-pine-mid)", snow: true },
      { yTop: 150, yBot: 246, w: 92, fill: "url(#nt-pine-bright)", snow: true },
      { yTop: 108, yBot: 192, w: 70, fill: "url(#nt-pine-mid)", snow: true },
      { yTop: 62, yBot: 142, w: 46, fill: "url(#nt-pine-bright)", snow: true }
    ];

    function boughPath(cx, yTop, yBot, w) {
      // Lush scalloped evergreen silhouette with organic drooping bough tips
      const midY = yTop + (yBot - yTop) * 0.56;
      return `M ${cx} ${yTop}
        C ${cx + w * 0.28} ${yTop + (yBot - yTop) * 0.25}, ${cx + w * 0.68} ${midY}, ${cx + w} ${yBot - 6}
        Q ${cx + w * 0.78} ${yBot + 14}, ${cx + w * 0.56} ${yBot - 2}
        Q ${cx + w * 0.32} ${yBot + 18}, ${cx + w * 0.14} ${yBot + 2}
        Q ${cx} ${yBot + 15}, ${cx - w * 0.14} ${yBot + 2}
        Q ${cx - w * 0.32} ${yBot + 18}, ${cx - w * 0.56} ${yBot - 2}
        Q ${cx - w * 0.78} ${yBot + 14}, ${cx - w} ${yBot - 6}
        C ${cx - w * 0.68} ${midY}, ${cx - w * 0.28} ${yTop + (yBot - yTop) * 0.25}, ${cx} ${yTop} Z`;
    }

    function snowTipPath(cx, yBot, w) {
      return `M ${cx + w} ${yBot - 6}
        Q ${cx + w * 0.78} ${yBot + 12}, ${cx + w * 0.56} ${yBot - 2}
        Q ${cx + w * 0.32} ${yBot + 16}, ${cx + w * 0.14} ${yBot + 2}
        Q ${cx} ${yBot + 13}, ${cx - w * 0.14} ${yBot + 2}
        Q ${cx - w * 0.32} ${yBot + 16}, ${cx - w * 0.56} ${yBot - 2}
        Q ${cx - w * 0.78} ${yBot + 12}, ${cx - w} ${yBot - 6}`;
    }

    const tiersHtml = tiers.map((t, i) => `
      <g class="nt-tier">
        <path d="${boughPath(240, t.yTop, t.yBot, t.w)}" fill="${t.fill}" filter="url(#nt-bough-shadow)"/>
        <path d="${boughPath(240, t.yTop + 4, t.yBot - 10, t.w * 0.86)}" fill="url(#nt-pine-sheen)" opacity="${0.22 + i * 0.03}"/>
        <path d="${snowTipPath(240, t.yBot, t.w)}" fill="none" stroke="rgba(255, 250, 240, 0.32)" stroke-width="2.6" stroke-linecap="round"/>
      </g>`).join("");

    // Graceful catenary draped champagne-gold bead garlands + glowing fairy bulbs
    const garlands = [
      { x1: 204, y1: 126, cx: 242, cy: 152, x2: 278, y2: 128 },
      { x1: 180, y1: 182, cx: 244, cy: 218, x2: 304, y2: 184 },
      { x1: 152, y1: 242, cx: 240, cy: 286, x2: 332, y2: 246 },
      { x1: 128, y1: 308, cx: 240, cy: 358, x2: 354, y2: 310 },
      { x1: 102, y1: 378, cx: 240, cy: 432, x2: 380, y2: 380 }
    ];

    const garlandHtml = garlands.map((g) => `
      <path d="M ${g.x1} ${g.y1} Q ${g.cx} ${g.cy} ${g.x2} ${g.y2}" fill="none" stroke="url(#nt-gold)" stroke-width="2.2" stroke-dasharray="1 7" stroke-linecap="round" opacity="0.88"/>
      <path d="M ${g.x1} ${g.y1} Q ${g.cx} ${g.cy} ${g.x2} ${g.y2}" fill="none" stroke="rgba(250,227,178,0.28)" stroke-width="1"/>
    `).join("");

    // Fairy light bulbs distributed along the draped catenaries
    let bulbsHtml = "";
    let bIdx = 0;
    garlands.forEach((g, gi) => {
      const steps = 6 + gi;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const bx = mt * mt * g.x1 + 2 * mt * t * g.cx + t * t * g.x2;
        const by = mt * mt * g.y1 + 2 * mt * t * g.cy + t * t * g.y2;
        const col = palette[bIdx % palette.length];
        const delay = ((bIdx * 0.23) % 2.8).toFixed(2);
        bulbsHtml += `
          <g class="nt-bulb" style="animation-delay:${delay}s">
            <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="8.5" fill="${col}" opacity="0.22"/>
            <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="3.2" fill="${col}"/>
            <circle cx="${(bx - 0.8).toFixed(1)}" cy="${(by - 0.8).toFixed(1)}" r="1.1" fill="#ffffff" opacity="0.9"/>
          </g>`;
        bIdx++;
      }
    });

    return `
    <svg viewBox="0 0 ${TW} ${TH}" class="noel-tree-svg" id="noelTreeSvg" xmlns="http://www.w3.org/2000/svg" aria-label="Couture Christmas Tree">
      <defs>
        <radialGradient id="nt-backlight" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#f3d28f" stop-opacity="0.26"/>
          <stop offset="55%" stop-color="#c9748e" stop-opacity="0.10"/>
          <stop offset="100%" stop-color="#08130f" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="nt-topper-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff4ce" stop-opacity="0.82"/>
          <stop offset="45%" stop-color="#e5be75" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#e5be75" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="nt-pine-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1d563f"/>
          <stop offset="60%" stop-color="#113828"/>
          <stop offset="100%" stop-color="#0a241a"/>
        </linearGradient>
        <linearGradient id="nt-pine-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#286c4f"/>
          <stop offset="65%" stop-color="#154733"/>
          <stop offset="100%" stop-color="#0d2e21"/>
        </linearGradient>
        <linearGradient id="nt-pine-bright" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#358260"/>
          <stop offset="65%" stop-color="#1b543c"/>
          <stop offset="100%" stop-color="#103626"/>
        </linearGradient>
        <linearGradient id="nt-pine-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9fe0be" stop-opacity="0.65"/>
          <stop offset="100%" stop-color="#113828" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="nt-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff0c9"/>
          <stop offset="45%" stop-color="#e2b462"/>
          <stop offset="100%" stop-color="#9f6e29"/>
        </linearGradient>
        <radialGradient id="nt-rose-glass" cx="34%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffdbe6"/>
          <stop offset="48%" stop-color="#d86d8c"/>
          <stop offset="100%" stop-color="#7c2842"/>
        </radialGradient>
        <radialGradient id="nt-champagne-orb" cx="34%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fff8e0"/>
          <stop offset="48%" stop-color="#dfb160"/>
          <stop offset="100%" stop-color="#8b5e22"/>
        </radialGradient>
        <radialGradient id="nt-emerald-orb" cx="34%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#95e0bd"/>
          <stop offset="50%" stop-color="#257555"/>
          <stop offset="100%" stop-color="#0c3424"/>
        </radialGradient>
        <linearGradient id="nt-pearl-drop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#f6e9d7"/>
          <stop offset="100%" stop-color="#d8b994"/>
        </linearGradient>
        <linearGradient id="nt-velvet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#cf4e70"/>
          <stop offset="55%" stop-color="#8d2442"/>
          <stop offset="100%" stop-color="#581227"/>
        </linearGradient>
        <linearGradient id="nt-trunk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3c2216"/>
          <stop offset="45%" stop-color="#6b412c"/>
          <stop offset="100%" stop-color="#2e180f"/>
        </linearGradient>
        <linearGradient id="nt-skirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6b1f37"/>
          <stop offset="100%" stop-color="#340c19"/>
        </linearGradient>
        <filter id="nt-bough-shadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#030806" flood-opacity="0.55"/>
        </filter>
        <filter id="nt-drop" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#050807" flood-opacity="0.52"/>
        </filter>
        <filter id="nt-glow-filter" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#fae3b2" flood-opacity="0.55"/>
        </filter>
        <clipPath id="nt-locket-clip"><circle cx="0" cy="0" r="19"/></clipPath>
      </defs>

      <!-- Warm Salon Backlight -->
      <ellipse cx="240" cy="270" rx="225" ry="250" fill="url(#nt-backlight)"/>
      <!-- Pleated Velvet Tree Skirt & Ground Shadow -->
      <ellipse cx="240" cy="512" rx="166" ry="26" fill="rgba(0,0,0,0.45)"/>
      <ellipse cx="240" cy="505" rx="146" ry="22" fill="url(#nt-skirt)" stroke="url(#nt-gold)" stroke-width="2"/>
      <!-- Trunk & Brass Collar -->
      <rect x="224" y="446" width="32" height="58" rx="4" fill="url(#nt-trunk)"/>
      <rect x="218" y="492" width="44" height="10" rx="5" fill="url(#nt-gold)"/>

      <!-- 7 Botanical Spruce Tiers -->
      ${tiersHtml}

      <!-- Draped Champagne Bead Garlands & Fairy Lights -->
      <g class="nt-garlands" aria-hidden="true">${garlandHtml}</g>
      <g class="nt-lights" aria-hidden="true">${bulbsHtml}</g>

      <!-- Couture Wrapped Gifts Beneath the Boughs -->
      <g class="nt-gifts" filter="url(#nt-drop)">
        <!-- Left blush satin box -->
        <g transform="translate(116 468)">
          <rect x="0" y="10" width="54" height="38" rx="5" fill="url(#nt-velvet)"/>
          <rect x="-3" y="4" width="60" height="11" rx="3" fill="#a83656"/>
          <rect x="23" y="4" width="8" height="44" fill="url(#nt-gold)"/>
          <path d="M27 4 C20 -8 10 -4 14 4 Z M27 4 C34 -8 44 -4 40 4 Z" fill="url(#nt-gold)"/>
        </g>
        <!-- Center-left ivory & gold parcel -->
        <g transform="translate(178 480)">
          <rect x="0" y="8" width="44" height="30" rx="4" fill="#f7ebda"/>
          <rect x="-2" y="3" width="48" height="9" rx="2.5" fill="#fffaf2"/>
          <rect x="19" y="3" width="6" height="35" fill="#a63a59"/>
          <circle cx="22" cy="3" r="3.5" fill="#d4a059"/>
        </g>
        <!-- Right champagne gold box -->
        <g transform="translate(262 474)">
          <rect x="0" y="9" width="52" height="35" rx="5" fill="url(#nt-gold)"/>
          <rect x="-3" y="3" width="58" height="10" rx="3" fill="#fae3b2"/>
          <rect x="22" y="3" width="8" height="41" fill="#8b2644"/>
          <path d="M26 3 C20 -8 11 -4 15 3 Z M26 3 C32 -8 41 -4 37 3 Z" fill="#a63a59"/>
        </g>
        <!-- Far-right emerald velvet gift -->
        <g transform="translate(324 472)">
          <rect x="0" y="8" width="42" height="34" rx="4" fill="#174d37"/>
          <rect x="-2" y="3" width="46" height="9" rx="2.5" fill="#236b4e"/>
          <rect x="18" y="3" width="6" height="39" fill="url(#nt-gold)"/>
          <circle cx="21" cy="3" r="3.5" fill="#fae3b2"/>
        </g>
      </g>

      <!-- Couture Tree Topper -->
      <g class="nt-topper">${topperMarkup(prefs.topper)}</g>

      <!-- Hung Ornaments & Gilded Photo Lockets -->
      <g class="nt-items"></g>
    </svg>`;
  }

  function inSpruce(x, y) {
    if (y < 72 || y > 456) return false;
    const t = (y - 66) / (456 - 66);
    const half = 22 + t * 148;
    return Math.abs(x - 240) <= half;
  }

  function createOrnElement(item) {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const sc = item.scale || 1;
    g.setAttribute("class", "nt-item" + (item.id === selectedItemId ? " is-selected" : ""));
    g.setAttribute("transform", `translate(${item.x} ${item.y}) scale(${sc})`);
    g.dataset.id = item.id;

    if (item.kind === "photo" && item.src) {
      g.innerHTML = `
        <g filter="url(#nt-drop)">
          <line x1="0" y1="-32" x2="0" y2="-23" stroke="#f0d394" stroke-width="1.6"/>
          <path d="M0 -24 C-6 -30 -13 -27 -10 -22 C-7 -18 -2 -21 0 -24 Z M0 -24 C6 -30 13 -27 10 -22 C7 -18 2 -21 0 -24 Z" fill="url(#nt-velvet)"/>
          <circle r="23.5" fill="url(#nt-gold)"/>
          <circle r="20.5" fill="#fffdf9"/>
          <image href="${escapeHtml(item.src)}" x="-19" y="-19" width="38" height="38" preserveAspectRatio="xMidYMid slice" clip-path="url(#nt-locket-clip)"/>
          <circle r="19.5" fill="none" stroke="url(#nt-gold)" stroke-width="1.6"/>
        </g>`;
    } else {
      g.innerHTML = ornamentMarkup(item.orn, false);
    }
    return g;
  }

  function syncSelectedBar() {
    const bar = $("#treeSelectedBar");
    const lbl = $("#tsbLabel");
    if (!bar) return;
    const item = treeItems.find((i) => i.id === selectedItemId);
    if (!item) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const def = ORNAMENTS.find((o) => o.id === item.orn);
    if (lbl) lbl.textContent = item.kind === "photo" ? "Gilded Photo Locket selected" : `${def ? def.name : "Ornament"} selected`;
  }

  function renderTree() {
    const stage = $("#noelTreeStage");
    if (!stage) return;
    stage.innerHTML = buildTreeSVG();
    const svg = $("#noelTreeSvg", stage);
    const layer = svg.querySelector(".nt-items");
    treeItems.forEach((it) => layer.appendChild(createOrnElement(it)));

    const countEl = $("#treeOrnCount");
    if (countEl) countEl.textContent = `${treeItems.length} / 32`;
    syncSelectedBar();

    const toSvgPt = (e) => {
      const r = svg.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * TW,
        y: ((e.clientY - r.top) / r.height) * TH
      };
    };

    let drag = null;
    svg.addEventListener("pointerdown", (e) => {
      const targetItem = e.target.closest(".nt-item");
      if (targetItem) {
        const id = targetItem.dataset.id;
        selectedItemId = id;
        layer.querySelectorAll(".nt-item").forEach((n) => n.classList.toggle("is-selected", n.dataset.id === id));
        syncSelectedBar();
        drag = { id, moved: false, start: toSvgPt(e), pointerId: e.pointerId };
        targetItem.classList.add("dragging");
        try { svg.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
        return;
      }

      // Clicking empty pine boughs hangs the currently selected ornament
      const p = toSvgPt(e);
      if (!inSpruce(p.x, p.y)) {
        selectedItemId = null;
        layer.querySelectorAll(".nt-item").forEach((n) => n.classList.remove("is-selected"));
        syncSelectedBar();
        return;
      }
      if (treeItems.length >= 32) {
        toast("Your tree is gleaming with 32 ornaments ✦");
        return;
      }
      const it = {
        id: "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        x: Math.round(p.x),
        y: Math.round(p.y),
        orn: selectedOrn,
        kind: "orn",
        scale: 1
      };
      treeItems.push(it);
      selectedItemId = it.id;
      save(KEYS.tree, treeItems);
      renderTree();
      if (window.DiaryMagic && window.DiaryMagic.burstConfetti) {
        try { window.DiaryMagic.burstConfetti(1200); } catch (err) {}
      }
    });

    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const p = toSvgPt(e);
      if (Math.abs(p.x - drag.start.x) + Math.abs(p.y - drag.start.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      const it = treeItems.find((i) => i.id === drag.id);
      if (!it) return;
      it.x = Math.round(Math.min(TW - 24, Math.max(24, p.x)));
      it.y = Math.round(Math.min(454, Math.max(76, p.y)));
      const g = layer.querySelector(`[data-id="${it.id}"]`);
      if (g) g.setAttribute("transform", `translate(${it.x} ${it.y}) scale(${it.scale || 1})`);
      e.preventDefault();
    });

    const endDrag = () => {
      if (!drag) return;
      const g = layer.querySelector(`[data-id="${drag.id}"]`);
      if (g) g.classList.remove("dragging");
      try { svg.releasePointerCapture(drag.pointerId); } catch (err) {}
      if (drag.moved) save(KEYS.tree, treeItems);
      drag = null;
    };
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);
  }

  function renderOrnTray() {
    const tray = $("#noelOrnTray");
    if (!tray) return;
    tray.innerHTML = "";
    ORNAMENTS.forEach((o) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "noel-orn-choice" + (o.id === selectedOrn ? " is-active" : "");
      btn.innerHTML = `
        <svg viewBox="-24 -24 48 48" aria-hidden="true">
          <defs>
            <linearGradient id="nt-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0c9"/><stop offset="45%" stop-color="#e2b462"/><stop offset="100%" stop-color="#9f6e29"/></linearGradient>
            <radialGradient id="nt-rose-glass" cx="34%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffdbe6"/><stop offset="48%" stop-color="#d86d8c"/><stop offset="100%" stop-color="#7c2842"/></radialGradient>
            <radialGradient id="nt-champagne-orb" cx="34%" cy="30%" r="70%"><stop offset="0%" stop-color="#fff8e0"/><stop offset="48%" stop-color="#dfb160"/><stop offset="100%" stop-color="#8b5e22"/></radialGradient>
            <radialGradient id="nt-emerald-orb" cx="34%" cy="30%" r="70%"><stop offset="0%" stop-color="#95e0bd"/><stop offset="50%" stop-color="#257555"/><stop offset="100%" stop-color="#0c3424"/></radialGradient>
            <linearGradient id="nt-pearl-drop" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#f6e9d7"/><stop offset="100%" stop-color="#d8b994"/></linearGradient>
            <linearGradient id="nt-velvet" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#cf4e70"/><stop offset="55%" stop-color="#8d2442"/><stop offset="100%" stop-color="#581227"/></linearGradient>
          </defs>
          ${ornamentMarkup(o.id, true)}
        </svg>
        <span>${escapeHtml(o.name)}</span>`;
      btn.addEventListener("click", () => {
        selectedOrn = o.id;
        renderOrnTray();
      });
      tray.appendChild(btn);
    });
  }

  function openPhotoPicker(title) {
    const { us, all } = getGalleryPools();
    const list = [...us, ...all.filter((p) => !us.includes(p))].slice(0, 96);
    return new Promise((resolve) => {
      const ov = document.createElement("div");
      ov.className = "noel-modal";
      ov.innerHTML = `
        <div class="noel-modal-card noel-modal-wide">
          <button type="button" class="noel-modal-close" aria-label="Close">✕</button>
          <p class="noel-eyebrow">NADIA'S ALBUM</p>
          <h3 style="font-family:var(--font-editorial);font-size:1.75rem;margin:0;color:var(--noel-ink);">${escapeHtml(title)}</h3>
          <div class="nm-picker-grid">
            ${list.map((p, i) => `<button type="button" data-i="${i}" aria-label="Choose photo"><img src="${escapeHtml(p.src)}" alt="" loading="lazy"/></button>`).join("")}
          </div>
        </div>`;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add("show"));
      const close = (val) => {
        ov.classList.remove("show");
        setTimeout(() => ov.remove(), 220);
        resolve(val);
      };
      $(".noel-modal-close", ov).addEventListener("click", () => close(null));
      ov.addEventListener("click", (e) => {
        if (e.target === ov) close(null);
        const btn = e.target.closest("[data-i]");
        if (btn) close(list[Number(btn.dataset.i)]);
      });
    });
  }

  function exportTreePostcard() {
    const svg = $("#noelTreeSvg");
    if (!svg) return;
    const clone = svg.cloneNode(true);
    // Strip remote <image> tags only if tainted, or render cleanly via blob
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 960;
      c.height = 1220;
      const ctx = c.getContext("2d");
      const bg = ctx.createLinearGradient(0, 0, 0, c.height);
      bg.addColorStop(0, "#fffbf8");
      bg.addColorStop(0.55, "#fdf0f4");
      bg.addColorStop(1, "#fbf3ea");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = "rgba(201,148,73,0.48)";
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, c.width - 56, c.height - 56);
      ctx.drawImage(img, 0, 50, 960, 1120);
      ctx.fillStyle = "#9c3a57";
      ctx.font = "italic 600 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("Nadia's Diary · Noël 2026", c.width / 2, 1168);
      URL.revokeObjectURL(url);
      try {
        const a = document.createElement("a");
        a.download = "nadia-noel-tree-2026.png";
        a.href = c.toDataURL("image/png");
        a.click();
        toast("Saved your Noël tree postcard ✦", "ok");
      } catch (e) {
        toast("Postcard preview ready — photo lockets restrict cross-origin export, remove lockets to export PNG.");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("Could not export postcard right now.");
    };
    img.src = url;
  }

  function bindTreeControls() {
    // Lighting mode buttons
    const lm = $("#treeLightModes");
    if (lm) {
      lm.querySelectorAll(".tlm-btn").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.mode === prefs.lights);
        b.addEventListener("click", () => {
          prefs.lights = b.dataset.mode;
          save(KEYS.prefs, prefs);
          lm.querySelectorAll(".tlm-btn").forEach((x) => x.classList.toggle("is-active", x === b));
          renderTree();
        });
      });
    }

    // Topper buttons
    const tm = $("#treeTopperModes");
    if (tm) {
      tm.querySelectorAll(".ttm-btn").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.topper === prefs.topper);
        b.addEventListener("click", () => {
          prefs.topper = b.dataset.topper;
          save(KEYS.prefs, prefs);
          tm.querySelectorAll(".ttm-btn").forEach((x) => x.classList.toggle("is-active", x === b));
          renderTree();
        });
      });
    }

    // Selected ornament controls
    const adjustScale = (delta) => {
      const it = treeItems.find((i) => i.id === selectedItemId);
      if (!it) return;
      it.scale = Math.round(Math.min(1.5, Math.max(0.65, (it.scale || 1) + delta)) * 100) / 100;
      save(KEYS.tree, treeItems);
      renderTree();
    };
    $("#tsbSmaller")?.addEventListener("click", () => adjustScale(-0.15));
    $("#tsbLarger")?.addEventListener("click", () => adjustScale(0.15));
    $("#tsbRemove")?.addEventListener("click", () => {
      treeItems = treeItems.filter((i) => i.id !== selectedItemId);
      selectedItemId = null;
      save(KEYS.tree, treeItems);
      renderTree();
      toast("Removed from tree");
    });

    // Hang Photo Locket
    $("#hangLocketBtn")?.addEventListener("click", async () => {
      const pick = await openPhotoPicker("Choose a Photo for Your Gilded Locket");
      if (!pick) return;
      if (treeItems.length >= 32) { toast("Your tree is full (32 ornaments)"); return; }
      const it = {
        id: "l" + Date.now().toString(36),
        x: Math.round(240 + (Math.random() - 0.5) * 110),
        y: Math.round(190 + Math.random() * 190),
        orn: "gold-filigree",
        kind: "photo",
        src: pick.src,
        scale: 1.05
      };
      treeItems.push(it);
      selectedItemId = it.id;
      save(KEYS.tree, treeItems);
      renderTree();
      toast("Photo locket hung — drag it anywhere ✦", "ok");
    });

    // Auto-Style Glam Tree preset
    $("#autoStyleTreeBtn")?.addEventListener("click", () => {
      const { us } = getGalleryPools();
      const layout = [
        [240, 118, "crystal-flake", 0.9],
        [214, 162, "rose-orb", 0.95], [268, 166, "gold-filigree", 0.95],
        [188, 214, "velvet-bow", 1.0], [294, 218, "pearl-drop", 1.0],
        [162, 272, "gold-filigree", 1.0], [240, 256, "gold-heart", 1.05], [318, 274, "rose-orb", 1.0],
        [136, 336, "emerald-orb", 1.05], [202, 332, "candy-cane", 1.0], [282, 334, "crystal-flake", 1.05], [344, 338, "velvet-bow", 1.05],
        [114, 404, "rose-orb", 1.05], [176, 412, "pearl-drop", 1.05], [240, 400, "gold-filigree", 1.1], [306, 410, "gold-heart", 1.05], [364, 404, "emerald-orb", 1.05]
      ];
      const next = layout.map(([x, y, orn, scale], i) => ({ id: "auto" + i, x, y, orn, kind: "orn", scale }));
      const locketSpots = [[240, 198], [190, 358], [292, 358]];
      locketSpots.forEach(([x, y], i) => {
        if (us[i]) next.push({ id: "autol" + i, x, y, orn: "gold-filigree", kind: "photo", src: us[i].src, scale: 1.05 });
      });
      treeItems = next;
      selectedItemId = null;
      save(KEYS.tree, treeItems);
      renderTree();
      if (window.DiaryMagic && window.DiaryMagic.burstConfetti) {
        try { window.DiaryMagic.burstConfetti(2200); } catch (err) {}
      }
      toast("Dressed in our signature Noël glam ✦", "ok");
    });

    $("#saveTreePostcardBtn")?.addEventListener("click", exportTreePostcard);

    // Inline clear confirmation (no window.confirm)
    const confirmBar = $("#treeConfirmBar");
    $("#clearTreeBtn")?.addEventListener("click", () => {
      if (confirmBar) confirmBar.hidden = false;
    });
    $("#treeConfirmNo")?.addEventListener("click", () => {
      if (confirmBar) confirmBar.hidden = true;
    });
    $("#treeConfirmYes")?.addEventListener("click", () => {
      treeItems = [];
      selectedItemId = null;
      save(KEYS.tree, treeItems);
      if (confirmBar) confirmBar.hidden = true;
      renderTree();
      toast("Tree cleared — ready for your new design");
    });
  }

  /* =====================================================================
     5) ACT II — INTERACTIVE CRYSTAL SNOWGLOBE KEEPSAKE
     ===================================================================== */
  function initSnowglobe() {
    const canvas = $("#snowglobeCanvas");
    const dome = $("#snowglobeDome");
    const rig = $("#snowglobeRig");
    const img = $("#snowglobePhoto");
    if (!canvas || !dome || !img) return;

    const { us, all } = getGalleryPools();
    const savedSrc = load(KEYS.globe, "");
    const initial = savedSrc || (us[1] && us[1].src) || (us[0] && us[0].src) || (all[0] && all[0].src) || "";
    if (initial) img.src = initial;

    const ctx = canvas.getContext("2d");
    const S = 360, R = 176;
    const particles = Array.from({ length: 150 }, () => {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * (R - 10);
      return {
        x: S / 2 + Math.cos(a) * d,
        y: S / 2 + Math.sin(a) * d,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.25 + Math.random() * 0.65,
        r: 1.2 + Math.random() * 2.8,
        gold: Math.random() < 0.34,
        ph: Math.random() * Math.PI * 2
      };
    });

    let swirlEnergy = 0.6;
    function energize(power = 4.2) {
      swirlEnergy = Math.min(7, swirlEnergy + power);
      particles.forEach((p) => {
        const dx = p.x - S / 2;
        const dy = p.y - S / 2;
        p.vx += (-dy / R) * power * (0.6 + Math.random() * 0.8) + (Math.random() - 0.5) * power * 0.7;
        p.vy += (dx / R) * power * 0.4 - Math.random() * power * 0.9;
      });
      if (rig) {
        rig.classList.remove("is-shaking");
        void rig.offsetWidth;
        rig.classList.add("is-shaking");
      }
    }

    let dragging = false, lastX = 0, lastY = 0;
    dome.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      energize(2.2);
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      particles.forEach((p) => {
        p.vx += dx * 0.035 + (Math.random() - 0.5) * 0.3;
        p.vy += dy * 0.035 - 0.15;
      });
    }, { passive: true });
    window.addEventListener("pointerup", () => { dragging = false; });

    $("#shakeGlobeBtn")?.addEventListener("click", () => energize(5.2));
    $("#swapGlobePhotoBtn")?.addEventListener("click", async () => {
      const pick = await openPhotoPicker("Choose a Snowglobe Memory");
      if (!pick) return;
      img.src = pick.src;
      save(KEYS.globe, pick.src);
      energize(4.0);
    });

    function frame() {
      ctx.clearRect(0, 0, S, S);
      swirlEnergy *= 0.985;
      // Soft snow mound at bottom of globe
      const mound = ctx.createLinearGradient(0, S - 64, 0, S);
      mound.addColorStop(0, "rgba(255,252,248,0.88)");
      mound.addColorStop(1, "rgba(224,232,240,0.95)");
      ctx.fillStyle = mound;
      ctx.beginPath();
      ctx.ellipse(S / 2, S - 10, 140, 44, 0, Math.PI, 0);
      ctx.fill();

      for (const p of particles) {
        p.ph += 0.04;
        p.vy += 0.025; // gentle gravity
        p.vx *= 0.985;
        p.vy = Math.min(2.6, p.vy * 0.99);
        p.x += p.vx + Math.sin(p.ph) * 0.28;
        p.y += p.vy;

        // Soft circular dome bounce/wrap
        const dx = p.x - S / 2;
        const dy = p.y - S / 2;
        const dist = Math.hypot(dx, dy);
        if (dist > R - 6) {
          const ang = Math.atan2(dy, dx);
          p.x = S / 2 + Math.cos(ang) * (R - 7);
          p.y = S / 2 + Math.sin(ang) * (R - 7);
          p.vx *= -0.5;
          p.vy *= -0.35;
        }
        if (p.y > S - 36 && Math.abs(p.vy) < 0.35 && swirlEnergy < 0.35) {
          // Recycle gently from top so globe always stays magical
          p.y = 26 + Math.random() * 24;
          p.x = S / 2 + (Math.random() - 0.5) * 200;
          p.vy = 0.3 + Math.random() * 0.4;
        }

        const tw = 0.65 + 0.35 * Math.sin(p.ph * 1.8);
        ctx.globalAlpha = tw * (p.gold ? 0.95 : 0.85);
        ctx.fillStyle = p.gold ? "#f6d78e" : "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    if (!reducedMotion) requestAnimationFrame(frame);
  }

  /* =====================================================================
     6) ACT III — 24-DOOR GILDED ADVENT COFFRET
     ===================================================================== */
  const ADVENT_LINES = [
    "Day 1 — the couture spruce is up. Hang your favourite glass bauble ✦",
    "Make extra-foamy hot chocolate and sip it slow.",
    "Slip into the coziest socks you own tonight.",
    "Queue a holiday movie under a warm blanket.",
    "Send a tiny snowflake message to someone you love.",
    "Light a scented candle and let the evening glow.",
    "Replay your favourite song twice from start to finish.",
    "Wear something shimmering or rose-gold today.",
    "Spot something crimson or velvet and admire it.",
    "Wrap yourself in the softest throw like a winter cocoon.",
    "Indulge in your favourite sweet treat, zero guilt.",
    "Jot down one small moment that made you smile today.",
    "Look up and find the prettiest warm light in the room.",
    "Call someone dear just to hear their laugh.",
    "Dance through one full song in the living room.",
    "Make a tiny winter wish before stepping outside.",
    "Have a cozy indoor picnic with warm snacks.",
    "Dress in a hint of emerald, burgundy, or gold.",
    "Hold a warm mug with both hands and breathe in.",
    "Give yourself a genuine compliment out loud.",
    "Pause for two golden minutes to watch the evening sky.",
    "Sing along to a classic Christmas song, unabashedly.",
    "Wrap a thoughtful little surprise for someone special.",
    "It's Christmas Eve — hang one final ornament on our tree ✦"
  ];

  const DOOR_MOTIFS = [
    '<svg class="nd-motif" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z"/></svg>',
    '<svg class="nd-motif" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3v18M5.5 7.5l13 9M18.5 7.5l-13 9"/></svg>',
    '<svg class="nd-motif" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-8.5-8.5C2.3 8.2 4.6 5 7.7 5c1.8 0 3.3 1 4.3 2.5C13 6 14.5 5 16.3 5c3.1 0 5.4 3.2 4.2 6.5C19 15.6 12 20 12 20z"/></svg>',
    '<svg class="nd-motif" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="13" r="6"/><path d="M12 7V4M9.5 4h5"/></svg>'
  ];
  const LOCK_SVG = '<svg class="nd-motif" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/></svg>';

  let openedDoors = load(KEYS.opened, []);
  if (!Array.isArray(openedDoors)) openedDoors = [];
  let previewAllDoors = /[?&]xmas=1/.test(location.search);

  function renderAdvent() {
    const grid = $("#noelAdventGrid");
    if (!grid) return;
    const now = new Date();
    const todayDay = now.getMonth() === 11 ? now.getDate() : 25;
    const sub = $("#noelAdventSub");
    if (sub) {
      sub.textContent = previewAllDoors
        ? `All 24 unlocked · ${openedDoors.length} opened`
        : `Dec ${Math.min(todayDay, 25)} · ${openedDoors.length} / 24 opened`;
    }

    grid.innerHTML = "";
    for (let d = 1; d <= 24; d++) {
      const canOpen = previewAllDoors || d <= todayDay;
      const isOpened = openedDoors.includes(d);
      const isToday = now.getMonth() === 11 && d === todayDay;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "noel-door" + (isOpened ? " is-opened" : "") + (!canOpen ? " is-locked" : "") + (isToday ? " is-today" : "");
      cell.dataset.day = d;
      cell.setAttribute("aria-label", `December ${d}${!canOpen ? " (locked)" : ""}`);
      // Always show the embossed gold day numeral!
      cell.innerHTML = `
        <span class="nd-num">${d}</span>
        ${canOpen ? DOOR_MOTIFS[d % DOOR_MOTIFS.length] : LOCK_SVG}`;
      cell.addEventListener("click", () => {
        if (!canOpen) {
          toast(`December ${d} opens soon — or tap "Unlock All Doors (Preview)"`);
          return;
        }
        openAdventDoor(d);
      });
      grid.appendChild(cell);
    }
  }

  function openAdventDoor(d) {
    if (!openedDoors.includes(d)) {
      openedDoors.push(d);
      save(KEYS.opened, openedDoors);
      renderAdvent();
    }
    const { us, all } = getGalleryPools();
    const pool = us.length ? us : all;
    const photo = pool.length ? pool[(d * 5 + 1) % pool.length] : null;
    showKeepsakeModal(`December ${d}`, photo ? photo.src : "", ADVENT_LINES[d - 1] || "");
  }

  function showKeepsakeModal(title, photoSrc, line) {
    const ov = document.createElement("div");
    ov.className = "noel-modal";
    ov.innerHTML = `
      <div class="noel-modal-card">
        <button type="button" class="noel-modal-close" aria-label="Close">✕</button>
        <p class="noel-eyebrow">NOËL KEEPSAKE ✦</p>
        <p class="nm-date">${escapeHtml(title)}</p>
        ${photoSrc ? `<figure class="nm-photo"><img src="${escapeHtml(photoSrc)}" alt=""/></figure>` : ""}
        <p class="nm-line">${escapeHtml(line)}</p>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add("show"));
    const close = () => { ov.classList.remove("show"); setTimeout(() => ov.remove(), 220); };
    $(".noel-modal-close", ov).addEventListener("click", close);
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    if (window.DiaryMagic && window.DiaryMagic.burstConfetti) {
      try { window.DiaryMagic.burstConfetti(2000); } catch (e) {}
    }
  }

  function bindAdventToggle() {
    const btn = $("#adventPreviewToggle");
    const lbl = $("#adventPreviewLabel");
    if (!btn || !lbl) return;
    const sync = () => {
      btn.classList.toggle("is-active", previewAllDoors);
      btn.setAttribute("aria-pressed", previewAllDoors ? "true" : "false");
      lbl.textContent = previewAllDoors ? "All 24 Open ✦" : "Preview All";
    };
    sync();
    btn.addEventListener("click", () => {
      previewAllDoors = !previewAllDoors;
      sync();
      renderAdvent();
    });
  }

  /* =====================================================================
     7) ACT IV — SATIN COUTURE GIFT BOX + GILDED SANTA STATIONERY
     ===================================================================== */
  let giftState = load(KEYS.gift, { opened: false });

  function renderGift() {
    const stage = $("#noelGiftStage");
    if (!stage) return;
    const now = new Date();
    const isDec25 = (now.getMonth() === 11 && now.getDate() >= 25) || /[?&]xmas=1/.test(location.search);

    stage.innerHTML = `
      <button type="button" class="noel-gift-btn ${giftState.opened ? "is-open" : ""}" id="noelGiftBtn" aria-label="Christmas present">
        <svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="ngBox" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#c94b6d"/>
              <stop offset="55%" stop-color="#8b2342"/>
              <stop offset="100%" stop-color="#531125"/>
            </linearGradient>
            <linearGradient id="ngLid" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#df6283"/>
              <stop offset="100%" stop-color="#7c1d39"/>
            </linearGradient>
            <linearGradient id="ngSilk" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff2cf"/>
              <stop offset="48%" stop-color="#e3b462"/>
              <stop offset="100%" stop-color="#a8752c"/>
            </linearGradient>
          </defs>
          <ellipse cx="110" cy="184" rx="80" ry="11" fill="rgba(0,0,0,0.42)"/>
          <rect x="40" y="84" width="140" height="96" rx="10" fill="url(#ngBox)" stroke="rgba(250,227,178,0.35)" stroke-width="1.2"/>
          <rect x="100" y="84" width="20" height="96" fill="url(#ngSilk)"/>
          <g class="ng-lid">
            <rect x="30" y="62" width="160" height="28" rx="8" fill="url(#ngLid)" stroke="rgba(250,227,178,0.45)" stroke-width="1.2"/>
            <rect x="100" y="62" width="20" height="28" fill="url(#ngSilk)"/>
            <path d="M110 62 C94 32 58 38 68 56 C76 68 96 65 110 62 Z" fill="url(#ngSilk)"/>
            <path d="M110 62 C126 32 162 38 152 56 C144 68 124 65 110 62 Z" fill="url(#ngSilk)"/>
            <circle cx="110" cy="60" r="8" fill="#fae3b2" stroke="#a8752c" stroke-width="1.5"/>
          </g>
          <g fill="#fae3b2" opacity="0.9">
            <path d="M46 38 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/>
            <path d="M172 44 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5z"/>
            <circle cx="136" cy="24" r="2.2"/>
          </g>
        </svg>
        <span class="ng-pill">${giftState.opened ? "Opened ✦ Tap to view again" : isDec25 ? "Tap to unwrap ✦" : "Opens December 25 ✦"}</span>
      </button>`;

    const unwrap = () => {
      giftState.opened = true;
      save(KEYS.gift, giftState);
      renderGift();
      const { us, all } = getGalleryPools();
      const pool = us.length ? us : all;
      const photo = pool.length ? pool[0] : null;
      showKeepsakeModal(
        "Merry Christmas, Nadia",
        photo ? photo.src : "",
        "This whole website is your keepsake present — and it keeps growing with every memory we make. ♡"
      );
    };

    const btn = $("#noelGiftBtn");
    btn.addEventListener("click", () => {
      if (!isDec25 && !giftState.opened) {
        btn.classList.remove("is-shaking");
        void btn.offsetWidth;
        btn.classList.add("is-shaking");
        toast("Almost Christmas — tap Sneak Peek ✦ below if you can't wait ♡");
        return;
      }
      unwrap();
    });

    const peekBtn = $("#giftSneakPeekBtn");
    if (peekBtn && !peekBtn.dataset.bound) {
      peekBtn.dataset.bound = "1";
      peekBtn.addEventListener("click", unwrap);
    }
  }

  let wishes = load(KEYS.wish, []);
  if (!Array.isArray(wishes)) wishes = [];
  const TELEGRAM = (window.NADIA_DATA && window.NADIA_DATA.xmas && window.NADIA_DATA.xmas.telegram) || null;

  function renderWishes() {
    const ul = $("#noelWishList");
    if (!ul) return;
    ul.innerHTML = wishes.length
      ? wishes
          .map(
            (w, i) =>
              `<li><span>${escapeHtml(w.text)}</span><button type="button" data-del="${i}" aria-label="Remove wish">✕</button></li>`
          )
          .join("")
      : `<li class="nwl-empty">Add your first wish ✨</li>`;
    $$("[data-del]", ul).forEach((b) =>
      b.addEventListener("click", () => {
        wishes.splice(Number(b.dataset.del), 1);
        save(KEYS.wish, wishes);
        renderWishes();
      })
    );
  }

  async function dispatchWish(text) {
    if (!TELEGRAM || !TELEGRAM.botToken || !TELEGRAM.chatId) return { sent: false };
    try {
      const msg = `🎄 *Nadia's Christmas wishlist*\n${text}`;
      const r = await fetch(
        `https://api.telegram.org/bot${TELEGRAM.botToken}/sendMessage?chat_id=${TELEGRAM.chatId}&parse_mode=Markdown&text=${encodeURIComponent(msg)}`
      );
      return { sent: r.ok };
    } catch (e) {
      return { sent: false };
    }
  }

  function bindWishlist() {
    const form = $("#noelWishForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const inp = $("#noelWishInput");
      const text = (inp.value || "").trim();
      if (!text) return;
      wishes.push({ text, ts: Date.now() });
      save(KEYS.wish, wishes);
      inp.value = "";
      renderWishes();
      const status = $("#noelWishStatus");
      const res = await dispatchWish(text);
      if (status) {
        status.hidden = false;
        status.textContent = res.sent ? "Sealed & delivered to Santa's helper ✦" : "Sealed onto your Christmas list ✦";
        setTimeout(() => { status.hidden = true; }, 3200);
      }
      if (window.DiaryMagic && window.DiaryMagic.burstConfetti) {
        try { window.DiaryMagic.burstConfetti(1800); } catch (err) {}
      }
    });
  }

  /* =====================================================================
     INIT
     ===================================================================== */
  function init() {
    if (window.NADIA_DATA && window.NADIA_DATA.site) {
      const f = $("#siteFooter");
      if (f) f.textContent = window.NADIA_DATA.site.footerLine || "";
    }
    initSkyCanvas();
    initMusicBox();
    initCountdown();
    renderTree();
    renderOrnTray();
    bindTreeControls();
    initSnowglobe();
    bindAdventToggle();
    renderAdvent();
    renderGift();
    renderWishes();
    bindWishlist();
    if (window.DiaryMagic && window.DiaryMagic.initReveals) {
      try { window.DiaryMagic.initReveals(); } catch (e) {}
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
