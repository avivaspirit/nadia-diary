"""Garden pages → IndexedDB photos + safe save. Anchored edits, each must match once."""
import pathlib, sys, re

ROOT = pathlib.Path(__file__).resolve().parents[1]

def edit(path, reps, nl_mode="keep"):
    p = ROOT / path
    s = p.read_bytes().decode("utf-8")
    crlf = "\r\n" in s
    s = s.replace("\r\n", "\n")
    for old, new, label in reps:
        n = s.count(old)
        if n != 1: sys.exit(f"ANCHOR FAIL [{path} / {label}]: {n}")
        s = s.replace(old, new); print(f"ok: {path} / {label}")
    if crlf: s = s.replace("\n", "\r\n")
    p.write_bytes(s.encode("utf-8"))
    print(f"{path}: braces {s.count('{')} {s.count('}')}")

SHARED_HELPERS = '''
  /* ---- big-storage helpers (photos live in IndexedDB; localStorage keeps refs) ---- */
  var PGMedia = window.DiaryMedia;
  var PGStore = window.DiaryStore;
  /* idb:<id> → cached blob url (sync; warm after warmPhotos()) */
  function displaySrc(src) {
    if (!PGMedia || typeof src !== "string" || !PGMedia.isIdb(src)) return src;
    var u = PGMedia.cachedUrl(src);
    return u || src;
  }
  function displayPhotos(arr) { return (arr || []).map(displaySrc); }
  function storedPhotos(arr) { return (arr || []).map(function (s) { return (PGMedia && typeof s === "string" && s.indexOf("blob:") === 0) ? PGMedia.refFor(s) : s; }); }
  function pgNotice(msg, kind) {
    try { if (window.DiaryStore && window.DiaryStore.notify) window.DiaryStore.notify(msg, kind); } catch (e) {}
  }
'''

# ---------------------------------------------------------------- plant-garden
edit("assets/js/plant-garden.js", [
('''  function loadPlants() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch (e) { return []; }
  }
  function savePlants(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
''',
'''  function loadPlants() {
    var out = [];
    try { out = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch (e) { out = []; }
    if (!Array.isArray(out)) return [];
    /* photos may be "idb:<id>" refs → displayable blob urls (cache-backed) */
    out.forEach(function (p) { if (p && p.photos) p.photos = displayPhotos(p.photos); });
    return out;
  }
  function savePlants(data) {
    var clean = (data || []).map(function (p) {
      return Object.assign({}, p, { photos: storedPhotos(p && p.photos) });
    });
    if (!PGStore) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); return true; }
      catch (e) { pgNotice("This phone's little garden is full 🥺 — try the 🛟 button (bottom-left) to save a backup.", "err"); return false; }
    }
    var r = PGStore.save(STORAGE_KEY, clean);
    if (!r.ok) pgNotice("This phone's little garden is full 🥺 — try the 🛟 button (bottom-left) to save a backup.", "err");
    return r.ok;
  }
  /* resolve every stored photo once so displaySrc() is sync-fast afterwards */
  function warmPhotos() {
    var raw = [];
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch (e) {}
    if (!PGMedia) return Promise.resolve();
    var refs = [];
    (raw || []).forEach(function (p) { (p && p.photos || []).forEach(function (s) { if (PGMedia.isIdb(s)) refs.push(s); }); });
    return Promise.all(refs.map(function (r) { return PGMedia.url(r).catch(function () {}); }));
  }
''' + SHARED_HELPERS, "load/save"),

# upload: store in IndexedDB, keep idb ref as the src string
('''      var reader = new FileReader();
      reader.onload = function (ev) {
        if (editorState.photos.length < MAX_PHOTOS) {
          editorState.photos.push(ev.target.result);
        }
        readNext();
      };
      reader.readAsDataURL(file);''',
'''      var reader = new FileReader();
      reader.onload = async function (ev) {
        if (editorState.photos.length < MAX_PHOTOS) {
          var src = ev.target.result;
          if (PGMedia) {
            try {
              var id = await PGMedia.put(src);
              var u = await PGMedia.url(id);
              if (u) src = u;
            } catch (e) {}
          }
          if (editorState.photos.length < MAX_PHOTOS) editorState.photos.push(src);
        }
        readNext();
      };
      reader.readAsDataURL(file);''', "upload"),

# init: warm the cache before first render
('''  buildTypePicker();
  updatePreview();
  renderGarden();
''',
'''  buildTypePicker();
  updatePreview();
  warmPhotos().catch(function () {}).finally(function () { renderGarden(); });
''', "init warm"),
])

# -------------------------------------------------------------------- garden.js
edit("assets/js/garden.js", [
('''  function loadFlowers() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
  }
  function saveFlowers(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
''',
'''  const VMedia = window.DiaryMedia;
  const VStore = window.DiaryStore;
  function displaySrc(src) {
    if (!VMedia || typeof src !== "string" || !VMedia.isIdb(src)) return src;
    return VMedia.cachedUrl(src) || src;
  }
  function storedSrc(src) {
    return (VMedia && typeof src === "string" && src.startsWith("blob:")) ? VMedia.refFor(src) : src;
  }
  function vineNotice(msg, kind) { try { if (VStore && VStore.notify) VStore.notify(msg, kind); } catch (e) {} }
  function loadFlowers() {
    let out = [];
    try { out = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { out = []; }
    if (!Array.isArray(out)) return [];
    out.forEach((f) => {
      if (!f) return;
      if (typeof f.photo === "string") f.photo = displaySrc(f.photo);
      if (typeof f.src === "string") f.src = displaySrc(f.src);
    });
    return out;
  }
  function saveFlowers(data) {
    const clean = (data || []).map((f) => {
      const c = { ...f };
      if (typeof c.photo === "string") c.photo = storedSrc(c.photo);
      if (typeof c.src === "string") c.src = storedSrc(c.src);
      return c;
    });
    const msg = "This phone's little garden is full 🥺 — try the 🛟 button (bottom-left) to save a backup.";
    if (!VStore) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); return true; }
      catch (e) { vineNotice(msg, "err"); return false; }
    }
    const r = VStore.save(STORAGE_KEY, clean);
    if (!r.ok) vineNotice(msg, "err");
    return r.ok;
  }
  async function warmPhotos() {
    if (!VMedia) return;
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch {}
    const refs = [];
    raw.forEach((f) => { ["photo", "src"].forEach((k) => { if (f && VMedia.isIdb(f[k])) refs.push(f[k]); }); });
    await Promise.all(refs.map((r) => VMedia.url(r).catch(() => {})));
  }
''', "load/save"),

('''    const reader = new FileReader();
    reader.onload = (ev) => {
      selectedPhoto = ev.target.result;
      selectedPhotoPreview.src = selectedPhoto;
      photoPreview.style.display = "block";
      photoGrid.style.display = "none";
    };
    reader.readAsDataURL(file);''',
'''    const reader = new FileReader();
    reader.onload = async (ev) => {
      selectedPhoto = ev.target.result;
      if (VMedia) {
        try { const id = await VMedia.put(selectedPhoto); const u = await VMedia.url(id); if (u) selectedPhoto = u; } catch (e) {}
      }
      selectedPhotoPreview.src = selectedPhoto;
      photoPreview.style.display = "block";
      photoGrid.style.display = "none";
    };
    reader.readAsDataURL(file);''', "upload"),

('''  /* Initial render */
  renderGarden();
''',
'''  /* Initial render — warm IndexedDB photo cache first so "idb:" refs display */
  warmPhotos().catch(() => {}).finally(() => renderGarden());
''', "init warm"),
])

# -------------------------------------------------------------- garden-scene.js
edit("assets/js/garden-scene.js", [
('''  function load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch { return []; }
  }
  function save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
''',
'''  const GSMedia = window.DiaryMedia;
  const GSStore = window.DiaryStore;
  function displaySrc(src) {
    if (!GSMedia || typeof src !== "string" || !GSMedia.isIdb(src)) return src;
    return GSMedia.cachedUrl(src) || src;
  }
  function storedSrc(src) {
    return (GSMedia && typeof src === "string" && src.startsWith("blob:")) ? GSMedia.refFor(src) : src;
  }
  function gsNotice(msg, kind) { try { if (GSStore && GSStore.notify) GSStore.notify(msg, kind); } catch (e) {} }
  function load() {
    let out = [];
    try { out = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch { out = []; }
    if (!Array.isArray(out)) return [];
    out.forEach((it) => {
      if (!it) return;
      if (typeof it.photo === "string") it.photo = displaySrc(it.photo);
      if (typeof it.src === "string") it.src = displaySrc(it.src);
    });
    return out;
  }
  function save(data) {
    const clean = (data || []).map((it) => {
      const c = { ...it };
      if (typeof c.photo === "string") c.photo = storedSrc(c.photo);
      if (typeof c.src === "string") c.src = storedSrc(c.src);
      return c;
    });
    const msg = "This phone's little garden is full 🥺 — try the 🛟 button (bottom-left) to save a backup.";
    if (!GSStore) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); return true; }
      catch (e) { gsNotice(msg, "err"); return false; }
    }
    const r = GSStore.save(STORAGE_KEY, clean);
    if (!r.ok) gsNotice(msg, "err");
    return r.ok;
  }
  async function warmPhotos() {
    if (!GSMedia) return;
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch {}
    const refs = [];
    raw.forEach((it) => { ["photo", "src"].forEach((k) => { if (it && GSMedia.isIdb(it[k])) refs.push(it[k]); }); });
    await Promise.all(refs.map((r) => GSMedia.url(r).catch(() => {})));
  }
''', "load/save"),

('''    const reader = new FileReader();
    reader.onload = (ev) => {
      selPhoto = ev.target.result;
      selectedPhotoImg.src = selPhoto;
      photoPreview.style.display = "block";
      photoGrid.style.display = "none";
    };
    reader.readAsDataURL(file);''',
'''    const reader = new FileReader();
    reader.onload = async (ev) => {
      selPhoto = ev.target.result;
      if (GSMedia) {
        try { const id = await GSMedia.put(selPhoto); const u = await GSMedia.url(id); if (u) selPhoto = u; } catch (e) {}
      }
      selectedPhotoImg.src = selPhoto;
      photoPreview.style.display = "block";
      photoGrid.style.display = "none";
    };
    reader.readAsDataURL(file);''', "upload"),

('''  if (footerText && window.NADIA_DATA?.site?.footerLine) {
    footerText.textContent = window.NADIA_DATA.site.footerLine;
  }

  render();
''',
'''  if (footerText && window.NADIA_DATA?.site?.footerLine) {
    footerText.textContent = window.NADIA_DATA.site.footerLine;
  }

  warmPhotos().catch(() => {}).finally(() => render());
''', "init warm"),
])

# clear-all in garden-scene uses removeItem — keep, but also drop blobs
edit("assets/js/garden-scene.js", [
('''    if (confirm("Clear all plants from the garden? 🌱")) {
      localStorage.removeItem(STORAGE_KEY);''',
'''    if (confirm("Clear all plants from the garden? 🌱")) {
      (load() || []).forEach((it) => { ["photo", "src"].forEach((k) => { if (it && GSMedia && GSMedia.isIdb(it[k])) GSMedia.remove(it[k]).catch(() => {}); }); });
      localStorage.removeItem(STORAGE_KEY);''', "clear-all blobs"),
])
print("ALL GARDEN EDITS DONE")
