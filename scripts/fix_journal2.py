"""journal.js fix: hydrate idb photos for display on save + load."""
import pathlib, sys
p = pathlib.Path(__file__).resolve().parents[1] / "assets/js/journal.js"
s = p.read_bytes().decode("utf-8")
nl = "\r\n" if "\r\n" in s else "\n"
s = s.replace("\r\n", "\n")

def rep(old, new, label):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f"ANCHOR FAIL [{label}]: {n}")
    s = s.replace(old, new); print("ok:", label)

# load: resolve each entry's idb refs into display src, keep idbSrc for cleanup
rep('''    if (!Array.isArray(entries)) entries = [];
    /* photos saved as "idb:<id>" → resolve to displayable blob urls */
    if (Media) await Media.hydrate(entries);
  }''',
'''    if (!Array.isArray(entries)) entries = [];
    for (const e of entries) await hydrateEntry(e);
  }

  /** Photos are stored as "idb:<id>". For display we resolve to a blob url
      and remember the ref in `idbSrc` so delete/backup can still find it. */
  async function hydrateEntry(entry) {
    if (!entry || !Array.isArray(entry.photos)) return;
    for (const p of entry.photos) {
      const ref = (p && p.idbSrc) || (p && typeof p.src === "string" && Media && Media.isIdb(p.src) ? p.src : null);
      if (!ref) continue;
      p.idbSrc = ref;
      p.src = (Media ? await Media.url(ref) : "") || p.src;
    }
  }''', "load hydrate")

# saveEntry: prepare the stored shape, then make the in-memory copy displayable
rep('''    /* photos hold "idb:" refs (blob urls are for display only) */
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
    renderTimeline();''',
'''    /* photos hold "idb:" refs (blob urls are for display only) */
    const photos = compose.photos.slice(0, MAX_PHOTOS).map(p => ({ kind: p.kind, src: p.idbSrc || p.src, idbSrc: p.idbSrc || null }));
    const entry = {
      id: "j" + Date.now(),
      date: compose.date,
      placeId: place ? "" : compose.placeId,
      placeCustom: place || "",
      mood: compose.mood,
      weather: compose.weather,
      text: text,
      photos: photos,
      created: Date.now()
    };
    entries.unshift(entry);
    if (!save()) { entries.shift(); return; }   /* keep the composer exactly as typed */
    clearDraft();
    resetCompose();
    await hydrateEntry(entry);   /* make the new photos displayable right away */
    renderTimeline();''', "saveEntry hydrate")

rep('  function saveEntry() {', '  async function saveEntry() {', "saveEntry async")
rep('if (saveBtn) saveBtn.addEventListener("click", saveEntry);',
    'if (saveBtn) saveBtn.addEventListener("click", () => { saveEntry().catch(() => {}); });', "save click")

# remove the dead line
rep('''      if (idbSrc && src.startsWith("blob:") && !idbSrc) src = r;
''', '', "dead line")

s = s.replace("\n", nl)
p.write_bytes(s.encode("utf-8"))
print("braces", s.count("{"), s.count("}"))
