"""Dolls → IndexedDB photos + safe save. Anchored edits, each must match once."""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
p = ROOT / "assets/js/dolls.js"
s = p.read_bytes().decode("utf-8"); crlf = "\r\n" in s; s = s.replace("\r\n", "\n")

def rep(old, new, label):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f"ANCHOR FAIL [{label}]: {n}")
    s = s.replace(old, new); print("ok:", label)

# ---- 1. state load + helpers -----------------------------------------------
rep('''  /* ===== State ===== */
  let userDolls = [];
  try { userDolls = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { userDolls = []; }
  let hiddenBuiltin = [];
  try { hiddenBuiltin = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); } catch { hiddenBuiltin = []; }
  let builtinOverrides = {};
  try { builtinOverrides = JSON.parse(localStorage.getItem(OVERRIDE_KEY) || "{}"); } catch { builtinOverrides = {}; }
  let deletedBuiltin = [];
  try { deletedBuiltin = JSON.parse(localStorage.getItem(DELETED_KEY) || "[]"); } catch { deletedBuiltin = []; }
''',
'''  /* ===== State ===== */
  const DMedia = window.DiaryMedia;
  const DStore = window.DiaryStore;
  /* "idb:<id>" → cached blob url (sync; warm after warmPhotos()) */
  function displaySrc(src) {
    if (!DMedia || typeof src !== "string" || !DMedia.isIdb(src)) return src;
    return DMedia.cachedUrl(src) || src;
  }
  function storedSrc(src) {
    return (DMedia && typeof src === "string" && src.startsWith("blob:")) ? DMedia.refFor(src) : src;
  }
  function dollNotice(msg, kind) { try { if (DStore && DStore.notify) DStore.notify(msg, kind); } catch (e) {} }

  let userDolls = DStore ? DStore.load(STORAGE_KEY, []) : [];
  if (!Array.isArray(userDolls)) userDolls = [];
  let hiddenBuiltin = DStore ? DStore.load(HIDDEN_KEY, []) : [];
  let builtinOverrides = DStore ? DStore.load(OVERRIDE_KEY, {}) : {};
  let deletedBuiltin = DStore ? DStore.load(DELETED_KEY, []) : [];
  if (!Array.isArray(hiddenBuiltin)) hiddenBuiltin = [];
  if (!Array.isArray(deletedBuiltin)) deletedBuiltin = [];
  if (!builtinOverrides || typeof builtinOverrides !== "object") builtinOverrides = {};
''', "state load")

# ---- 2. saveAll → safe ----------------------------------------------------
rep('''  function saveAll() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userDolls));
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenBuiltin));
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(builtinOverrides));
    localStorage.setItem(DELETED_KEY, JSON.stringify(deletedBuiltin));
  }''',
'''  const cleanDoll = (d) => (d ? { ...d, photo: storedSrc(d.photo) } : d);
  function saveAll() {
    const msg = "This phone's doll cabinet is full 🥺 — try the 🛟 button (bottom-left) to save a backup.";
    if (!DStore) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userDolls.map(cleanDoll)));
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenBuiltin));
        localStorage.setItem(OVERRIDE_KEY, JSON.stringify(Object.fromEntries(Object.entries(builtinOverrides).map(([k, v]) => [k, cleanDoll(v)]))));
        localStorage.setItem(DELETED_KEY, JSON.stringify(deletedBuiltin));
        return true;
      } catch (e) { dollNotice(msg, "err"); return false; }
    }
    const r1 = DStore.save(STORAGE_KEY, userDolls.map(cleanDoll));
    const r2 = DStore.save(HIDDEN_KEY, hiddenBuiltin);
    const r3 = DStore.save(OVERRIDE_KEY, Object.fromEntries(Object.entries(builtinOverrides).map(([k, v]) => [k, cleanDoll(v)])));
    const r4 = DStore.save(DELETED_KEY, deletedBuiltin);
    if (!(r1.ok && r2.ok && r3.ok && r4.ok)) { dollNotice(msg, "err"); return false; }
    return true;
  }
  /* resolve every stored photo once so displaySrc() is sync-fast afterwards */
  async function warmPhotos() {
    if (!DMedia) return;
    const refs = [];
    userDolls.forEach((d) => { if (d && DMedia.isIdb(d.photo)) refs.push(d.photo); });
    Object.values(builtinOverrides || {}).forEach((d) => { if (d && DMedia.isIdb(d.photo)) refs.push(d.photo); });
    await Promise.all(refs.map((r) => DMedia.url(r).catch(() => {})));
    userDolls.forEach((d) => { if (d) d.photo = displaySrc(d.photo); });
  }''', "saveAll")

# ---- 3. builtin override photo → displayable --------------------------------
rep('''      photo: ov?.photo || original.photo,''',
'''      photo: displaySrc(ov?.photo) || original.photo,''', "getEffectiveDoll")

# ---- 4. upload: blob → IndexedDB, keep idb ref ------------------------------
rep('''    pendingPhoto = URL.createObjectURL(file);
    previewImg.src = pendingPhoto;
    previewImg.style.display = "block";''',
'''    const previewUrl = URL.createObjectURL(file);
    previewImg.src = previewUrl;
    previewImg.style.display = "block";
    /* keep the preview now; swap in a permanent "idb:" ref once stored */
    pendingPhoto = previewUrl;
    if (DMedia) {
      const fr = new FileReader();
      fr.onload = async () => {
        try {
          const id = await DMedia.put(fr.result);
          /* only adopt if the user hasn't picked another file meanwhile */
          if (pendingPhoto === previewUrl) pendingPhoto = id;
        } catch (e) {}
      };
      fr.readAsDataURL(file);
    }''', "upload")

# ---- 5. save: roll back on failure; free replaced blob ------------------------
rep('''    const photo = pendingPhoto || (editingBuiltin >= 0 ? getEffectiveDoll(editingBuiltin).photo : "") ||
                  (editingUser >= 0 ? userDolls[editingUser]?.photo : "");

    const doll = { name, tag, caption, photo, frame: selectedFrame, color: selectedColor };

    if (editingBuiltin >= 0) {
      builtinOverrides[editingBuiltin] = doll;
    } else if (editingUser >= 0) {
      userDolls[editingUser] = doll;
    } else {
      userDolls.push(doll);
    }

    saveAll();
    closeEditPanel();
    renderDolls();''',
'''    const prevUser = editingUser >= 0 ? userDolls[editingUser] : null;
    const prevBuiltin = editingBuiltin >= 0 ? builtinOverrides[editingBuiltin] : null;
    const photo = pendingPhoto || (editingBuiltin >= 0 ? getEffectiveDoll(editingBuiltin).photo : "") ||
                  (editingUser >= 0 ? userDolls[editingUser]?.photo : "");

    /* stored shape keeps the "idb:" ref; display uses a blob url */
    const stored = { name, tag, caption, photo: storedSrc(photo), frame: selectedFrame, color: selectedColor };
    const doll = { ...stored, photo: displaySrc(stored.photo) };

    const pushedNew = editingBuiltin < 0 && editingUser < 0;
    if (editingBuiltin >= 0) {
      builtinOverrides[editingBuiltin] = doll;
    } else if (editingUser >= 0) {
      userDolls[editingUser] = doll;
    } else {
      userDolls.push(doll);
    }

    if (!saveAll()) {
      /* roll back so nothing half-saved lingers */
      if (editingBuiltin >= 0) { if (prevBuiltin) builtinOverrides[editingBuiltin] = prevBuiltin; else delete builtinOverrides[editingBuiltin]; }
      else if (editingUser >= 0) userDolls[editingUser] = prevUser;
      else if (pushedNew) userDolls.pop();
      return;
    }
    /* if the photo was replaced, free the old blob */
    const oldRef = prevUser ? prevUser.idbSrc : (prevBuiltin ? prevBuiltin.idbSrc : null);
    if (oldRef && DMedia && storedSrc(photo) !== oldRef) DMedia.remove(oldRef).catch(() => {});
    doll.idbSrc = storedSrc(photo);
    pendingPhoto = "";
    closeEditPanel();
    renderDolls();
    dollNotice(pushedNew ? "Added to the cabinet ♡" : "Saved ♡", "ok");''', "save")

# ---- 6. init: warm then render ------------------------------------------------
rep('''  /* ===== Init ===== */
  renderDolls();
})();''',
'''  /* ===== Init ===== */
  warmPhotos().catch(() => {}).finally(() => renderDolls());
  window.NadiaDolls = { get userDolls() { return userDolls; }, saveAll, renderDolls };
})();''', "init")

if crlf: s = s.replace("\n", "\r\n")
p.write_bytes(s.encode("utf-8"))
print("dolls.js written; braces", s.count("{"), s.count("}"))
