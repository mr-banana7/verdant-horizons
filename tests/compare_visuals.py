"""M86: exact CSS reconstruction and screenshot comparison against v63, same CI browser."""
import base64
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import fixtures

baseline = Path(sys.argv[1])
current = Path("modularization-evidence")
original = (baseline / "css/style.css").read_bytes()
css = Path("css/style.css")
imports = re.findall(r'@import url\("\./([^"]+)"\);', css.read_text())
assert imports and b"".join((css.parent / f).read_bytes() for f in imports) == original, "CSS cascade differs"
print("OK M86: CSS originale ricostruito byte per byte")
before = baseline / "modularization-evidence"
images = sorted(before.glob("*.png"))
assert len(images) == 12 and {p.name for p in images} == {p.name for p in current.glob("*.png")}
with sync_playwright() as pw:
    browser = pw.chromium.launch(**fixtures.LAUNCH)
    page = browser.new_page()
    mismatches = []
    for a in images:
        b = current / a.name
        def data(p): return "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()
        result = page.evaluate("""async ([a,b])=>{
            async function pixels(src) {
                const img=new Image(); img.src=src; await img.decode();
                const c=document.createElement('canvas'); c.width=img.width;c.height=img.height;
                const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
                return {w:c.width,h:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};
            }
            const x=await pixels(a), y=await pixels(b);
            if(x.w!==y.w||x.h!==y.h)return {same:false,dimensions:[x.w,x.h,y.w,y.h]};
            let n=0,minX=x.w,minY=x.h,maxX=-1,maxY=-1;
            for(let i=0;i<x.data.length;i+=4) if(x.data[i]!==y.data[i]||x.data[i+1]!==y.data[i+1]||x.data[i+2]!==y.data[i+2]||x.data[i+3]!==y.data[i+3]){
                n++;const j=i/4,px=j%x.w,py=Math.floor(j/x.w);minX=Math.min(px,minX);minY=Math.min(py,minY);maxX=Math.max(px,maxX);maxY=Math.max(py,maxY);
            }
            return {same:n===0,differentPixels:n,bounds:[minX,minY,maxX,maxY]};
        }""",[data(a),data(b)])
        print(a.name, result)
        if not result["same"]: mismatches.append(a.name)
    browser.close()
assert not mismatches, "Differenze visive: " + ", ".join(mismatches)
print("OK M86: 12 schermate identiche pixel per pixel")
