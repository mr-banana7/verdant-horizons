"""Verify the actual Android APK and PWA static manifest against all source modules."""
from pathlib import Path
from zipfile import ZipFile
import re
root = Path(__file__).resolve().parents[1]
files = [p for d in ("js","css") for p in (root/d).rglob("*") if p.is_file()]
static = set(re.findall(r'"\./([^"]+)"', (root/"service-worker.js").read_text()))
with ZipFile(root/"android/app/build/outputs/apk/debug/app-debug.apk") as apk:
    for p in files:
        name = p.relative_to(root).as_posix()
        assert name in static, f"PWA: {name} missing"
        assert apk.read("assets/public/"+name)==p.read_bytes(), f"APK: {name} differs"
print(f"OK M85: {len(files)} risorse JS/CSS presenti nella cache PWA e identiche nell'APK")
