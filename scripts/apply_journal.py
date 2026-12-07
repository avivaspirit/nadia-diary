"""Apply storage/UX upgrades to journal.js — every anchor must match exactly once."""
import pathlib, sys
p = pathlib.Path(__file__).resolve().parents[1] / "assets/js/journal.js"
s = p.read_bytes().decode("utf-8")
nl = "\r\n" if "\r\n" in s else "\n"
s = s.replace("\r\n", "\n")

def rep(old, new, label):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f"ANCHOR FAIL [{label}]: found {n} matches")
    s = s.replace(old, new)
    print("ok:", label)

# ---- 1. constants: limit, draft key -------------------------------------
rep('  const STORAGE_KEY = "nadiaJournal";\n  const MAX_PHOTOS = 4;',
    '  const STORAGE_KEY = "nadiaJournal";\n  const DRAFT_KEY = "nadiaJournalDraft";\n  const MAX_PHOTOS = 4;',
    "keys")

# ---- 2. load/save via DiaryStore (never throws) + hydrate idb photos ----
rep('''  function load() {
    try { entries = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch (e) { entries = []; }
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }''',
'''  const Store = window.DiaryStore;
  const Media = window.DiaryMedia;

  async function load() {
    entries = Store ? Store.load(STORAGE_KEY, []) : (() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch (e) { return []; } })();
    if (!Array.isArray(entries)) entries = [];
    /* photos saved as "idb:<id>" → resolve to displayable blob urls */
    if (Media) await Media.hydrate(entries);
  }

  /** Returns true on success. Shows an inline notice instead of throwing. */
  function save() {
    let res;
    if (Store) {
      res = Store.save(STORAGE_KEY, entries);
    } else {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); res = { ok: true }; }
      catch (e) { res = { ok: false, quota: true }; }
    }
    if (!res.ok) {
      notice("Hmm, this phone's little notebook is full 🥺 — try the 🛟 button (bottom-left) to save a backup, then remove an old page or two.", "err");
      return false;
    }
    return true;
  }

  let noticeTimer = 0;
  function notice(msg, kind) {
    const n = document.getElementById("journalNotice");
    if (!n) { if (kind === "err" && msg) alert(msg); return; }
    n.textContent = msg;
    n.className = "journal-notice" + (kind ? " " + kind : "");
    n.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { n.hidden = true; }, kind === "err" ? 9000 : 3500);
  }''', "load/save")

# ---- 3. saveEntry: only clear composer if save actually worked ----------
rep('''    entries.unshift({
      id: "j" + Date.now(),
      date: compose.date,
      placeId: place ? "" : compose.placeId,
      placeCustom: place || "",
      mood: compose.mood,
      weather: compose.weather,
      text: text,
      photos: compose.photos.slice(0, MAX_PHOTOS),
      created: Date.now()
    });
    save();
    resetCompose();
    renderTimeline();''',
'''    /* photos hold "idb:" refs (blob urls are for display only) */
    const photos = compose.photos.slice(0, MAX_PHOTOS).map(p => ({ ...p, src: p.idbSrc || p.src }));
    entries.unshift({
      id: "j" + Date.now(),
      date: compose.date,
      placeId: place ? "" : compose.placeId,
      placeCustom: place || "",
      mood: compose.mood,
      weather: compose.weather,
      text: text,
      photos: photos,
      created: Date.now()
    });
    if (!save()) return;          /* keep the composer exactly as typed */
    clearDraft();
    resetCompose();
    renderTimeline();''', "saveEntry")

# ---- 4. addPhoto: store uploads in IndexedDB (GBs) ----------------------
rep('''  function addPhoto(src, kind) {
    if (compose.photos.length >= MAX_PHOTOS) return false;
    compose.photos.push({ src, kind: kind || "upload" });
    renderPhotoList();
    return true;
  }''',
'''  function addPhoto(src, kind, idbSrc) {
    if (compose.photos.length >= MAX_PHOTOS) return false;
    compose.photos.push({ src, kind: kind || "upload", idbSrc: idbSrc || null });
    renderPhotoList();
    scheduleDraft();
    return true;
  }

  /** Upload path: file → IndexedDB blob → "idb:" ref + blob url for preview. */
  async function addUploadedPhoto(file) {
    if (compose.photos.length >= MAX_PHOTOS) return;
    const btn = document.getElementById("journalUploadBtn");
    const old = btn ? btn.innerHTML : "";
    if (btn) { btn.disabled = true; btn.innerHTML = "<span>⏳</span> Adding…"; }
    try {
      const r = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error);
        fr.readAsDataURL(file);
      });
      let src = r, idbSrc = null;
      if (Media) {
        try { idbSrc = await Media.put(r); src = await Media.url(idbSrc) || r; }
        catch (e) { /* IndexedDB unavailable — fall back to inline */ }
      }
      if (idbSrc && src.startsWith("blob:") && !idbSrc) src = r;
      addPhoto(src, "upload", idbSrc);
    } catch (e) {
      notice("That photo didn't want to load — try another one 💭", "err");
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = old; }
    }
  }''', "addPhoto")

# ---- 5. upload handler uses the async path -----------------------------
rep('''      fileInput.addEventListener("change", () => {
        const files = Array.from(fileInput.files || []);
        const imgs = files.filter(f => f.type && f.type.startsWith("image/"));
        let processed = 0;
        (function next() {
          if (processed >= imgs.length || compose.photos.length >= MAX_PHOTOS) { fileInput.value = ""; return; }
          const f = imgs[processed++];
          const r = new FileReader();
          r.onload = (ev) => { addPhoto(ev.target.result, "upload"); next(); };
          r.readAsDataURL(f);
        })();
      });''',
'''      fileInput.addEventListener("change", async () => {
        const files = Array.from(fileInput.files || []);
        const imgs = files.filter(f => f.type && f.type.startsWith("image/"));
        fileInput.value = "";
        for (const f of imgs) {
          if (compose.photos.length >= MAX_PHOTOS) {
            notice("Up to " + MAX_PHOTOS + " photos per page ♡");
            break;
          }
          await addUploadedPhoto(f);
        }
      });''', "upload handler")

# ---- 6. delete with inline confirmation (no accidental loss) -----------
rep('''      const del = e.target.closest(".journal-entry-del");
      if (del) {
        const id = del.dataset.del;
        const card = del.closest(".journal-entry-card");
        if (card) {
          card.classList.add("deleting");
          setTimeout(() => {
            entries = entries.filter(x => x.id !== id);
            save();
            renderTimeline();
          }, 280);
        }
        return;
      }''',
'''      const cancel = e.target.closest(".journal-del-cancel");
      if (cancel) { closeConfirm(cancel.closest(".journal-entry-card")); return; }
      const yes = e.target.closest(".journal-del-yes");
      if (yes) { confirmDeleteEntry(yes.dataset.del); return; }
      const del = e.target.closest(".journal-entry-del");
      if (del) {
        const card = del.closest(".journal-entry-card");
        if (!card) return;
        /* already asking? ignore */
        if (card.classList.contains("confirm-delete")) return;
        document.querySelectorAll(".journal-entry-card.confirm-delete").forEach(closeConfirm);
        card.classList.add("confirm-delete");
        const bar = card.querySelector(".journal-entry-foot");
        if (bar) {
          const ask = document.createElement("div");
          ask.className = "journal-del-ask";
          ask.innerHTML = '<span class="journal-del-q">Tear out this page? 🥺</span>' +
            '<button class="journal-del-yes" type="button" data-del="' + del.dataset.del + '">Yes, delete</button>' +
            '<button class="journal-del-cancel" type="button">Keep it</button>';
          bar.appendChild(ask);
          ask.querySelector(".journal-del-cancel").focus();
        }
        return;
      }''', "delete confirm")

# ---- 7. helper fns for confirm + real delete ---------------------------
rep('''  /* ------------------------------------------------------ photo picker */''',
'''  function closeConfirm(card) {
    if (!card) return;
    card.classList.remove("confirm-delete");
    const ask = card.querySelector(".journal-del-ask");
    if (ask) ask.remove();
  }

  function confirmDeleteEntry(id) {
    const entry = entries.find(x => x.id === id);
    const card = document.querySelector('.journal-entry[data-id="' + id + '"] .journal-entry-card');
    if (card) card.classList.add("deleting");
    setTimeout(async () => {
      entries = entries.filter(x => x.id !== id);
      save();
      renderTimeline();
      /* free the stored photo blobs (they belong to this entry only) */
      if (entry && Media && Array.isArray(entry.photos)) {
        for (const p of entry.photos) {
          const ref = p.idbSrc || (typeof p.src === "string" && Media.isIdb(p.src) ? p.src : null);
          if (ref) { try { await Media.remove(ref); } catch (e) {} }
        }
      }
    }, 280);
  }

  /* ------------------------------------------------------ photo picker */''', "delete helpers")

# ---- 8. draft autosave -------------------------------------------------
rep('''  /* --------------------------------------------------------------- init */
  function init() {
    load();''',
'''  /* ---------------------------------------------------------- draft autosave
     Keeps what she typed if she leaves, the tab closes, or a save fails. */
  let draftTimer = 0;
  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraft, 600);
  }
  function saveDraft() {
    const text = (compose.text || "").trim();
    const has = text || (compose.photos && compose.photos.length);
    if (!has) { clearDraft(); return; }
    /* store idb refs, not blob urls (blob urls die with the page) */
    const photos = compose.photos.map(p => ({ src: p.idbSrc || null, kind: p.kind, idbSrc: p.idbSrc || null }));
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        date: compose.date, placeId: compose.placeId, placeCustom: compose.placeCustom,
        mood: compose.mood, weather: compose.weather, text: compose.text, photos: photos, savedAt: Date.now()
      }));
    } catch (e) {}
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }
  function readDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      return d && (d.text || (d.photos && d.photos.length)) ? d : null;
    } catch (e) { return null; }
  }
  async function restoreDraft() {
    const d = readDraft();
    if (!d) return;
    compose.date = d.date || todayStr();
    compose.placeId = d.placeId || "home";
    compose.placeCustom = d.placeCustom || "";
    compose.mood = d.mood || "happy";
    compose.weather = d.weather || "";
    compose.text = d.text || "";
    compose.photos = [];
    for (const p of (d.photos || [])) {
      if (!p || !p.idbSrc) continue;
      const u = Media ? await Media.url(p.idbSrc) : "";
      if (u) compose.photos.push({ src: u, kind: p.kind || "upload", idbSrc: p.idbSrc });
    }
    const txt = document.getElementById("journalText");
    if (txt) txt.value = compose.text;
    const cc = document.getElementById("journalCharCount");
    if (cc) cc.textContent = String(compose.text.length);
    const pi = $("#journalPlaceInput");
    if (pi) pi.value = compose.placeCustom;
    renderPlacePicker(); renderMoodRow(); renderWeatherRow(); renderPhotoList();
    updateDateLabel();
    notice("Brought back the page you were writing ♡", "ok");
  }

  /* --------------------------------------------------------------- init */
  async function init() {
    await load();''', "draft + async init")

# ---- 9. text input → schedule draft --------------------------------------
rep('''    if (txt) txt.addEventListener("input", () => {
      compose.text = txt.value;''',
'''    if (txt) txt.addEventListener("input", () => {
      compose.text = txt.value;
      scheduleDraft();''', "text draft")

# ---- 10. mood / weather / place changes → schedule draft -----------------
rep('''      compose.mood = b.dataset.mood;
      renderMoodRow();''',
'''      compose.mood = b.dataset.mood;
      renderMoodRow();
      scheduleDraft();''', "mood draft")
rep('''      compose.weather = compose.weather === b.dataset.weather ? "" : b.dataset.weather;
      renderWeatherRow();''',
'''      compose.weather = compose.weather === b.dataset.weather ? "" : b.dataset.weather;
      renderWeatherRow();
      scheduleDraft();''', "weather draft")
rep('''      const inp = $("#journalPlaceInput");
      if (inp) inp.value = "";
      renderPlacePicker();''',
'''      const inp = $("#journalPlaceInput");
      if (inp) inp.value = "";
      renderPlacePicker();
      scheduleDraft();''', "place draft")
rep('''    if (placeInput) placeInput.addEventListener("input", () => {
      compose.placeCustom = placeInput.value;
      renderPlacePicker();
    });''',
'''    if (placeInput) placeInput.addEventListener("input", () => {
      compose.placeCustom = placeInput.value;
      renderPlacePicker();
      scheduleDraft();
    });''', "custom place draft")

# ---- 11. photo remove → schedule draft -----------------------------------
rep('''      compose.photos.splice(Number(x.dataset.x), 1);
      renderPhotoList();
    });''',
'''      compose.photos.splice(Number(x.dataset.x), 1);
      renderPhotoList();
      scheduleDraft();
    });''', "photo remove draft")

# ---- 12. end of init: restore draft + expose -----------------------------
rep('''    /* expose for debugging */
    window.NadiaJournal = { entries, refresh: renderTimeline };''',
'''    /* bring back an unsaved page */
    try { await restoreDraft(); } catch (e) {}

    /* leaving with unsaved text? keep it */
    window.addEventListener("pagehide", saveDraft);

    /* expose for debugging */
    window.NadiaJournal = { entries, refresh: renderTimeline, save, restoreDraft };''', "restore draft + expose")

s = s.replace("\n", nl)
p.write_bytes(s.encode("utf-8"))
print("journal.js written; braces", s.count("{"), s.count("}"))
