"""M106: gate permanente, riferimenti separati dal candidato. Solo stdlib."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path
from compare_visuals import png, compare, negative_unit

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = "tests/visual-baselines.json"
PLAN = "tests/visual-plan.json"
V64 = "c2f94233ef6e9f6ec0827d9f2ca52a8290ae4d81"
V63 = "8b9ce59c3e7e5720e2cfb529c2168e364fc24161"
M83 = "01eca0d87a3dc649bf32de326cb3125a23926dbbc5028d76e4832ed3d486e1a7"
HISTORIC = {f"{w}-{v}" for w in (320,1280) for v in ("dashboardView","marketsView","productionView","plannerView","bilancioView","warehousesView")}

def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True)+"\n", encoding="utf-8")

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def cases(reference):
    return {v["id"]+"-"+c["id"] for v in reference["config"]["viewports"] for c in v["cases"]}

def approved_cases(registry):
    return {name for ref in registry["references"].values() for name in ref["approvedCases"]}

def resolve(registry, plan, head):
    assert registry["schema"] == plan["schema"] == 1
    refs = registry["references"]
    assert refs["v64"]["commit"] == V64
    required = cases(refs["v64"])
    assert required == HISTORIC and set(refs["v64"]["numeric"].values()) == {M83}
    assert required <= plan["cases"].keys(), "Copertura storica rimossa"
    assert plan["cases"], "Piano vuoto"
    # All cases approved for any active reference remain covered, even if a
    # later reference replaces their assignment. Registration alone remains
    # separate from activation.
    for key in set(plan["cases"].values()):
        assert key in refs, ("Riferimento non approvato", key)
        assert set(refs[key]["approvedCases"]) <= plan["cases"].keys(), "Copertura di un riferimento attivo rimossa"
    for name, key in plan["cases"].items():
        assert key in refs, ("Riferimento non approvato", key)
        ref = refs[key]
        assert re.fullmatch(r"[a-zA-Z0-9_-]+", key), key
        assert re.fullmatch(r"[0-9a-f]{40}", ref["commit"]) and ref["commit"] != head
        assert ref["approval"].strip() and ref["reason"].strip() and ref["evidence"].strip()
        assert name in cases(ref) and name in ref["approvedCases"], (name, key)
        # Non cambiare silenziosamente vista, fixture, stato o viewport di un caso storico.
        if name in required:
            def definition(r):
                return [(v["width"], v["height"], c["view"], c["state"])
                        for v in r["config"]["viewports"] for c in v["cases"]
                        if v["id"]+"-"+c["id"] == name]
            assert definition(ref) == definition(refs["v64"]), ("Identità caso cambiata", name)
            assert ref["fixtureBlob"] == refs["v64"]["fixtureBlob"] and ref["config"]["clock"] == refs["v64"]["config"]["clock"], ("Fixture storica cambiata", name)
            assert ref["numeric"][name.split("-",1)[0]] == M83, ("Digest storico cambiato", name)
    for key in set(plan["cases"].values()):
        ref = refs[key]
        config = ref["config"]
        names = [v["id"]+"-"+c["id"] for v in config["viewports"] for c in v["cases"]]
        assert len(names) == len(set(names)) and config["negativeCase"] in names
        assert re.fullmatch(r"#[A-Za-z0-9_-]+", config.get("negativeSelector", "#exchange"))
        assert set(ref["approvedCases"]) <= set(names)
        assert len(config["viewports"]) == len({v["id"] for v in config["viewports"]})
        assert set(ref["numeric"]) == {v["id"] for v in config["viewports"]}
        for v in config["viewports"]:
            assert re.fullmatch(r"[a-zA-Z0-9_]+", v["id"]) and v["width"] > 0 and v["height"] > 0
            assert re.fullmatch(r"[0-9a-f]{64}", ref["numeric"][v["id"]])
            for c in v["cases"]:
                assert re.fullmatch(r"[a-zA-Z0-9_]+", c["id"]) and c["state"]
    return refs

def policy(current, plan, previous, previous_plan, changed):
    if previous is None:
        # Bootstrap M106: unico riferimento già pubblicato e confermato.
        assert set(current["references"]) == {"v64"}
        assert set(plan["cases"].values()) == {"v64"}
        return current
    assert all(current["references"].get(k) == v for k,v in previous["references"].items()), "Riferimento storico alterato"
    assert previous_plan is not None
    assert previous_plan["cases"].keys() <= plan["cases"].keys(), "Caso precedentemente attivo rimosso"
    if plan != previous_plan:
        # A plan activation must preserve every separately registered approved
        # case. A registry-only PR deliberately keeps the old plan unchanged.
        assert approved_cases(previous) <= plan["cases"].keys(), "Caso approvato non attivato o rimosso"
    if current != previous:
        assert plan == previous_plan, "Approvazione e attivazione nella stessa PR"
        assert all(p == REGISTRY or p.endswith(".md") for p in changed), "Registro modificato insieme al candidato"
    # Anche nella PR di approvazione si usa esclusivamente il registro precedente.
    return previous

def archive(commit, target):
    target.mkdir()
    with tempfile.TemporaryFile() as f:
        subprocess.run(["git","-C",str(ROOT),"archive",commit], stdout=f, check=True)
        f.seek(0)
        with tarfile.open(fileobj=f) as t:
            t.extractall(target, filter="data")

def acquire(source, fixture, config, output, negative=False):
    shutil.copyfile(ROOT/"tests/capture_modularization.py", source/"tests/capture_modularization.py")
    shutil.copyfile(fixture, source/"tests/fixtures.py")
    cmd = ["python3", "tests/capture_modularization.py", "--config", str(config), "--output", str(output)]
    if negative:
        cmd.append("--negative")
    subprocess.run(cmd, cwd=source, check=True)

def evaluate(refs, candidate, name):
    stats = compare([png(p/(name+".png")) for p in refs], png(candidate/(name+".png")))
    states = [(p/(name+".render.json")).read_bytes() for p in [*refs,candidate]]
    # Il comparatore storico nomina i valori v63/v64; nel report generico
    # usare i ruoli effettivi senza alterare la decisione N91.
    for kind in ("unstable","accepted","rejected"):
        for item in stats.get(kind,[]):
            if "v63" in item:
                item["observedRGBA"] = item.pop("v63")
                item["candidateRGBA"] = item.pop("v64")
    stats["renderStateExact"] = all(s == states[0] for s in states)
    stats["renderStateDigests"] = [hashlib.sha256(s).hexdigest() for s in states]
    return stats

def passed(stats):
    return stats["passed"] and stats["renderStateExact"]

def record_case(report, name, stats, redesign):
    if not passed(stats):
        if name in redesign.get("cases", {}):
            report["intentionalDifferences"][name] = redesign["cases"][name]
        else:
            report["failures"].append(name)

def negative_policy_tests(registry, plan):
    import copy
    def rejects(fn):
        try:
            fn()
        except AssertionError:
            return
        raise AssertionError("Controllo negativo policy non respinto")
    # Fixture synthetic and isolated: real registered cases must not affect
    # the fixed policy tests, and no synthetic reference enters the registry.
    assert "prova" not in registry["references"], "ID riservato ai test sintetici"
    registry = {"schema":1,"references":{"v64":copy.deepcopy(registry["references"]["v64"])}}
    plan = {"schema":1,"cases":{name:"v64" for name in sorted(HISTORIC)}}
    resolve(registry, plan, "f"*40)
    candidate = copy.deepcopy(plan)
    name = next(iter(candidate["cases"]))
    candidate["cases"][name] = "non-approvato"
    rejects(lambda: resolve(registry, candidate, "f"*40))
    rejects(lambda: resolve(registry, plan, V64))
    candidate = copy.deepcopy(plan)
    del candidate["cases"][name]
    rejects(lambda: resolve(registry, candidate, "f"*40))
    new = copy.deepcopy(registry)
    assert "prova" not in registry["references"], "ID riservato ai test sintetici"
    new["references"]["prova"] = copy.deepcopy(new["references"]["v64"])
    new["references"]["prova"]["commit"] = "a"*40
    new["references"]["prova"]["reason"] = "Caso sintetico, non registrato"
    candidate = copy.deepcopy(plan)
    candidate["cases"][name] = "prova"
    rejects(lambda: policy(new, candidate, registry, plan, [REGISTRY, PLAN]))
    rejects(lambda: policy(new, plan, registry, plan, [REGISTRY, "index.html"]))
    old = policy(new, plan, registry, plan, [REGISTRY])
    rejects(lambda: resolve(old, candidate, "f"*40))
    resolve(new, candidate, "f"*40)
    assert policy(new, candidate, new, plan, [PLAN]) == new

    # A new non-historical case is registered separately, then activated.
    extra = "320-casoNuovo"
    extended = copy.deepcopy(new)
    proposal = extended["references"]["prova"]
    proposal["config"]["viewports"][0]["cases"].append({"id":"casoNuovo","view":"dashboardView","state":"prova","steps":[]})
    proposal["approvedCases"].append(extra)
    # Registration alone still runs the old plan.
    assert policy(extended, plan, registry, plan, [REGISTRY]) == registry
    # Partial activation may not omit the extra approved case.
    rejects(lambda: policy(extended, candidate, extended, plan, [PLAN]))
    rejects(lambda: resolve(extended, candidate, "f"*40))
    active = copy.deepcopy(candidate)
    active["cases"][extra] = "prova"
    assert policy(extended, active, extended, plan, [PLAN]) == extended
    resolve(extended, active, "f"*40)
    # Removal from an already-active reference is rejected, including a
    # rollback of every assignment to v64 (which would bypass resolve alone).
    missing = copy.deepcopy(active)
    del missing["cases"][extra]
    rejects(lambda: resolve(extended, missing, "f"*40))
    rejects(lambda: policy(extended, missing, extended, active, [PLAN]))
    rejects(lambda: policy(extended, plan, extended, active, [PLAN]))
    assert policy(extended, active, extended, active, []) == extended
    print("OK M106/N94: nuovi casi approvati protetti da omissione, rimozione e rollback del piano")
    # Stessa regola RGBA per riferimento precedente e nuovo, non un esonero.
    a,b = bytes((10,20,30,255)),bytes((90,80,70,255))
    old_img, new_img = (1,1,[a]), (1,1,[b])
    assert not compare([old_img]*3,new_img)["passed"]
    assert compare([new_img]*3,new_img)["passed"]
    assert not compare([new_img]*3,old_img)["passed"]
    # PR #96: documented visual mismatches are reported, others still fail.
    report={"failures":["negativo CSS"],"intentionalDifferences":{}}
    diff={"passed":False,"renderStateExact":False}
    record_case(report,"intenzionale",diff,{"cases":{"intenzionale":"redesign"}})
    record_case(report,"non previsto",diff,{"cases":{"intenzionale":"redesign"}})
    record_case(report,"parità",diff,{})
    assert report["failures"]==["negativo CSS","non previsto","parità"]
    assert report["intentionalDifferences"]=={"intenzionale":"redesign"}
    print("OK M106: riferimento nuovo separato, non approvato/rimosso/autocertificato respinti")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="")
    parser.add_argument("--redesign-report", action="store_true", help="Report visual differences only for explicitly declared redesign scope")
    parser.add_argument("--output", type=Path, default=ROOT/"visual-evidence")
    args = parser.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    head = git("rev-parse","HEAD").decode().strip()
    registry, plan = read(ROOT/REGISTRY), read(ROOT/PLAN)
    previous = previous_plan = None
    changed = []
    if args.base and args.base != "0"*40:
        base = git("rev-parse",args.base).decode().strip()
        changed = git("diff","--name-only",base,head).decode().splitlines()
        if REGISTRY in git("ls-tree","-r","--name-only",base).decode().splitlines():
            previous = json.loads(git("show",base+":"+REGISTRY))
            previous_plan = json.loads(git("show",base+":"+PLAN))
    else:
        previous, previous_plan = registry, plan
    approved = policy(registry,plan,previous,previous_plan,changed)
    refs = resolve(approved,plan,head)
    # Validare anche definizioni proposte ma non ancora attive; non diventano oracoli della PR.
    for key in registry["references"].keys() - approved["references"].keys():
        r = registry["references"][key]
        proposed = {"schema":1,"cases":dict(plan["cases"], **{n:key for n in r["approvedCases"]})}
        assert r["approvedCases"], key
        resolve(registry,proposed,head)
        git("cat-file","-e",r["commit"]+"^{commit}")
    negative_unit()
    negative_policy_tests(approved, plan)
    write(out/"plan.json",plan)
    write(out/"registry.json",approved)
    redesign = read(ROOT/"tests/visual-redesign.json") if args.redesign_report else {}
    if args.redesign_report:
        assert re.search(r"APP_VERSION\s*=\s*"+str(redesign["version"])+r"\b",(ROOT/"js/version.js").read_text())
        assert set(redesign["cases"]) <= set(plan["cases"]) and all(str(v).strip() for v in redesign["cases"].values())
    report = {"head":head,"base":args.base,"screens":{},"groups":{},"failures":[],"intentionalDifferences":{},"mode":"redesign-report" if args.redesign_report else "exact"}
    try:
        with tempfile.TemporaryDirectory() as temp:
            tmp = Path(temp)
            # M106: verificare anche la compatibilità storica quando l'app è ancora v64.
            if re.search(r"APP_VERSION\s*=\s*64\b", (ROOT/"js/version.js").read_text()):
                legacy = tmp/"v63"
                archive(V63,legacy)
                subprocess.run(["python3","tests/check_architecture.py",str(legacy)],cwd=ROOT,check=True)
                subprocess.run(["python3","tests/compatibility_modularization.py",str(legacy)],cwd=ROOT,check=True)
            for key in sorted(set(plan["cases"].values()) | {"v64"}):
                active = key in plan["cases"].values()
                r = refs[key]
                group = out/key
                group.mkdir()
                config = group/"config.json"
                write(config,r["config"])
                reference = tmp/(key+"-ref")
                candidate = tmp/(key+"-candidate")
                archive(r["commit"],reference)
                if active:
                    archive(head,candidate)
                assert re.search(r"APP_VERSION\s*=\s*"+str(r["version"])+r"\b", (reference/"js/version.js").read_text()), "Versione del riferimento errata"
                fixture = reference/r["fixture"]
                assert fixture.is_file()
                assert git("hash-object",str(fixture)).decode().strip() == r["fixtureBlob"]
                # Copia esterna: non sovrascrivere la sorgente della fixture.
                frozen = group/"fixture.py"
                shutil.copyfile(fixture,frozen)
                captures = [group/str(i) for i in (1,2,3)]
                for i, folder in enumerate(captures):
                    acquire(reference,frozen,config,folder,negative=i==0)
                current = group/"candidate"
                if active:
                    acquire(candidate,frozen,config,current)
                folders = [*captures,current] if active else captures
                environment = [(f/"environment.json").read_bytes() for f in folders]
                assert all(e == environment[0] for e in environment), "Ambienti diversi"
                names = cases(r)
                for f in folders:
                    assert {p.stem for p in f.glob("*.png")} == names, f
                    assert {p.name.removesuffix(".render.json") for p in f.glob("*.render.json")} == names, f
                    for viewport, expected in r["numeric"].items():
                        p = f/("numeric-"+viewport+".json")
                        assert sha(p) == expected, ("Invariante numerico", p)
                negname = r["config"]["negativeCase"]
                neg = evaluate(captures,captures[0]/"negative",negname)
                report["groups"][key] = {"referenceCommit":r["commit"],"negative":neg,
                    "numeric":r["numeric"],"environment":json.loads(environment[0])}
                if neg["passed"] or neg["renderStateExact"]:
                    report["failures"].append(key+": controllo negativo CSS")
                for name in sorted(names):
                    if plan["cases"].get(name) != key:
                        continue
                    stats = evaluate(captures,current,name)
                    stats["reference"] = key
                    report["screens"][name] = stats
                    record_case(report,name,stats,redesign)
                    print(name,key,"render",stats["renderStateExact"],"RGBA",stats["passed"],flush=True)
            assert set(report["screens"]) == set(plan["cases"]), "Casi non confrontati"
            assert not report["failures"], report["failures"]
    except Exception as exc:
        report["error"] = str(exc)
        raise
    finally:
        write(out/"report.json",report)
    print("OK M106:",len(report["screens"]),"casi, invarianti numerici e controlli negativi; differenze visive documentate:",len(report["intentionalDifferences"]))

if __name__ == "__main__":
    main()
