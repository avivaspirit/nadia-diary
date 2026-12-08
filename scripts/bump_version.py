"""Bump ?v= on every local asset in all HTML files + ensure store.js is loaded after magic.js.
Usage: python scripts/bump_version.py 20261208a
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
VER = sys.argv[1] if len(sys.argv) > 1 else None
if not VER:
    sys.exit("usage: bump_version.py <version>")

htmls = sorted(ROOT.glob("*.html"))
bumped = 0
for p in htmls:
    src = p.read_bytes().decode("utf-8")
    nl = "\r\n" if "\r\n" in src else "\n"
    orig = src

    # ensure store.js right after magic.js
    if "store.js?v=" not in src:
        m = re.search(r'^(\s*)<script src="\./assets/js/magic\.js\?v=[0-9a-z]+"></script>', src, flags=re.M)
        if m:
            indent = m.group(1)
            line = m.group(0)
            src = src.replace(line, line + nl + indent + '<script src="./assets/js/store.js?v=' + VER + '"></script>', 1)

    # ensure christmas.js right after store.js (seasonal layer: snow on all pages, widgets on home)
    if "christmas.js?v=" not in src:
        m = re.search(r'^(\s*)<script src="\./assets/js/store\.js\?v=[0-9a-z]+"></script>', src, flags=re.M)
        if m:
            indent = m.group(1)
            line = m.group(0)
            src = src.replace(line, line + nl + indent + '<script src="./assets/js/christmas.js?v=' + VER + '"></script>', 1)

    # ensure home2.js right after christmas.js (home extras + mobile tab bar)
    if "home2.js?v=" not in src:
        m = re.search(r'^(\s*)<script src="\./assets/js/christmas\.js\?v=[0-9a-z]+"></script>', src, flags=re.M)
        if m:
            indent = m.group(1); line = m.group(0)
            src = src.replace(line, line + nl + indent + '<script src="./assets/js/home2.js?v=' + VER + '"></script>', 1)

    # bump every ./assets/...?v= and ./content/...?v=
    src = re.sub(r'(\./(?:assets|content)/[^"\']+?\?v=)[0-9a-z]+', r'\g<1>' + VER, src)

    if src != orig:
        p.write_bytes(src.encode("utf-8"))
        bumped += 1

print(f"bumped {bumped}/{len(htmls)} files to v={VER}")
# verify
missing = [p.name for p in htmls if f"store.js?v={VER}" not in p.read_bytes().decode("utf-8")]
no_xmas = [p.name for p in htmls if f"christmas.js?v={VER}" not in p.read_bytes().decode("utf-8")]
no_home2 = [p.name for p in htmls if f"home2.js?v={VER}" not in p.read_bytes().decode("utf-8")]
stale = []
for p in htmls:
    s = p.read_bytes().decode("utf-8")
    for m in re.finditer(r'\./(?:assets|content)/[^"\']+?\?v=([0-9a-z]+)', s):
        if m.group(1) != VER:
            stale.append((p.name, m.group(0)))
print("store.js missing in:", missing or "none")
print("christmas.js missing in:", no_xmas or "none")
print("home2.js missing in:", no_home2 or "none")
print("stale refs:", stale or "none")
