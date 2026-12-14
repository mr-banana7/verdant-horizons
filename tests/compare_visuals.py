"""N91: three fixed, independent v63 captures; exact per-coordinate observed RGBA.
Uses Python stdlib only. No browser canvas, new packages, masks or thresholds.
Usage: python3 tests/compare_visuals.py /path/to/v63
"""
import hashlib
import json
import re
import struct
import sys
import zlib
from pathlib import Path

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
DIGEST = "01eca0d87a3dc649bf32de326cb3125a23926dbbc5028d76e4832ed3d486e1a7"
VIEWS = ("dashboardView", "marketsView", "productionView", "plannerView", "bilancioView", "warehousesView")
NAMES = {f"{w}-{v}" for w in (320,1280) for v in VIEWS}

def png(path):
    """Decode Chromium's noninterlaced 8-bit RGB/RGBA PNG; reject other formats."""
    data = path.read_bytes()
    assert data.startswith(PNG_SIGNATURE), path
    pos = 8
    chunks = []
    header = None
    ended = False
    while pos < len(data):
        size = struct.unpack_from(">I",data,pos)[0]
        kind = data[pos+4:pos+8]
        payload = data[pos+8:pos+8+size]
        assert len(payload) == size and pos+12+size <= len(data), path
        crc = struct.unpack_from(">I",data,pos+8+size)[0]
        assert zlib.crc32(kind+payload) & 0xffffffff == crc, (path,kind)
        pos += 12+size
        if kind == b"IHDR":
            assert header is None and size == 13, path
            header = struct.unpack(">IIBBBBB",payload)
        elif kind == b"IDAT":
            chunks.append(payload)
        elif kind == b"IEND":
            assert size == 0 and pos == len(data), path
            ended = True
            break
        elif kind == b"tRNS":
            raise AssertionError(f"{path}: unexpected transparency chunk")
    assert ended and header and chunks, path
    w,h,depth,color,compression,filtering,interlace = header
    assert w>0 and h>0 and (depth,color,compression,filtering,interlace) in (
        (8,2,0,0,0),(8,6,0,0,0)), (path,header)
    bpp = 3 if color == 2 else 4
    stride = w*bpp
    raw = zlib.decompress(b"".join(chunks))
    assert len(raw) == h*(stride+1), path
    rows = []
    prev = bytes(stride)
    for y in range(h):
        start = y*(stride+1)
        f = raw[start]
        row = bytearray(raw[start+1:start+1+stride])
        if f == 1:
            for i in range(bpp,stride):
                row[i] = (row[i]+row[i-bpp])&255
        elif f == 2:
            row = bytearray((x+y)&255 for x,y in zip(row,prev))
        elif f == 3:
            for i in range(stride):
                row[i] = (row[i]+((prev[i]+(row[i-bpp] if i>=bpp else 0))//2))&255
        elif f == 4:
            for i in range(stride):
                a = row[i-bpp] if i>=bpp else 0
                b = prev[i]
                c = prev[i-bpp] if i>=bpp else 0
                p = a+b-c
                pa,pb,pc = abs(p-a),abs(p-b),abs(p-c)
                row[i] = (row[i]+(a if pa<=pb and pa<=pc else b if pb<=pc else c))&255
        else:
            assert f == 0, (path,f)
        prev = row
        if bpp == 3:
            rgba = bytearray(b"\xff")*(w*4)
            for k in range(3):
                rgba[k::4] = row[k::3]
            rows.append(bytes(rgba))
        else:
            rows.append(bytes(row))
    return (w,h,rows)

def compare(refs, candidate):
    dims = [(x[0],x[1]) for x in [*refs,candidate]]
    if len(set(dims)) != 1:
        return {"dimensions":dims,"passed":False,"reason":"dimensioni diverse"}
    w,h = dims[0]
    unstable = []
    accepted = []
    rejected = []
    for y,(a,b,c,d) in enumerate(zip(*(im[2] for im in [*refs,candidate]))):
        if a==b==c==d:
            continue
        for off in range(0,w*4,4):
            observed = sorted({a[off:off+4],b[off:off+4],c[off:off+4]})
            value = d[off:off+4]
            if len(observed)==1 and value==observed[0]:
                continue
            record = {"x":off//4,"y":y,"v63":[list(v) for v in observed],"v64":list(value)}
            if len(observed)>1:
                unstable.append(record)
            if value not in observed:
                rejected.append(record)
            elif value != a[off:off+4]:
                accepted.append(record)
    return {"dimensions":dims[0],"passed":not rejected,"unstable":unstable,
            "accepted":accepted,"rejected":rejected}

def negative_unit():
    a,b,c = bytes((10,20,30,255)),bytes((11,21,30,255)),bytes((10,20,30,255))
    refs = [(2,1,[a+a]),(2,1,[b+a]),(2,1,[c+a])]
    assert compare(refs,(2,1,[b+a]))["passed"]
    assert not compare(refs,(2,1,[bytes((10,21,30,255))+a]))["passed"]
    assert not compare(refs,(2,1,[a+b]))["passed"]
    assert not compare(refs,(2,1,[bytes((10,20,30,254))+a]))["passed"]
    assert not compare(refs,(1,1,[a]))["passed"]
    print("OK N91: regressioni artificiali RGBA, alfa e dimensioni respinte")

def main(baseline):
    current = Path("modularization-evidence")
    captures = [Path(f"modularization-baseline/{i}") for i in (1,2,3)]
    report_path = current/"visual-comparison.json"
    original = (baseline/"css/style.css").read_bytes()
    css = Path("css/style.css")
    imports = re.findall(r'@import url\("\./([^"]+)"\);',css.read_text())
    assert imports and b"".join((css.parent/f).read_bytes() for f in imports)==original, "CSS cascade differs"
    print("OK M86: CSS originale ricostruito byte per byte")
    negative_unit()
    for folder in [*captures,current]:
        assert {p.stem for p in folder.glob("*.png")}==NAMES, folder
        assert {p.name.removesuffix(".render.json") for p in folder.glob("*.render.json")}==NAMES, folder
        for width in (320,1280):
            p = folder/f"numeric-{width}.json"
            assert hashlib.sha256(p.read_bytes()).hexdigest()==DIGEST, p
    print("OK N91: tutti gli 8 JSON numerici coincidono con M83")
    report = {"baseline":str(baseline),"captures":3,"screens":{}}
    failures = []
    for name in sorted(NAMES):
        refs = [png(f/f"{name}.png") for f in captures]
        candidate = png(current/f"{name}.png")
        stats = compare(refs,candidate)
        states = [(f/f"{name}.render.json").read_bytes() for f in [*captures,current]]
        semantic = all(x==states[0] for x in states[1:])
        stats["renderStateExact"] = semantic
        stats["renderStateDigests"] = [hashlib.sha256(x).hexdigest() for x in states]
        report["screens"][name] = stats
        if not stats["passed"] or not semantic:
            failures.append(name)
        print(name, "layout/stili/testi",semantic,
              "pixel instabili",len(stats.get("unstable",[])),
              "varianti accettate",len(stats.get("accepted",[])),
              "valori nuovi",len(stats.get("rejected",[])),
              "esito",stats["passed"])
        if name == "320-dashboardView":
            folder = captures[0]/"negative"
            neg = compare(refs,png(folder/f"{name}.png"))
            neg_state = (folder/f"{name}.render.json").read_bytes()
            report["negative"] = {"pixelRejected":not neg["passed"],
                "renderStateRejected":neg_state!=states[0],
                "unexpectedPixels":len(neg.get("rejected",[]))}
            if neg["passed"] or neg_state==states[0]:
                failures.append("controllo negativo CSS")
    report_path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print("N91 controllo negativo:",report["negative"])
    assert not failures, "Differenze non ammesse: "+", ".join(failures)
    print("OK N91: 12 schermate, layout/stili/testi esatti, solo RGBA osservati in v63")

if __name__ == "__main__":
    main(Path(sys.argv[1]))
