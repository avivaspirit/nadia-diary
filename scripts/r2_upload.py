"""Upload Nadia's media to Cloudflare R2 with AWS Signature V4 (pure stdlib).

Usage:
  python scripts/r2_upload.py test                 # connectivity test
  python scripts/r2_upload.py upload               # everything in ~/nadia-videos
  python scripts/r2_upload.py upload photos2       # one subdir
  python scripts/r2_upload.py verify               # HEAD-check every uploaded key
Credentials: R2_ACCESS_KEY / R2_SECRET_KEY from ~/.bashrc.
"""
import hashlib, hmac, os, pathlib, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone

ACC = "0fb8bdd8bdfebc3a901f32f448f28b7c"
BUCKET = "nadia-media"
HOST = f"{ACC}.r2.cloudflarestorage.com"
REGION = "auto"
SERVICE = "s3"
SRC = pathlib.Path.home() / "nadia-videos"

def _env(name):
    v = os.environ.get(name)
    if v: return v
    for l in (pathlib.Path.home() / ".bashrc").read_text(encoding="utf-8", errors="ignore").splitlines():
        if l.strip().startswith(f"export {name}="):
            return l.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit(f"missing {name}")

AK, SK = _env("R2_ACCESS_KEY"), _env("R2_SECRET_KEY")

MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
        ".mp4": "video/mp4", ".mov": "video/quicktime", ".m4v": "video/mp4", ".txt": "text/plain", ".json": "application/json"}

def _h(key, msg): return hmac.new(key, msg.encode() if isinstance(msg, str) else msg, hashlib.sha256).digest()
def _uri(key):  # AWS canonical URI: encode everything except unreserved chars and '/'
    return "/".join("".join(c if c.isalnum() or c in "-_.~" else f"%{ord(c):02X}" for c in part) for part in key.split("/"))

def sign(method, key, payload_hash, payload_len, ctype):
    now = datetime.now(timezone.utc)
    amzdate, datestamp = now.strftime("%Y%m%dT%H%M%SZ"), now.strftime("%Y%m%d")
    uri = f"/{BUCKET}/{_uri(key)}"
    headers = {
        "host": HOST, "x-amz-content-sha256": payload_hash, "x-amz-date": amzdate,
        "x-amz-storage-class": "STANDARD",
    }
    if ctype: headers["content-type"] = ctype
    signed = ";".join(sorted(headers))
    canon = "\n".join([method, uri, "", *[f"{k}:{headers[k]}" for k in sorted(headers)], "", signed, payload_hash])
    scope = f"{datestamp}/{REGION}/{SERVICE}/aws4_request"
    sts = "\n".join(["AWS4-HMAC-SHA256", amzdate, scope, hashlib.sha256(canon.encode()).hexdigest()])
    k = _h(("AWS4" + SK).encode(), datestamp); k = _h(k, REGION); k = _h(k, SERVICE); k = _h(k, "aws4_request")
    sig = hmac.new(k, sts.encode(), hashlib.sha256).hexdigest()
    headers["authorization"] = f"AWS4-HMAC-SHA256 Credential={AK}/{scope}, SignedHeaders={signed}, Signature={sig}"
    return f"https://{HOST}{uri}", headers

def request(method, key, data=b"", ctype=None, extra=None, retries=4):
    data = data or b""
    ph = hashlib.sha256(data).hexdigest()
    url, headers = sign(method, key, ph, len(data), ctype)
    if extra: headers.update(extra)
    req = urllib.request.Request(url, data=data if method in ("PUT", "POST") else None, method=method, headers=headers)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.status, dict(r.headers)
        except urllib.error.HTTPError as e:
            body = e.read()[:300]
            if e.code in (429, 500, 502, 503, 504) and attempt < retries - 1:
                time.sleep(1.5 ** attempt); continue
            raise RuntimeError(f"{key}: HTTP {e.code} {body!r}")
        except Exception as e:
            if attempt < retries - 1: time.sleep(1.5 ** attempt); continue
            raise

def put(key, data):
    ext = os.path.splitext(key)[1].lower()
    return request("PUT", key, data, MIME.get(ext, "application/octet-stream"),
                   extra={"Cache-Control": "public, max-age=31536000, immutable"})

def head(key):
    try:
        s, _ = request("HEAD", key); return s
    except RuntimeError as e:
        return int(str(e).split("HTTP ")[1][:3]) if "HTTP " in str(e) else 0

def files_to_upload(sub):
    if sub:
        base = SRC / sub
        yield from ((f"{sub}/{p.name}", p) for p in sorted(base.iterdir()) if p.is_file() and not p.name.startswith("."))
        return
    for p in sorted(SRC.iterdir()):
        if p.is_file() and p.suffix.lower() in (".mp4", ".mov", ".m4v"): yield (p.name, p)
    for d in ("photos", "photos2"):
        base = SRC / d
        if base.exists():
            yield from ((f"{d}/{p.name}", p) for p in sorted(base.iterdir()) if p.is_file() and not p.name.startswith("."))

def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "test"
    if cmd == "test":
        print("PUT test.txt:", put("test.txt", b"hello from hermes")[0])
        print("GET test.txt:", request("GET", "test.txt")[0]); return
    sub = sys.argv[2] if len(sys.argv) > 2 else None
    items = list(files_to_upload(sub))
    total = sum(p.stat().st_size for _, p in items)
    if cmd == "verify":
        bad = []
        with ThreadPoolExecutor(max_workers=16) as ex:
            for key, st in zip([k for k, _ in items], ex.map(lambda kp: head(kp[0]), items)):
                if st != 200: bad.append((key, st))
        print(f"verify: {len(items)-len(bad)}/{len(items)} OK; bad={len(bad)}")
        for b in bad[:20]: print("  ", b)
        (pathlib.Path.home() / "nadia-diary/scripts/r2_bad.txt").write_text("\n".join(f"{k}\t{s}" for k, s in bad), encoding="utf-8"); return
    print(f"uploading {len(items)} files, {total/1e6:.1f} MB → {BUCKET}/", flush=True)
    done = 0; mb = 0.0; failed = []; t0 = time.time()
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(put, k, p.read_bytes()): (k, p) for k, p in items}
        for f in as_completed(futs):
            k, p = futs[f]
            try: f.result(); done += 1; mb += p.stat().st_size / 1e6
            except Exception as e: failed.append(str(e)[:200])
            if done % 50 == 0 or done == len(items):
                print(f"  {done}/{len(items)}  {mb:.0f} MB  {mb/max(time.time()-t0,1):.1f} MB/s  failed={len(failed)}", flush=True)
    print(f"DONE: {done} ok, {len(failed)} failed in {time.time()-t0:.0f}s")
    for x in failed[:20]: print("  FAIL", x)
    (pathlib.Path.home() / "nadia-diary/scripts/r2_failed.txt").write_text("\n".join(failed), encoding="utf-8")

if __name__ == "__main__":
    main()
