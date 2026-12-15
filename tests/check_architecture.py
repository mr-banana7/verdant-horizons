"""M87: graph of local static ES imports/re-exports; verify v63 legacy source identity."""
import hashlib
import json
import re
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
modules = {p.name:p for p in (root/"js").glob("*.js")}
# Every static import/re-export in this project uses the standard quoted relative specifier.
pattern = re.compile(r'^\s*(?:import|export)\s+(?:\{[^}]*\}\s+from\s+|\*\s+from\s+|[\w$]+\s+from\s+)?["\']\./([^"\']+)["\']', re.M)
edges = {n:set(pattern.findall(p.read_text())) for n,p in modules.items()}
for name, deps in edges.items():
    assert deps <= modules.keys(), (name, deps-modules.keys())
def closure(name, seen=None):
    seen = set() if seen is None else seen
    for dep in edges[name]:
        if dep not in seen:
            seen.add(dep)
            closure(dep, seen)
    return seen
cycles = [n for n in edges if n in closure(n)]
assert not cycles, "Cicli ES: "+", ".join(cycles)
pure = {"production-events.js","stock-forecast.js","recipe-economics.js","ledger.js","workforce-domain.js",
        "inventory.js","inventory-scope.js","shopping-list.js","inventory-schema.js","ticker.js","data-values.js","recipe-ranking.js","fio-snapshot.js","fio-ships.js","operational-model.js","home-preferences.js"}
for name in pure:
    for dep in closure(name) | {name}:
        assert dep in pure, (name,dep,"dipendenza non pura")
        code = modules[dep].read_text()
        assert not re.search(r'\b(?:document|window|localStorage)\s*\.|\bfetch\s*\(',code), (name,dep)
print(f"OK M87: {len(modules)} moduli ES, nessun ciclo statico; motori e normalizzatori senza DOM/rete/storage")
if len(sys.argv)>1:
    baseline=Path(sys.argv[1])
    matrix=json.loads((root/"tests/browser-matrix.json").read_text())
    def blob(p):
        data=p.read_bytes()
        return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
    for group in matrix["domains"]:
        for e in group["files"]:
            p=root/"tests"/e["file"]
            assert p.read_bytes()==(baseline/"tests"/e["file"]).read_bytes(),e["file"]
            assert blob(p)==e["baselineBlob"],e["file"]
    p=root/"tests/fixtures.py"
    assert p.read_bytes()==(baseline/"tests/fixtures.py").read_bytes()
    assert blob(p)==matrix["fixturesBlob"]
    print("OK M87: 77 controlli storici, 9 script e fixture identici alla v63")
