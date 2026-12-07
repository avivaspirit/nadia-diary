"""dolls.js fix: make the photo store awaitable so Save never captures a dead blob: URL."""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
p = ROOT / "assets/js/dolls.js"
s = p.read_bytes().decode("utf-8"); crlf = "\r\n" in s; s = s.replace("\r\n", "\n")
def rep(old, new, label):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f"ANCHOR FAIL [{label}]: {n}")
    s = s.replace(old, new); print("ok:", label)

rep('''  let pendingPhoto = "";
''',
'''  let pendingPhoto = "";
  /* in-flight IndexedDB write for the picked photo; Save awaits this so it
     never persists a temporary blob: url (which dies with the page). */
  let pendingStore = null;
''', "pendingStore decl")

rep('''    /* keep the preview now; swap in a permanent "idb:" ref once stored */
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
    }
  });''',
'''    /* keep the preview now; swap in a permanent "idb:" ref once stored */
    pendingPhoto = previewUrl;
    if (DMedia) {
      const fr = new FileReader();
      pendingStore = new Promise((resolve) => {
        fr.onload = async () => {
          try {
            const id = await DMedia.put(fr.result);
            /* only adopt if the user hasn't picked another file meanwhile */
            if (pendingPhoto === previewUrl) pendingPhoto = id;
          } catch (e) {}
          resolve();
        };
        fr.onerror = () => resolve();
        fr.readAsDataURL(file);
      });
    } else {
      pendingStore = null;
    }
  });''', "awaitable store")

rep('''  saveBtn.addEventListener("click", () => {
    const name = nameInput.value.trim() || "New little doll";''',
'''  saveBtn.addEventListener("click", async () => {
    /* wait for the photo to be safely in big storage before saving */
    if (pendingStore) {
      saveBtn.disabled = true;
      const oldLabel = saveBtn.textContent;
      saveBtn.textContent = "Saving… ♡";
      try { await pendingStore; } catch (e) {}
      saveBtn.disabled = false;
      saveBtn.textContent = oldLabel;
    }
    const name = nameInput.value.trim() || "New little doll";''', "save awaits")

rep('''    doll.idbSrc = storedSrc(photo);
    pendingPhoto = "";
    closeEditPanel();''',
'''    doll.idbSrc = storedSrc(photo);
    pendingPhoto = "";
    pendingStore = null;
    closeEditPanel();''', "reset pendingStore")

if crlf: s = s.replace("\n", "\r\n")
p.write_bytes(s.encode("utf-8"))
print("dolls.js written; braces", s.count("{"), s.count("}"))
