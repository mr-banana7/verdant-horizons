"""Lancia tutti i test del browser (Playwright con finte risposte FIO) e riassume.

Uso:  pip install playwright && playwright install chromium
      python3 tests/run.py            (CHROME_PATH=/percorso/chrome se serve un Chrome già installato)
Non toccano la rete vera: FIO e GitHub sono simulati. Non girano in CI: si lanciano a mano.
"""
import glob, os, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
ok = bad = 0
for f in sorted(glob.glob(os.path.join(here, "test_*.py"))):
    r = subprocess.run([sys.executable, f], capture_output=True, text=True, timeout=600)
    lines = [l for l in r.stdout.splitlines() if l.startswith(("OK", "FAIL"))]
    n_ok = sum(l.startswith("OK") for l in lines); n_bad = len(lines) - n_ok
    ok += n_ok; bad += n_bad
    print(f"{os.path.basename(f)}: {n_ok} ok, {n_bad} falliti" + ("" if lines else "  (nessun controllo eseguito: " + (r.stderr.strip().splitlines() or ["?"])[-1] + ")"))
    for l in lines:
        if l.startswith("FAIL"): print("   ", l[:300])
    for l in r.stdout.splitlines():
        if l.startswith("errori pagina") and "[]" not in l: print("   ", l)
print(f"\nTotale: {ok} ok, {bad} falliti")
sys.exit(1 if bad else 0)
