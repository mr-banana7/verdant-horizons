import json, functools, http.server, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import fixtures
SITE=fixtures.SITE
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=SITE)); threading.Thread(target=s.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{s.server_port}/index.html"
res=[]; errors=[]
def check(n,c,i=""): res.append((n,bool(c),i))
orig=fixtures.production
def prod():
    p=orig()
    p[0]["Timestamp"]="2026-11-18T12:10:00.123"      # FRM: 8 h 20 min before NOW, no "Z" like FIO
    p[1]["Timestamp"]="2026-11-18T20:25:00Z"         # RIG: 5 min before
    p[2]["Timestamp"]="garbage"                      # FP: unreadable -> nothing shown
    return p
fixtures.production=prod
def handle(route):
    u=urlparse(route.request.url); st,d=fixtures.route(u.path, route.request.headers.get("authorization"))
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(d) if d is not None else "")
with sync_playwright() as p:
    b=p.chromium.launch(**fixtures.LAUNCH)
    pg=b.new_context(viewport={"width":390,"height":844}, service_workers="block", locale="it-IT", timezone_id="Europe/Rome").new_page()
    pg.clock.set_fixed_time("2026-11-18T21:30:00+01:00"); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("https://rest.fnar.net/**", handle); pg.goto(URL); pg.wait_for_timeout(500)
    pg.click('.tabbar [data-nav="moreView"]'); pg.click('#moreView [data-nav="profilesView"]')
    pg.fill("#profileFioUser","tester"); pg.fill("#fioSessionKey", fixtures.KEY); pg.click("#fioImportCompany")
    pg.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')"); pg.wait_for_timeout(400)
    pg.click('.tabbar [data-nav="plannerView"]'); pg.wait_for_timeout(300)
    cards={c.query_selector("strong").inner_text(): c for c in pg.query_selector_all("#fioQueues .queue-line")}
    frm=cards["FRM · Promitor"]; rig=cards["RIG · Promitor"]; fp=cards["FP · Promitor"]
    check("FRM: ora vista da FIO, in arancione perché vecchia", frm.query_selector(".queue-seen.old") and "FIO ha visto questa linea 13:10 (8 h 20 min fa) con 3 ordini. Gli ordini aggiunti dopo" in frm.inner_text(), frm.inner_text())
    check("FP: timestamp illeggibile, niente riga", not fp.query_selector(".queue-seen"))
    meta=pg.inner_text("#fioQueuesMeta")
    t=frm.inner_text(); check("in corso ordinati per fine (GRN prima di BEA)", t.index("4 GRN") < t.index("12 BEA"), t)
    pg.screenshot(path="/tmp/q45.png"); b.close()
for n,ok,i in res: print("OK  " if ok else "FAIL", n, "" if ok else i)
print("errori pagina:", errors)
