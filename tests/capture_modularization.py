"""M83: riproduce evidenze numeriche e visive per il ciclo tecnico, senza dati reali.
Non appartiene al glob test_*.py: i 77 controlli originali restano immutati.
Uso: python3 tests/capture_modularization.py (stesso ambiente della suite).
"""
import functools
import http.server
import json
import threading
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

OUT = Path("modularization-evidence")
OUT.mkdir(exist_ok=True)
CLOCK = "2026-11-18T21:30:00+01:00"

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
    else:
        page.click(f'.tabbar [data-nav="{view}"]')
    expect(page.locator("#" + view)).to_be_visible()

with sync_playwright() as p:
    # Only evidence capture: fix the raster/compositor path for both revisions.
    # Default browser regression tests and application CSS stay unchanged.
    launch = dict(fixtures.LAUNCH)
    launch["args"] = [*launch.get("args", []), "--disable-gpu",
                      "--disable-gpu-compositing", "--disable-lcd-text",
                      "--disable-skia-runtime-opts"]
    browser = p.chromium.launch(**launch)
    for width, height in ((320, 844), (1280, 900)):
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
        (OUT / f"numeric-{width}.json").write_text(json.dumps(numeric, indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
        for view in ("dashboardView", "marketsView", "productionView", "plannerView", "bilancioView", "warehousesView"):
            nav(page, view)
            if view == "productionView":
                page.fill("#prodSearch", "GRN")
                row = page.locator("#prodResults .recipe-row").first
                expect(row).to_be_visible()
                if row.get_attribute("open") is None:
                    row.locator(":scope > summary").click()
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
            page.screenshot(path=str(OUT / f"{width}-{view}.png"), full_page=True, animations="disabled")
        assert not errors, errors
        ctx.close()
    browser.close()
server.shutdown()
print("Evidenze M83: 12 PNG e 2 JSON")
