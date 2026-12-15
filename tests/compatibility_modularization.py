"""M85: real v63 -> current PWA update, same origin/storage, no real FIO.
Usage: python3 tests/compatibility_modularization.py /path/to/checkout-v63
The legacy suite remains intact.
"""
import http.server
import json
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import fixtures

roots = {"current": str(Path(sys.argv[1]).resolve()), "offline": False}
CURRENT = str(Path(fixtures.ROOT).resolve())
CLOCK = "2026-11-18T21:30:00+01:00"

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=roots["current"], **kwargs)
    def log_message(self, *args):
        pass
    def do_GET(self):
        if roots["offline"]:
            self.close_connection = True
            return
        super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://localhost:{server.server_port}/index.html"

def handle(route):
    path = urlparse(route.request.url).path
    auth = route.request.headers.get("authorization")
    if path == "/building/allbuildings":
        st, data = 200, [{"Ticker": b, "Pioneers": 100, "Settlers": 0, "Technicians": 0,
                         "Engineers": 0, "Scientists": 0} for b in ("FRM", "FP", "RIG")]
    else:
        st, data = fixtures.route(path, auth)
    route.fulfill(status=st, headers={"content-type":"application/json",
        "access-control-allow-origin":"*"}, body=json.dumps(data) if data is not None else "")

with sync_playwright() as pw:
    browser = pw.chromium.launch(**fixtures.LAUNCH)
    ctx = browser.new_context(service_workers="allow", locale="it-IT", timezone_id="Europe/Rome",
                              viewport={"width":390, "height":844})
    ctx.route("https://rest.fnar.net/**", handle)
    ctx.route("https://api.github.com/**", lambda route: route.fulfill(status=200,
        content_type="application/json", body=json.dumps({"name":"Verdant Horizons v63"})))
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.set_fixed_time(CLOCK)
    page.goto(url)
    page.wait_for_function("document.getElementById('appVersion').textContent.endsWith('v63')")
    page.wait_for_function("document.getElementById('status').className==='success' && !document.getElementById('update').classList.contains('busy')")
    page.wait_for_function("localStorage.getItem('verdant-horizons-building-cache-v48') !== null")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    assert page.evaluate("async()=> (await caches.keys()).includes('verdant-horizons-v63')")
    page.click('.tabbar [data-nav="moreView"]')
    page.click('#moreView [data-nav="profilesView"]')
    page.fill("#profileFioUser","tester")
    page.fill("#fioSessionKey",fixtures.KEY)
    page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    before = page.evaluate("""async()=>{
      const {activeProfile, commitProfiles, backupData, KEYS} = await import('./js/store.js');
      const p=activeProfile(); p.watch=['RAT']; p.inventory={reserves:[{siteId:'',ticker:'RAT',amount:3},{siteId:'s1',ticker:'RAT',amount:0}],
        plans:[{id:'p1',siteId:'s1',storeId:'a',shipId:'ship',direction:'load',ticker:'RAT',amount:1,at:Date.now()+3600000,snapshot:'old-token'}]};
      commitProfiles();
      const backup=backupData({});
      return {backup, keys:Object.values(KEYS), planner:JSON.parse(localStorage.getItem(KEYS.planner)),
        market:localStorage.getItem(KEYS.marketCache), recipe:localStorage.getItem(KEYS.recipeCache),
        building:localStorage.getItem(KEYS.buildingCache)};
    }""")
    assert before["planner"]["profiles"][0]["fioSnapshot"]["bases"]
    assert before["market"] and before["recipe"] and before["building"]
    assert fixtures.KEY not in json.dumps(before)
    # Same server and origin, now serving the next revision.
    roots["current"] = CURRENT
    page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()}")
    page.wait_for_function("""async()=>{const keys=await caches.keys();
      return keys.includes('verdant-horizons-v'+%d) && !keys.includes('verdant-horizons-v63')}""" % fixtures.CUR)
    # Cache creation/deletion precedes clients.claim(); wait for the actual new controller.
    page.wait_for_function("""async()=>{
      const worker=navigator.serviceWorker.controller;
      if(!worker || worker.state!=='activated') return false;
      const ch=new MessageChannel();
      return await new Promise(resolve=>{
        const timeout=setTimeout(()=>{ch.port1.close();resolve(false)},500);
        ch.port1.onmessage=e=>{clearTimeout(timeout);ch.port1.close();resolve(e.data==='verdant-horizons-v'+%d)};
        worker.postMessage('verdant-cache-version',[ch.port2]);
      });
    }""" % fixtures.CUR)
    page.reload()
    page.wait_for_function("document.getElementById('appVersion').textContent.endsWith('v%d')" % fixtures.CUR)
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    after = page.evaluate("""async(before)=>{
      const {activeProfile, parseBackup, KEYS} = await import('./js/store.js');
      const {recipes, market}=await import('./js/state.js');
      const {hasFioSession}=await import('./js/fio.js');
      const p=activeProfile(), old=parseBackup(before.backup);
      const older=parseBackup({format:'verdant-horizons-backup',version:28,profiles:[{name:'Old',planet:'P',watch:['RAT']}],activeProfile:'Old',dashboard:{}});
      return {keys:Object.values(KEYS), planner:JSON.parse(localStorage.getItem(KEYS.planner)),
        market:localStorage.getItem(KEYS.marketCache),recipe:localStorage.getItem(KEYS.recipeCache),building:localStorage.getItem(KEYS.buildingCache),
        old:old.profiles[0],older:older.profiles[0],session:hasFioSession(),recipeCount:recipes.list.length,priceCount:market.all.length};
    }""",before)
    for key in ("keys","planner","market","recipe","building"):
        assert after[key] == before[key], key
    assert after["recipeCount"] > 0 and after["priceCount"] > 0
    assert not after["session"]
    assert "fioSnapshot" not in after["old"]
    assert after["old"]["inventory"]["reserves"] == before["planner"]["profiles"][0]["inventory"]["reserves"]
    assert after["old"]["inventory"]["plans"][0]["snapshot"] is None
    assert after["older"]["inventory"] == {"reserves":[],"plans":[]}
    # Force network failure, including localhost, not just navigator.onLine.
    roots["offline"] = True
    ctx.set_offline(True)
    failed_requests = []
    page.on("requestfailed", lambda req: failed_requests.append((req.url, req.failure)))
    page.reload(wait_until="domcontentloaded")
    try:
        page.wait_for_function("document.getElementById('appVersion').textContent.endsWith('v%d')" % fixtures.CUR)
    except Exception:
        print("Offline diagnostics:", {"errors": errors, "failed_requests": failed_requests,
            "version": page.locator("#appVersion").text_content(timeout=1000),
            "caches": page.evaluate("async()=>await caches.keys()")}, flush=True)
        raise
    page.wait_for_function("""async()=>{const {activeProfile}=await import('./js/store.js');
      const {market,recipes}=await import('./js/state.js');
      return activeProfile()?.watch?.includes('RAT') && market.all.length>0 && recipes.list.length>0;}""")
    assert not errors, errors
    ctx.close()
    browser.close()
server.shutdown()
print("OK M85: aggiornamento PWA v63, cache, profili, backup v63/v28, chiave non persistita e riavvio offline")
