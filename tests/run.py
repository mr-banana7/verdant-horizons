"""Suite browser obbligatoria per dominio. Le fixture e gli script storici restano invariati.
Locale: pip install playwright && playwright install chromium; python3 tests/run.py
CHROME_PATH opzionale. Qualsiasi crash, errore pagina o controllo mancante fallisce.
La matrice assegna un ID stabile a ciascuno dei 77 controlli v63, nell'ordine di emissione del singolo script.
"""
import glob, json, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "browser-matrix.json"), encoding="utf-8") as f:
    matrix = json.load(f)
entries = [e for group in matrix["domains"] for e in group["files"]]
names = [e["file"] for e in entries]
ids = [i for e in entries for i in e["checks"]]
discovered = {os.path.basename(f) for f in glob.glob(os.path.join(here, "test_*.py"))} | {"economia_v56.py"}
if set(names) != discovered or len(names) != len(set(names)):
    sys.exit("FAIL matrice: script mancanti, duplicati o non registrati")
if len(ids) != matrix["total"] or len(ids) != len(set(ids)) or any(len(e["checks"]) != e["count"] for e in entries):
    sys.exit("FAIL matrice: identificativi incoerenti")
ok = bad = 0
for group in matrix["domains"]:
    total = 0
    for entry in group["files"]:
        f = os.path.join(here, entry["file"])
        r = subprocess.run([sys.executable, f], capture_output=True, text=True, timeout=600)
        lines = [l for l in r.stdout.splitlines() if l.startswith(("OK", "FAIL"))]
        n_ok = sum(l.startswith("OK") for l in lines); n_bad = len(lines) - n_ok
        page_errors = [l for l in r.stdout.splitlines() if l.startswith("errori pagina") and "[]" not in l]
        failed = bool(r.returncode or not lines or page_errors)
        total += n_ok; ok += n_ok; bad += n_bad + int(failed)
        print(f"{entry['file']}: {n_ok} ok, {n_bad} falliti")
        for i, line in enumerate(lines):
            print(entry["checks"][i] if i < entry["count"] else "NON REGISTRATO", line)
        if len(lines) != entry["count"]:
            bad += 1
            print(f"FAIL {entry['file']}: attesi {entry['count']}, ottenuti {len(lines)}")
        if failed: print("FAIL esecuzione", r.returncode, *page_errors, r.stderr, r.stdout)
    print(f"{group['name']}: {total} ok")
if ok != matrix["total"]:
    bad += 1
    print(f"FAIL totale atteso {matrix['total']}, ottenuti {ok}")
print(f"\nTotale: {ok} ok, {bad} falliti")
sys.exit(1 if bad else 0)
