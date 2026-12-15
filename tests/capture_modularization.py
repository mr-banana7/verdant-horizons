"""M106: acquisizione parametrica derivata da M83/N91; nessun dato reale."""
import argparse
import functools
import hashlib
import platform
import subprocess
import http.server
import json
import threading
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

parser = argparse.ArgumentParser()
parser.add_argument("--output", type=Path, default=Path("modularization-evidence"))
parser.add_argument("--negative", action="store_true")
parser.add_argument("--config", type=Path)
args = parser.parse_args()
OUT = args.output
OUT.mkdir(parents=True, exist_ok=args.config is None)
# Default storico: stessi stati, ordine, viewport e nomi di M83/N91.
CONFIG = json.loads(args.config.read_text()) if args.config else json.loads("{\"clock\":\"2026-11-18T21:30:00+01:00\",\"negativeCase\":\"320-dashboardView\",\"viewports\":[{\"id\":\"320\",\"width\":320,\"height\":844,\"cases\":[{\"id\":\"dashboardView\",\"view\":\"dashboardView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"marketsView\",\"view\":\"marketsView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"productionView\",\"view\":\"productionView\",\"state\":\"recipe-grn-open\",\"steps\":[{\"action\":\"fill\",\"selector\":\"#prodSearch\",\"value\":\"GRN\"},{\"action\":\"open-details\",\"selector\":\"#prodResults .recipe-row\"}]},{\"id\":\"plannerView\",\"view\":\"plannerView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"bilancioView\",\"view\":\"bilancioView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"warehousesView\",\"view\":\"warehousesView\",\"state\":\"default\",\"steps\":[]}]},{\"id\":\"1280\",\"width\":1280,\"height\":900,\"cases\":[{\"id\":\"dashboardView\",\"view\":\"dashboardView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"marketsView\",\"view\":\"marketsView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"productionView\",\"view\":\"productionView\",\"state\":\"recipe-grn-open\",\"steps\":[{\"action\":\"fill\",\"selector\":\"#prodSearch\",\"value\":\"GRN\"},{\"action\":\"open-details\",\"selector\":\"#prodResults .recipe-row\"}]},{\"id\":\"plannerView\",\"view\":\"plannerView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"bilancioView\",\"view\":\"bilancioView\",\"state\":\"default\",\"steps\":[]},{\"id\":\"warehousesView\",\"view\":\"warehousesView\",\"state\":\"default\",\"steps\":[]}]}]}")
CLOCK = CONFIG["clock"]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Handler, directory=fixtures.SITE)
)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/index.html"

def handle(route):
    path = urlparse(route.request.url).path
    auth = route.request.headers.get("authorization")
    if path == "/building/allbuildings":
        data = [{"Ticker": b, "Pioneers": 100, "Settlers": 0, "Technicians": 0,
                 "Engineers": 0, "Scientists": 0} for b in ("FRM", "FP", "RIG", "HYF", "INC")]
        st = 200
    elif auth == fixtures.KEY and path == "/workforce/tester":
        st, data = 200, [{"SiteId": "s1", "PlanetName": "Promitor",
                          "Timestamp": "2026-11-18T20:30:00Z",
                          "Workforces": [{"WorkforceTypeName": "PIONEER",
                              "Population": 100, "Satisfaction": 1,
                              "WorkforceNeeds": [
                                  {"MaterialTicker": t, "Essential": e, "UnitsPerInterval": a,
                                   "UnitsPerOneHundred": a, "Satisfaction": 1}
                                  for t, a, e in (("DW", 4, True), ("RAT", 4, True),
                                                  ("OVE", .5, True), ("PWO", .2, False),
                                                  ("COF", .5, False))
                              ]}]}]
    elif auth == fixtures.KEY and path in ("/ship/ships/tester", "/ship/flights/tester"):
        st, data = 200, []
    elif auth == fixtures.KEY and path == "/storage/tester":
        st, data = 200, fixtures.storage()
        data[0].update(WeightCapacity=200, VolumeCapacity=300, WeightLoad=137,
                       VolumeLoad=137, Timestamp="2026-11-18T20:30:00Z")
        for item in data[0]["StorageItems"]:
            item.update(MaterialWeight=1, MaterialVolume=1)
    else:
        st, data = fixtures.route(path, auth)
    route.fulfill(status=st, headers={"content-type": "application/json",
                  "access-control-allow-origin": "*"}, body=json.dumps(data) if data is not None else "")

def nav(page, view):
    if view in ("profilesView", "bilancioView", "warehousesView"):
        page.click('.tabbar [data-nav="moreView"]')
        page.click(f'#moreView [data-nav="{view}"]')
    elif page.locator(f'.tabbar [data-nav="{view}"]').count():
        page.click(f'.tabbar [data-nav="{view}"]')
    else:
        page.click('.tabbar [data-nav="moreView"]')
        page.click(f'#moreView [data-nav="{view}"]')
    expect(page.locator("#" + view)).to_be_visible()

# Compare semantic rendering independently of rasterization, including visible
# DOM order, computed style, geometry, text, controls and generated content.
def save_state(page, path):
    state = page.evaluate("""() => {
      const styles = [], styleIds = new Map(), nodes = [];
      const normal = v => typeof v === 'string' ? v.replaceAll(location.origin + '/', '/') : v;
      const styleId = s => {
        const values = Array.from(s, k => [k, normal(s.getPropertyValue(k))]);
        const key = JSON.stringify(values);
        if (!styleIds.has(key)) { styleIds.set(key, styles.length); styles.push(values); }
        return styleIds.get(key);
      };
      const box = r => [r.x,r.y,r.width,r.height];
      const visit = (el, parent) => {
        const s = getComputedStyle(el);
        if (s.display === 'none' || el.matches('script,style,link,meta,template')) return;
        const id = nodes.length;
        const attrs = Array.from(el.attributes, a => [a.name,normal(a.value)]).sort((a,b)=>a[0].localeCompare(b[0]));
        const pseudo = ['::before','::after','::marker'].map(p => {
          const ps = getComputedStyle(el,p);
          return ps.content === 'none' || (ps.content === 'normal' && p !== '::marker') ? null : styleId(ps);
        });
        const form = el.matches('input,select,textarea,button,option') ?
          {value:el.value,checked:el.checked??null,selected:el.selected??null,disabled:el.disabled??null} : null;
        nodes.push({parent,tag:el.localName,attrs,style:styleId(s),pseudo,
          rect:box(el.getBoundingClientRect()), rects:Array.from(el.getClientRects(),box),
          scroll:[el.scrollWidth,el.scrollHeight,el.scrollLeft,el.scrollTop],
          text:Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.nodeValue),
          form});
        for (const child of el.children) visit(child,id);
      };
      visit(document.body,-1);
      return {viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,scrollX,scrollY],nodes,styles};
    }""")
    path.write_text(json.dumps(state, ensure_ascii=False, sort_keys=True,
                               separators=(",",":"))+"\n", encoding="utf-8")

with sync_playwright() as p:
    # Only evidence capture: fix the raster/compositor path for both revisions.
    # Default browser regression tests and application CSS stay unchanged.
    launch = dict(fixtures.LAUNCH)
    launch["args"] = [*launch.get("args", []), "--disable-gpu",
                      "--disable-gpu-compositing", "--disable-lcd-text",
                      "--disable-skia-runtime-opts"]
    browser = p.chromium.launch(**launch)
    (OUT / "environment.json").write_text(json.dumps({
        "browser": browser.version, "clock": CLOCK, "launch": launch,
        "system": platform.platform(), "python": platform.python_version(),
        "fonts": hashlib.sha256(b"\n".join(sorted(subprocess.check_output(["fc-list"]).splitlines()))).hexdigest(),
        "locale": "it-IT", "timezone": "Europe/Rome", "deviceScale": 1,
        "serviceWorkers": "block", "reducedMotion": "reduce", "config": CONFIG
    }, sort_keys=True, indent=2)+"\n", encoding="utf-8")
    for viewport in CONFIG["viewports"]:
        width, height = viewport["width"], viewport["height"]
        fixtures.DOWNLOADS[0] = 0
        ctx = browser.new_context(viewport={"width": width, "height": height},
                                  service_workers="block", locale="it-IT", timezone_id="Europe/Rome",
                                  device_scale_factor=1, reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.clock.set_fixed_time(CLOCK)
        page.route("https://rest.fnar.net/**", handle)
        page.route("https://api.github.com/**", lambda route: route.fulfill(
            status=200, content_type="application/json",
            body=json.dumps({"tag_name": "apk", "name": f"Verdant Horizons v{fixtures.CUR}"})))
        page.goto(URL)
        page.wait_for_function("document.getElementById('status').className==='success' && !document.getElementById('update').classList.contains('busy')")
        page.wait_for_function("Array.from(document.querySelectorAll('#prodBuilding option')).some(o => o.value === 'FRM')")
        nav(page, "profilesView")
        page.fill("#profileFioUser", "tester")
        page.fill("#fioSessionKey", fixtures.KEY)
        page.click("#fioImportCompany")
        page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
        numeric = page.evaluate("""async () => {
          const {activeProfile} = await import('./js/store.js');
          const {productionEvents, forecastBase, scheduleLine, lineDeadlines} = await import('./js/queues.js');
          const {operatingBalance} = await import('./js/ledger.js');
          const {orderEconomics} = await import('./js/production.js');
          const p = activeProfile(), snap = p.fioSnapshot, now = Date.now();
          const since = Date.parse(snap.syncedAt), horizon = now + 86400000;
          const price = (ticker, side) => ({H2O: 40, DW:95, BEA:90, GRN:75, RAT:180, OVE:40, PWO:20, COF:30}[ticker] ?? 100) * (side === 'ask' ? 1.08 : 1);
          const bases = snap.bases.map(b => ({
            siteId:b.siteId,
            lines:b.lines.map(l => ({building:l.building, events:productionEvents(l,now,horizon,since), deadlines:lineDeadlines(l,scheduleLine(l,now,since),now)})),
            scheduled:forecastBase(b,now,since,{horizon,constrained:false}),
            constrained:forecastBase(b,now,since,{horizon,constrained:true})
          }));
          return {now,bases,balance:operatingBalance(snap,now,price),
            order:orderEconomics({outputs:[{ticker:'GRN',amount:4}],inputs:[{ticker:'H2O',amount:1}],
              margin:260,net:200,perHour:260/12,netPerHour:200/12,workerCycleHours:12,workerHour:5},3)};
        }""")
        assert numeric["bases"] and numeric["bases"][0]["lines"], "baseline priva di linee"
        (OUT / f"numeric-{viewport['id']}.json").write_text(json.dumps(numeric, indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
        for case in viewport["cases"]:
            view = case["view"]
            name = viewport["id"] + "-" + case["id"]
            nav(page, view)
            for step in case["steps"]:
                target = page.locator(step["selector"]).first
                expect(target).to_be_visible()
                if step["action"] == "fill":
                    target.fill(step["value"])
                elif step["action"] == "click":
                    target.click()
                elif step["action"] == "open-details":
                    if target.get_attribute("open") is None:
                        target.locator(":scope > summary").click()
                else:
                    raise ValueError(step["action"])
            # Match interaction/compositor state, not just DOM and wall clock.
            # The desktop sticky header uses backdrop-filter; settle layout and pointer
            # after navigation. Do not mask pixels or tolerate differences.
            page.mouse.move(1, height - 1)
            page.evaluate("""async()=>{
              document.activeElement?.blur();
              window.scrollTo({top:0,left:0,behavior:'instant'});
              await document.fonts.ready;
              await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            }""")
            page.wait_for_timeout(150)
            save_state(page, OUT / f"{name}.render.json")
            page.screenshot(path=str(OUT / f"{name}.png"), full_page=True, animations="disabled")
            # Deliberate CSS regression, in memory only, never in reference images.
            if args.negative and name == CONFIG["negativeCase"]:
                negative = OUT / "negative"
                negative.mkdir(exist_ok=True)
                selector = CONFIG.get("negativeSelector", "#exchange")
                target = page.locator(selector)
                expect(target).to_have_count(1)
                expect(target).to_be_visible()
                style = page.add_style_tag(content=selector + " { background: #ff00ff !important; border: 3px solid #00ff00 !important; }")
                page.wait_for_timeout(150)
                save_state(page, negative / f"{name}.render.json")
                page.screenshot(path=str(negative / f"{name}.png"), full_page=True, animations="disabled")
                style.evaluate("(el) => el.remove()")
                page.wait_for_timeout(150)
        assert not errors, errors
        ctx.close()
    browser.close()
server.shutdown()
print(f"Evidenze M106/N91 in {OUT}")
