import json, functools, http.server, threading, sys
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
extra={"n":0}
orig=fixtures.production
def prod():
    p=orig()
    for k in range(extra["n"]): p[2]["Orders"].append(fixtures.order("FP:1xBEA-1xGRN-1xDW=>10xRAT",[("BEA",1)],[("RAT",10)],6))
    return p
fixtures.production=prod
def handle(route):
    u=urlparse(route.request.url); st,d=fixtures.route(u.path, route.request.headers.get("authorization"))
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(d) if d is not None else "")
with sync_playwright() as p:
    b=p.chromium.launch(**fixtures.LAUNCH)
    ctx=b.new_context(viewport={"width":390,"height":844}, service_workers="block", locale="it-IT", timezone_id="Europe/Rome")
    pg=ctx.new_page(); pg.clock.set_fixed_time("2026-11-18T21:30:00+01:00"); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("https://rest.fnar.net/**", handle)
    pg.goto(URL); pg.wait_for_timeout(500)
    def imp():
        pg.click('.tabbar [data-nav="moreView"]'); pg.click('#moreView [data-nav="profilesView"]')
        pg.fill("#profileFioUser","tester"); pg.fill("#fioSessionKey", fixtures.KEY); pg.click("#fioImportCompany")
        pg.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')"); pg.wait_for_timeout(400)
        pg.click('.tabbar [data-nav="plannerView"]'); pg.wait_for_timeout(300)
        return pg.inner_text("#fioQueues")
    q=imp()
    check("ordine in coda elencato con partenza e fine", "⋯ 4 GRN · parte 22:12, fine gio 10:12" in q, q)
    extra["n"]=10; q=imp()
    check("molti ordini: 8 righe + «e altri»", q.count("⋯ 10 RAT")==8 and "… e altri 2" in q, q)
    pg.screenshot(path="/tmp/q44.png", full_page=False)
    b.close()
for n,ok,i in res: print("OK  " if ok else "FAIL", n, "" if ok else i)
print("errori pagina:", errors)
