"""Suite browser obbligatoria, con risposte FIO/GitHub simulate.
Locale: pip install playwright && playwright install chromium; python3 tests/run.py
CHROME_PATH opzionale. Qualsiasi crash, errore pagina o controllo mancante fallisce.
"""
import glob, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
standard = sorted(glob.glob(os.path.join(here, "test_*.py")))
groups = [("Suite originale e UI v60-v61", standard, 37), ("Economia v56 e regressioni v57-v61", [os.path.join(here, "economia_v56.py")], 32)]
ok = bad = 0
for group, files, minimum in groups:
    total = 0
    for f in files:
        r = subprocess.run([sys.executable, f], capture_output=True, text=True, timeout=600)
        lines = [l for l in r.stdout.splitlines() if l.startswith(("OK", "FAIL"))]
        n_ok = sum(l.startswith("OK") for l in lines); n_bad = len(lines) - n_ok
        page_errors = [l for l in r.stdout.splitlines() if l.startswith("errori pagina") and "[]" not in l]
        failed = bool(r.returncode or not lines or page_errors)
        total += n_ok; ok += n_ok; bad += n_bad + int(failed)
        print(f"{os.path.basename(f)}: {n_ok} ok, {n_bad} falliti")
        for l in lines:
            if l.startswith("FAIL"): print(l)
        if failed: print("FAIL esecuzione", r.returncode, *page_errors, r.stderr, r.stdout)
    if total < minimum:
        bad += 1
        print(f"FAIL {group}: attesi almeno {minimum}, ottenuti {total}")
    print(f"{group}: {total} ok")
print(f"\nTotale: {ok} ok, {bad} falliti")
sys.exit(1 if bad else 0)
