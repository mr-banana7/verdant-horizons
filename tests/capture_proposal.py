"""Evidence only: never authorizes or replaces the approved visual gate."""
import argparse
import json
import tempfile
from pathlib import Path
from visual_gate import ROOT, REGISTRY, M83, archive, acquire, evaluate, read, write, sha, cases, git

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    commit = git("rev-parse", args.commit).decode().strip()
    config = read(ROOT/"tests/visual-proposal.json")
    out = ROOT/"visual-proposal-evidence"
    out.mkdir(exist_ok=False)
    write(out/"config.json",config)
    report = {"candidateCommit":commit,"approval":False,"purpose":"review only","errors":[]}
    try:
        prior = read(ROOT/REGISTRY)["references"]["v64"]
        with tempfile.TemporaryDirectory() as temp:
            temp = Path(temp)
            source, historical = temp/"candidate",temp/"v64"
            archive(commit,source)
            archive(prior["commit"],historical)
            fixture = historical/prior["fixture"]
            assert git("hash-object",str(fixture)).decode().strip()==prior["fixtureBlob"]
            captures = [out/str(i) for i in (1,2,3)]
            for i, folder in enumerate(captures):
                acquire(source,fixture,out/"config.json",folder,negative=i==0)
            names = cases({"config":config})
            # Keep all N95 cases even when the candidate adds views/states.
            historical_n95 = json.loads(git("show","f64ab92a29ec98f93c01d8fca71e492d5871a8fe:tests/visual-proposal.json"))
            assert cases({"config":historical_n95}) <= names, "Copertura N95 rimossa"
            def definitions(c):
                return {v["id"]+"-"+x["id"]:(v["width"],v["height"],x) for v in c["viewports"] for x in v["cases"]}
            assert all(definitions(config).get(k)==v for k,v in definitions(historical_n95).items()), "Definizione caso N95 alterata"
            assert config["clock"]==historical_n95["clock"] and config["negativeCase"]==historical_n95["negativeCase"]
            assert config["negativeSelector"] == "#homeFioRefresh", "Negativo N95 modificato"
            for folder in captures:
                assert {p.stem for p in folder.glob("*.png")}==names
                assert {p.name.removesuffix(".render.json") for p in folder.glob("*.render.json")}==names
                for viewport in config["viewports"]:
                    assert sha(folder/("numeric-"+viewport["id"]+".json"))==M83
            envs=[(p/"environment.json").read_bytes() for p in captures]
            assert all(e==envs[0] for e in envs), "Ambienti diversi"
            report["numeric"]=M83
            report["cases"]=sorted(names)
            report["renderStateExact"]={name:len({sha(p/(name+".render.json")) for p in captures})==1 for name in sorted(names)}
            report["negative"]=evaluate(captures,captures[0]/"negative",config["negativeCase"])
            assert not report["negative"]["passed"] and not report["negative"]["renderStateExact"], "Negativo CSS non respinto"
            assert all(report["renderStateExact"].values()), "Stati di rendering instabili"
    except Exception as exc:
        report["errors"].append(str(exc))
        raise
    finally:
        write(out/"proposal-report.json",report)
    print("Evidenze disponibili per revisione umana; nessuna approvazione automatica.")
if __name__=="__main__":
    main()
