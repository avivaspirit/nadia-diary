"""Apply storage/UX upgrades to gallery.js — every anchor must match exactly once."""
import pathlib, sys
p = pathlib.Path(__file__).resolve().parents[1] / "assets/js/gallery.js"
s = p.read_bytes().decode("utf-8")
nl = "\r\n" if "\r\n" in s else "\n"
s = s.replace("\r\n", "\n")

def rep(old, new, label):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f"ANCHOR FAIL [{label}]: {n}")
    s = s.replace(old, new); print("ok:", label)

# ---- 1. state load: use DiaryStore + hydrate idb photos --------------------
rep('''  let userPhotos = [];
  try {
    userPhotos = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    // Clean up any old parents' photos if stored in localStorage
    const filtered = userPhotos.filter(p => p.src && !p.src.includes("birthday-couple-1") && !p.src.includes("birthday-couple-2"));
    if (filtered.length !== userPhotos.length) {
      userPhotos = filtered;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userPhotos));
    }
  } catch { userPhotos = []; }
  let hiddenBuiltin = [];
  try { hiddenBuiltin = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); } catch { hiddenBuiltin = []; }
  let builtinOverrides = {};
  try { builtinOverrides = JSON.parse(localStorage.getItem("nadia-gallery-overrides") || "{}"); } catch { builtinOverrides = {}; }''',
'''  const Store = window.DiaryStore;
  const Media = window.DiaryMedia;

  let userPhotos = Store ? Store.load(STORAGE_KEY, []) : [];
  if (!Array.isArray(userPhotos)) userPhotos = [];
  // Clean up any old parents' photos if stored in localStorage
  {
    const filtered = userPhotos.filter(p => p && p.src && !p.src.includes("birthday-couple-1") && !p.src.includes("birthday-couple-2"));
    if (filtered.length !== userPhotos.length) userPhotos = filtered;
  }
  let hiddenBuiltin = Store ? Store.load(HIDDEN_KEY, []) : [];
  let builtinOverrides = Store ? Store.load("nadia-gallery-overrides", {}) : {};
  if (!Array.isArray(hiddenBuiltin)) hiddenBuiltin = [];
  if (!builtinOverrides || typeof builtinOverrides !== "object") builtinOverrides = {};

  /** Stored photos may reference IndexedDB ("idb:<id>"). Resolve to blob urls
      for display and keep the ref in `idbSrc` so save/delete/backup stay correct. */
  async function hydrateUserPhotos() {
    for (const p of userPhotos) {
      if (!p) continue;
      const ref = p.idbSrc || (typeof p.src === "string" && Media && Media.isIdb(p.src) ? p.src : null);
      if (!ref) continue;
      p.idbSrc = ref;
      p.src = (Media ? await Media.url(ref) : "") || p.src;
    }
  }
  function persistedUserPhotos() {
    return userPhotos.map(p => ({ ...p, src: p.idbSrc || p.src }));
  }''', "state load")

# ---- 2. saveAll → safe ----------------------------------------------------
rep('''  function saveAll() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userPhotos));
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenBuiltin));
    localStorage.setItem("nadia-gallery-overrides", JSON.stringify(builtinOverrides));
  }''',
'''  /** Returns true on success. Shows an inline notice on failure instead of a browser alert. */
  function saveAll() {
    if (!Store) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userPhotos));
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenBuiltin));
        localStorage.setItem("nadia-gallery-overrides", JSON.stringify(builtinOverrides));
        return true;
      } catch (e) { galleryNotice("Hmm, this phone's photo album is full 🥺 — try the 🛟 button (bottom-left) to save a backup, then remove a photo or two.", "err"); return false; }
    }
    const r1 = Store.save(STORAGE_KEY, persistedUserPhotos());
    const r2 = Store.save(HIDDEN_KEY, hiddenBuiltin);
    const r3 = Store.save("nadia-gallery-overrides", builtinOverrides);
    if (!(r1.ok && r2.ok && r3.ok)) {
      galleryNotice("Hmm, this phone's photo album is full 🥺 — try the 🛟 button (bottom-left) to save a backup, then remove a photo or two.", "err");
      return false;
    }
    return true;
  }

  let noticeTimer = 0;
  function galleryNotice(msg, kind) {
    let n = document.getElementById("galleryNotice");
    if (!n) {
      n = document.createElement("p");
      n.id = "galleryNotice";
      n.className = "journal-notice gallery-notice";
      const bar = document.querySelector(".upload-bar");
      if (bar) bar.appendChild(n);
    }
    n.textContent = msg;
    n.className = "journal-notice gallery-notice" + (kind ? " " + kind : "");
    n.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { n.hidden = true; }, kind === "err" ? 9000 : 3500);
  }''', "saveAll")

# ---- 3. upload: file → IndexedDB -------------------------------------------
rep('''  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      pendingPhoto = { dataUrl: e.target.result };
      previewImg.src = pendingPhoto.dataUrl;''',
'''  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    /* Read once → store in big storage → preview from the blob url. */
    const dataUrl = await new Promise((res) => {
      const reader = new FileReader();
      reader.onload = (e) => res(e.target.result);
      reader.onerror = () => res(null);
      reader.readAsDataURL(file);
    });
    if (!dataUrl) { galleryNotice("That photo didn't want to load — try another one 💭", "err"); return; }
    let idbSrc = null, previewSrc = dataUrl;
    if (Media) {
      try { idbSrc = await Media.put(dataUrl); previewSrc = (await Media.url(idbSrc)) || dataUrl; }
      catch (e) { /* IndexedDB unavailable — fall back to inline */ }
    }
    pendingPhoto = { dataUrl, idbSrc };
    previewImg.src = previewSrc;''', "upload")

# ---- 4. save photo: keep idb ref, only close if save worked ------------------
rep('''    const photo = {
      id: editingIndex >= 0 ? userPhotos[editingIndex].id : Date.now(),
      src: pendingPhoto ? pendingPhoto.dataUrl : (editingIndex >= 0 ? userPhotos[editingIndex].src : ""),
      caption,
      frame: selectedFrame,
      color: selectedColor,
      date: editingIndex >= 0 ? userPhotos[editingIndex].date : new Date().toISOString(),
    };
    if (editingIndex >= 0) {
      userPhotos[editingIndex] = photo;
    } else {
      userPhotos.unshift(photo);
    }
    try { saveAll(); } catch (e) {
      alert("Storage is full — try removing some photos first.");
      return;
    }
    pendingPhoto = null;
    editingIndex = -1;
    uploadPanel.classList.remove("open");
    renderMyPhotos();''',
'''    const prev = editingIndex >= 0 ? userPhotos[editingIndex] : null;
    const photo = {
      id: prev ? prev.id : Date.now(),
      src: pendingPhoto ? (pendingPhoto.idbSrc || pendingPhoto.dataUrl) : (prev ? (prev.idbSrc || prev.src) : ""),
      caption,
      frame: selectedFrame,
      color: selectedColor,
      date: prev ? prev.date : new Date().toISOString(),
    };
    if (pendingPhoto && pendingPhoto.idbSrc) photo.idbSrc = pendingPhoto.idbSrc;
    else if (prev && prev.idbSrc && !pendingPhoto) photo.idbSrc = prev.idbSrc;

    /* keep a displayable copy in memory; storage gets the "idb:" ref */
    const display = { ...photo, src: (pendingPhoto ? previewImg.src : (prev ? prev.src : photo.src)) };
    const insertedAt = editingIndex >= 0 ? editingIndex : 0;
    if (editingIndex >= 0) {
      userPhotos[editingIndex] = display;
    } else {
      userPhotos.unshift(display);
    }
    if (!saveAll()) {
      /* roll back so nothing half-saved lingers */
      if (editingIndex >= 0) userPhotos[editingIndex] = prev; else userPhotos.shift();
      return;
    }
    /* if the photo was replaced, free the old blob */
    if (prev && prev.idbSrc && pendingPhoto && prev.idbSrc !== pendingPhoto.idbSrc && Media) {
      Media.remove(prev.idbSrc).catch(() => {});
    }
    pendingPhoto = null;
    editingIndex = -1;
    uploadPanel.classList.remove("open");
    renderMyPhotos();
    galleryNotice(insertedAt === 0 ? "Added to Nadia's picks ♡" : "Saved ♡", "ok");''', "save photo")

# ---- 5. user photo delete: confirm first, free blob -------------------------
rep('''      const delBtn = el("button", "fc-delete");
      delBtn.type = "button";
      delBtn.setAttribute("aria-label", "Delete photo");
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        userPhotos.splice(index, 1);
        try { saveAll(); } catch {}
        renderMyPhotos();
      });
      card.appendChild(delBtn);''',
'''      const delBtn = el("button", "fc-delete");
      delBtn.type = "button";
      delBtn.setAttribute("aria-label", "Delete photo");
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openDeleteAsk(card, index);
      });
      card.appendChild(delBtn);''', "fc-delete confirm")

# ---- 6. manage-mode delete: confirm too ------------------------------------
rep('''    const delBtn = e.target.closest(".gm-delete");
    if (delBtn) {
      e.stopPropagation();
      const idx = Number(delBtn.dataset.idx);
      userPhotos.splice(idx, 1);
      try { saveAll(); } catch {}
      renderMyPhotos();
      return;
    }''',
'''    const delBtn = e.target.closest(".gm-delete");
    if (delBtn) {
      e.stopPropagation();
      const idx = Number(delBtn.dataset.idx);
      const card = delBtn.closest(".gallery-card");
      if (card) openDeleteAsk(card, idx, true);
      return;
    }
    const keepBtn = e.target.closest(".gal-del-cancel");
    if (keepBtn) { closeDeleteAsk(keepBtn.closest(".gallery-card")); return; }
    const yesBtn = e.target.closest(".gal-del-yes");
    if (yesBtn) { deleteUserPhoto(Number(yesBtn.dataset.idx)); return; }''', "manage delete confirm")

# ---- 7. helpers ---------------------------------------------------------------
rep('''  /* ===== Render user photos ===== */''',
'''  /* ===== Delete confirmation (her own photos) ===== */
  function openDeleteAsk(card, index, inManage) {
    if (!card || card.querySelector(".gal-del-ask")) return;
    document.querySelectorAll(".gal-del-ask").forEach(a => a.remove());
    const ask = el("div", "gal-del-ask");
    ask.innerHTML = '<span class="gal-del-q">Remove this photo? 🥺</span>' +
      '<button class="gal-del-yes" type="button" data-idx="' + index + '">Yes, remove</button>' +
      '<button class="gal-del-cancel" type="button">Keep it</button>';
    card.appendChild(ask);
    if (inManage) ask.classList.add("in-manage");
    ask.querySelector(".gal-del-cancel").focus();
  }
  function closeDeleteAsk(card) {
    if (!card) return;
    const ask = card.querySelector(".gal-del-ask");
    if (ask) ask.remove();
  }
  function deleteUserPhoto(index) {
    const photo = userPhotos[index];
    if (!photo) { renderMyPhotos(); return; }
    userPhotos.splice(index, 1);
    if (!saveAll()) { userPhotos.splice(index, 0, photo); renderMyPhotos(); return; }
    if (photo.idbSrc && Media) Media.remove(photo.idbSrc).catch(() => {});
    renderMyPhotos();
    galleryNotice("Photo removed ♡", "ok");
  }

  /* ===== Render user photos ===== */''', "delete helpers")

# ---- 8. init: hydrate then render -----------------------------------------
rep('''  /* ===== Init ===== */
  renderBuiltinGallery();
  renderMyPhotos();
  initReveals();''',
'''  /* ===== Init ===== */
  renderBuiltinGallery();
  hydrateUserPhotos().catch(() => {}).finally(() => {
    renderMyPhotos();
    initReveals();
  });''', "init")

# expose for QA / debugging
s = s.rstrip("\n")
if s.endswith("})();"):
    s = s[:-5] + '  window.NadiaGallery = { get userPhotos() { return userPhotos; }, saveAll, renderMyPhotos };\n})();\n'
    print("ok: expose")

s = s.replace("\n", nl)
p.write_bytes(s.encode("utf-8"))
print("gallery.js written; braces", s.count("{"), s.count("}"))
