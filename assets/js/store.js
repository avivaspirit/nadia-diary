/* ==========================================================================
   NADIA'S DIARY — shared storage layer
   --------------------------------------------------------------------------
   DiaryStore  : safe localStorage (never throws, returns true/false)
   DiaryMedia  : IndexedDB for photos — holds gigabytes instead of ~5MB
   DiaryBackup : "Keep everything safe" button — backup file / restore / meter
   Load AFTER magic.js on every page.
   ========================================================================== */
(() => {
  "use strict";

  /* ------------------------------------------------------------ helpers */
  const $ = (sel, root = document) => (root || document).querySelector(sel);
  const $$ = (sel, root = document) => Array.from((root || document).querySelectorAll(sel));

  /* Every localStorage key the site owns. Backup / restore / meter all
     read from this single list so a new page only has to add one entry. */
  const DATA_KEYS = [
    "nadiaJournal",                       // Journal pages
    "nadia-gallery-photos",               // Gallery: her uploads
    "nadia-gallery-hidden",
    "nadia-gallery-overrides",
    "nadiaGardenFlowers",                 // Garden: Memory Vine
    "nadiaPlantGarden",                   // Garden: Plant Garden
    "nadiaGardenScene",                   // Garden scene
    "nadia-dolls-user",                   // Doll cabinet
    "nadia-dolls-hidden",
    "nadia-dolls-overrides",
    "nadia-dolls-deleted",
    "nadiaWriteBackNotes",                // Birthday notes
    "nadia_wishes",                       // Wish wall
    "nadia_visited", "nadia_pinned",      // Travel
    "nadia_fav_foods",                    // Happy Meal
    "nadia_photo_overrides",              // Photo edit mode
    "nadiaGameBest",                      // Play & Movies
    "nadiaMovieHistory",
    "nadiaXmasTreeV2", "nadiaXmasPrefs", "nadiaXmasGlobePhoto",
    "nadiaXmasAdvent", "nadiaXmasGift", "nadiaXmasWishlist"
  ];

  function safeParse(raw, fallback) {
    if (raw == null) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }

  function isDataUrl(s) {
    return typeof s === "string" && s.startsWith("data:");
  }

  /* ====================================================== DiaryStore ==== */
  const DiaryStore = {
    keys: DATA_KEYS,

    /** Read + parse. Never throws. */
    load(key, fallback) {
      try { return safeParse(localStorage.getItem(key), fallback); }
      catch (e) { return fallback; }
    },

    /**
     * Write JSON. Returns { ok, quota } — quota=true means the browser
     * refused because storage is full. NEVER throws.
     */
    save(key, value) {
      const raw = JSON.stringify(value);
      try {
        localStorage.setItem(key, raw);
        return { ok: true, quota: false, bytes: raw.length };
      } catch (e) {
        const quota = e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
        if (window.console) console.warn("DiaryStore save failed:", key, quota ? "quota" : e);
        return { ok: false, quota: !!quota, bytes: raw.length };
      }
    },

    /** Remove one key. */
    remove(key) {
      try { localStorage.removeItem(key); } catch (e) {}
    },

    /** Rough bytes used by our keys (UTF-16 ≈ 2 bytes/char). */
    usage() {
      let chars = 0;
      const perKey = {};
      DATA_KEYS.forEach((k) => {
        try {
          const v = localStorage.getItem(k);
          const n = v ? v.length : 0;
          perKey[k] = n;
          chars += n;
        } catch (e) {}
      });
      return { chars, bytes: chars * 2, perKey };
    },

    /** Human friendly bytes. */
    fmt(bytes) {
      if (bytes < 1024) return bytes + " B";
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
      return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    },

    /** Global toast for pages without their own notice element (garden, dolls…). */
    notify(msg, kind) {
      if (!msg) return;
      let t = document.querySelector(".diary-toast");
      if (!t) {
        t = document.createElement("div");
        t.className = "diary-toast";
        t.setAttribute("role", "status");
        t.setAttribute("aria-live", "polite");
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.className = "diary-toast show" + (kind ? " " + kind : "");
      clearTimeout(DiaryStore._notifyTimer);
      DiaryStore._notifyTimer = setTimeout(() => { t.className = "diary-toast"; }, kind === "err" ? 9000 : 3500);
    }
  };

  /* ====================================================== DiaryMedia ====
     IndexedDB: one object store "media", key = id, value = Blob.
     Handles:  journal  → { src:"idb:<id>" }
               gallery  → { src:"idb:<id>" }
               garden   → { photos:[{src:"idb:<id>"}] }
     A src starting with "idb:" is resolved to an object URL on demand.
  ======================================================================== */
  const DB_NAME = "nadia-diary-media";
  const DB_VERSION = 1;
  const STORE = "media";
  const IDB_PREFIX = "idb:";
  let dbPromise = null;
  const urlCache = new Map();   // id → objectURL
  const pendingCache = new Map(); // id → Promise<objectURL>

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) { reject(new Error("no indexeddb")); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("indexeddb open failed"));
      req.onblocked = () => reject(new Error("indexeddb blocked"));
    });
    return dbPromise;
  }

  function tx(mode, fn) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const s = t.objectStore(STORE);
      let result;
      try { result = fn(s); } catch (e) { reject(e); return; }
      t.oncomplete = () => resolve(result && result.result !== undefined ? result.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error("tx aborted"));
    }));
  }

  function dataUrlToBlob(dataUrl) {
    const [head, body] = dataUrl.split(",");
    const mime = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
    const bin = atob(body);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }

  const DiaryMedia = {
    PREFIX: IDB_PREFIX,
    isIdb: (src) => typeof src === "string" && src.startsWith(IDB_PREFIX),
    idOf: (src) => (DiaryMedia.isIdb(src) ? src.slice(IDB_PREFIX.length) : null),

    /** Store a data URL / Blob. Returns the "idb:<id>" src to persist. */
    async put(data, ext) {
      const blob = data instanceof Blob ? data : dataUrlToBlob(data);
      const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + (ext ? "." + ext : "");
      await tx("readwrite", (s) => s.put(blob, id));
      return IDB_PREFIX + id;
    },

    /** Resolve an "idb:" src to a displayable object URL (cached). */
    async url(src) {
      const id = DiaryMedia.idOf(src);
      if (!id) return src;
      if (urlCache.has(id)) return urlCache.get(id);
      if (pendingCache.has(id)) return pendingCache.get(id);
      const p = tx("readonly", (s) => s.get(id)).then((blob) => {
        if (!blob) return "";
        const u = URL.createObjectURL(blob);
        urlCache.set(id, u);
        return u;
      }).catch(() => "");
      pendingCache.set(id, p);
      return p;
    },

    /** Sync version: returns the cached object URL for an "idb:" src, or "" if not warm yet. */
    cachedUrl(src) {
      const id = DiaryMedia.idOf(src);
      return id && urlCache.has(id) ? urlCache.get(id) : "";
    },

    /** Inverse: blob url (that we handed out) → "idb:<id>" ref. Unknown strings pass through. */
    refFor(src) {
      if (typeof src !== "string") return src;
      if (DiaryMedia.isIdb(src)) return src;
      for (const [id, u] of urlCache.entries()) if (u === src) return IDB_PREFIX + id;
      return src;
    },

    async get(id) {
      return tx("readonly", (s) => s.get(id));
    },

    async remove(srcOrId) {
      const id = DiaryMedia.isIdb(srcOrId) ? DiaryMedia.idOf(srcOrId) : srcOrId;
      const u = urlCache.get(id);
      if (u) { try { URL.revokeObjectURL(u); } catch (e) {} urlCache.delete(id); }
      await tx("readwrite", (s) => s.delete(id));
    },

    /** Replace every "idb:" src inside any JSON structure with object URLs. */
    async hydrate(obj, seen = new Set()) {
      if (!obj || typeof obj !== "object" || seen.has(obj)) return obj;
      seen.add(obj);
      if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
          const v = obj[i];
          if (typeof v === "string" && DiaryMedia.isIdb(v)) obj[i] = await DiaryMedia.url(v);
          else if (v && typeof v === "object") await DiaryMedia.hydrate(v, seen);
        }
        return obj;
      }
      for (const k of Object.keys(obj)) {
        const v = obj[k];
        if (typeof v === "string" && DiaryMedia.isIdb(v)) obj[k] = await DiaryMedia.url(v);
        else if (v && typeof v === "object") await DiaryMedia.hydrate(v, seen);
      }
      return obj;
    },

    /**
     * Inverse of hydrate, for pages that save synchronously: returns a deep
     * copy where every blob: url we handed out is swapped back for its
     * "idb:<id>" ref. Plain strings in arrays are supported (garden pages
     * store photos as string arrays).
     */
    strip(obj) {
      const blobToId = {};
      urlCache.forEach((u, id) => { blobToId[u] = id; });
      const walk = (v) => {
        if (typeof v === "string") {
          if (DiaryMedia.isIdb(v)) return v;
          if (v.startsWith("blob:") && blobToId[v]) return IDB_PREFIX + blobToId[v];
          return v;
        }
        if (Array.isArray(v)) return v.map(walk);
        if (v && typeof v === "object") {
          const o = {};
          for (const k of Object.keys(v)) o[k] = walk(v[k]);
          return o;
        }
        return v;
      };
      return walk(obj);
    },

    /** data URL → "idb:<id>" ref (fallback: returns the data URL unchanged). */
    async putDataUrl(dataUrl) {
      try { return await DiaryMedia.put(dataUrl); }
      catch (e) { return dataUrl; }
    },

    /**
     * Walk saved data for data: URLs, move each into IndexedDB and rewrite
     * the record to "idb:<id>". Frees the ~5MB localStorage budget.
     */
    async migrateObject(obj, seen = new Set()) {
      if (!obj || typeof obj !== "object" || seen.has(obj)) return { changed: false, moved: 0 };
      seen.add(obj);
      let changed = false, moved = 0;
      const keys = Array.isArray(obj) ? obj.map((_, i) => i) : Object.keys(obj);
      for (const k of keys) {
        const v = obj[k];
        if (typeof v === "string" && isDataUrl(v) && v.length > 200) {
          try { obj[k] = await DiaryMedia.put(v); changed = true; moved++; }
          catch (e) { if (window.console) console.warn("migrate skip:", e); }
        } else if (v && typeof v === "object") {
          const r = await DiaryMedia.migrateObject(v, seen);
          if (r.changed) { changed = true; moved += r.moved; }
        }
      }
      return { changed, moved };
    },

    /** One-time migration of all known keys. Idempotent. */
    async migrateAll() {
      if (!("indexedDB" in window)) return 0;
      let total = 0;
      for (const key of DATA_KEYS) {
        let raw;
        try { raw = localStorage.getItem(key); } catch (e) { continue; }
        if (!raw || raw.indexOf("data:image") === -1) continue;
        const parsed = safeParse(raw, null);
        if (!parsed) continue;
        const r = await DiaryMedia.migrateObject(parsed);
        if (r.changed) {
          const res = DiaryStore.save(key, parsed);
          if (res.ok) total += r.moved;
        }
      }
      return total;
    },

    /** Every idb id referenced by a structure (for cleanup / backup). */
    collectIds(obj, out = new Set(), seen = new Set()) {
      if (!obj || typeof obj !== "object" || seen.has(obj)) return out;
      seen.add(obj);
      for (const k of (Array.isArray(obj) ? obj.map((_, i) => i) : Object.keys(obj))) {
        const v = obj[k];
        if (typeof v === "string" && DiaryMedia.isIdb(v)) out.add(DiaryMedia.idOf(v));
        else if (v && typeof v === "object") DiaryMedia.collectIds(v, out, seen);
      }
      return out;
    },

    /** All blobs as {id: dataUrl} for backup. */
    async exportAll() {
      const out = {};
      try {
        const keys = await tx("readonly", (s) => s.getAllKeys());
        for (const id of keys || []) {
          const blob = await DiaryMedia.get(id);
          if (blob) out[id] = await blobToDataUrl(blob);
        }
      } catch (e) {}
      return out;
    },

    async importAll(map) {
      let n = 0;
      for (const id of Object.keys(map || {})) {
        try { await tx("readwrite", (s) => s.put(dataUrlToBlob(map[id]), id)); n++; }
        catch (e) {}
      }
      return n;
    },

    async count() {
      try { return (await tx("readonly", (s) => s.count())) || 0; } catch (e) { return 0; }
    },

    async bytes() {
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const e = await navigator.storage.estimate();
          return e.usage || 0;
        }
      } catch (err) {}
      return 0;
    }
  };

  /* ==================================================== DiaryBackup ====== */
  const BACKUP_VERSION = 1;

  function buildBackup() {
    const data = {};
    DATA_KEYS.forEach((k) => {
      try {
        const v = localStorage.getItem(k);
        if (v != null) data[k] = v;
      } catch (e) {}
    });
    return {
      app: "nadia-diary",
      version: BACKUP_VERSION,
      savedAt: new Date().toISOString(),
      data,
      media: null
    };
  }

  async function createBackupFile() {
    const pkg = buildBackup();
    pkg.media = await DiaryMedia.exportAll();
    return pkg;
  }

  function download(pkg) {
    const text = JSON.stringify(pkg);
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    a.href = url;
    a.download = "nadias-diary-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
  }

  function isValidBackup(pkg) {
    return !!(pkg && typeof pkg === "object" && pkg.app === "nadia-diary" && pkg.data && typeof pkg.data === "object");
  }

  async function restoreBackup(pkg) {
    if (!isValidBackup(pkg)) throw new Error("Not a diary backup file");
    let keys = 0;
    for (const k of Object.keys(pkg.data)) {
      try { localStorage.setItem(k, pkg.data[k]); keys++; }
      catch (e) { if (window.console) console.warn("restore skip", k); }
    }
    let media = 0;
    if (pkg.media) media = await DiaryMedia.importAll(pkg.media);
    return { keys, media };
  }

  function initBackupButton() {
    if ($(".diary-backup-toggle")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "diary-backup-toggle";
    btn.setAttribute("aria-label", "Keep everything safe");
    btn.title = "Keep everything safe";
    btn.textContent = "🛟";
    document.body.appendChild(btn);

    const panel = document.createElement("div");
    panel.className = "diary-backup-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Keep everything safe");
    panel.innerHTML = `
      <div class="dbp-head">
        <div>
          <p class="dbp-eyebrow">Keep everything safe ♡</p>
          <h2>Your diary, backed up</h2>
        </div>
        <button class="dbp-close" type="button" aria-label="Close">✕</button>
      </div>
      <p class="dbp-lede">Your journal pages, plants, wishes and photos live inside this phone's browser — not on the internet. Save a little backup file now and then, and nothing can ever get lost.</p>
      <div class="dbp-meter"><div class="dbp-meter-bar"><span></span></div><div class="dbp-meter-text"></div></div>
      <div class="dbp-actions">
        <button class="dbp-btn dbp-primary" type="button" data-act="save">💾 Save backup file</button>
        <button class="dbp-btn" type="button" data-act="restore">📥 Restore from file</button>
      </div>
      <p class="dbp-hint">Put the backup file somewhere safe — Google Drive, your photos, or email it to yourself. To move to a new phone: open this site, tap Restore, pick the file.</p>
      <input type="file" class="dbp-file" accept="application/json,.json" />
      <p class="dbp-status" aria-live="polite"></p>`;
    document.body.appendChild(panel);

    const fileInput = $(".dbp-file", panel);
    const status = $(".dbp-status", panel);
    const bar = $(".dbp-meter-bar span", panel);
    const meterText = $(".dbp-meter-text", panel);
    let lastBackupLabel = "";

    function say(msg, kind) {
      status.textContent = msg;
      status.className = "dbp-status" + (kind ? " " + kind : "");
    }

    async function refreshMeter() {
      const u = DiaryStore.usage();
      const limit = 5 * 1024 * 1024;
      const pct = Math.max(2, Math.min(100, (u.bytes / limit) * 100));
      bar.style.width = pct.toFixed(1) + "%";
      const mediaCount = await DiaryMedia.count();
      const last = localStorage.getItem("nadia_last_backup");
      let extra = "";
      if (mediaCount) extra += " · " + mediaCount + " photo" + (mediaCount === 1 ? "" : "s") + " safe in big storage";
      if (last) {
        const d = new Date(last);
        extra += " · last backup " + d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      }
      meterText.textContent = "Notes & settings: " + DiaryStore.fmt(u.bytes) + " of ~5 MB" + extra;
    }

    function open() { panel.classList.add("show"); refreshMeter(); }
    function close() { panel.classList.remove("show"); }

    btn.addEventListener("click", open);
    $(".dbp-close", panel).addEventListener("click", close);
    panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

    panel.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.dataset.act;
      if (act === "save") {
        b.disabled = true;
        say("Gathering everything… ♡");
        try {
          const pkg = await createBackupFile();
          download(pkg);
          localStorage.setItem("nadia_last_backup", new Date().toISOString());
          const photos = pkg.media ? Object.keys(pkg.media).length : 0;
          say("Backup saved ♡ " + photos + " photo" + (photos === 1 ? "" : "s") + " included. Keep the file somewhere safe.", "ok");
        } catch (err) {
          say("Something went wrong — please try again.", "err");
        }
        b.disabled = false;
        refreshMeter();
      } else if (act === "restore") {
        fileInput.value = "";
        fileInput.click();
      }
    });

    fileInput.addEventListener("change", () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      say("Reading backup…");
      const r = new FileReader();
      r.onload = async () => {
        let pkg;
        try { pkg = JSON.parse(r.result); } catch (e) { say("That file doesn't look like a diary backup.", "err"); return; }
        if (!isValidBackup(pkg)) { say("That file doesn't look like a diary backup.", "err"); return; }
        if (!window.confirm("Restore this backup? It will replace the journal, plants, wishes and photos currently on this phone.")) { say(""); return; }
        say("Putting everything back… ♡");
        try {
          const res = await restoreBackup(pkg);
          say("Restored ♡ " + res.keys + " little things" + (res.media ? " + " + res.media + " photos" : "") + ". Reloading…", "ok");
          setTimeout(() => location.reload(), 1400);
        } catch (err) {
          say("Restore failed — please try again.", "err");
        }
      };
      r.onerror = () => say("Couldn't read that file.", "err");
      r.readAsText(f);
    });
  }

  /* -------------------------------------------------------------- init */
  function init() {
    try { initBackupButton(); } catch (e) { if (window.console) console.warn("backup:", e.message); }
    try {
      DiaryMedia.migrateAll().then((n) => {
        if (n > 0 && window.console) console.info("DiaryMedia: moved " + n + " photos into big storage");
      }).catch(() => {});
    } catch (e) {}
  }

  window.DiaryStore = DiaryStore;
  window.DiaryMedia = DiaryMedia;
  window.DiaryBackup = { create: createBackupFile, restore: restoreBackup, isValid: isValidBackup };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
