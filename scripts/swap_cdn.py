"""Swap media CDN in content/site-data.js: GitHub raw → Cloudflare R2 public URL.
Dry-run by default. `--apply` writes. Preserves line endings. Atomic write.
Also adds a vercel.json redirect for the old GitHub URLs (so cached pages / old localStorage keep working).
"""
import pathlib, re, sys, json

ROOT = pathlib.Path(__file__).resolve().parents[1]
OLD = "https://raw.githubusercontent.com/avivaspirit/nadia-videos/main/"
NEW = "https://pub-1cdf79338fde4993b0c0d2a921e879b5.r2.dev/"
APPLY = "--apply" in sys.argv

sd = ROOT / "content" / "site-data.js"
raw = sd.read_bytes().decode("utf-8")
n = raw.count(OLD)
print(f"site-data.js: {n} refs → {NEW}")
if APPLY:
    out = raw.replace(OLD, NEW)
    tmp = sd.with_suffix(".js.tmp")
    tmp.write_bytes(out.encode("utf-8")); tmp.replace(sd)
    print("  written.", "remaining old refs:", out.count(OLD), "| new refs:", out.count(NEW))

vj = ROOT / "vercel.json"
cfg = json.loads(vj.read_text(encoding="utf-8"))
src = "/assets/uploads/:photo*"
has_old = any(r.get("source") == src for r in cfg.get("redirects", []))
# Old GitHub URLs can't be redirected by vercel.json (different host) — they only matter if a page still
# references them, which after the swap none do. Existing /assets/uploads redirect stays for localStorage compat.
print("vercel.json: /assets/uploads redirect present:", has_old, "(kept — old localStorage photo refs)")
