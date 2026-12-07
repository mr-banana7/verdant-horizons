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
    p[2]["Orders"].append({"ProductionLineOrderId":"x","StandardRecipeName":"FP:?","Inputs":[],"Outputs":[],"DurationMs":None})  # unreadable
    p[2]["Orders"].append(fixtures.order("FP:1xBEA-1xGRN-1xDW=>10xRAT",[("BEA",1)],[("RAT",10)],6))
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
    def cards():
        pg.click('.tabbar [data-nav="dashboardView"]'); pg.click('.tabbar [data-nav="plannerView"]'); pg.wait_for_timeout(300)
        return {c.query_selector("strong").inner_text(): c for c in pg.query_selector_all("#fioQueues .queue-line")}
    c=cards()
    check("subito dopo la lettura: niente stime", not pg.query_selector("#fioQueues .queue-order.sim") and not pg.query_selector("#fioQueues .queue-order.done"))
    check("ordine illeggibile segnalato", "⚠ 1 ordine di FIO non leggibile" in c["FP · Promitor"].inner_text(), c["FP · Promitor"].inner_text())
    # 2 hours later, no new FIO data
    pg.clock.set_fixed_time("2026-11-18T23:30:00+01:00"); c=cards()
    frm=c["FRM · Promitor"].inner_text()
    check("FRM: GRN finito (stima)", "✓ Finiti (stima): 4 GRN alle 22:12" in frm, frm)
    fp=c["FP · Promitor"].inner_text()
    check("FP: RAT finito alle 22:00, il successivo in corso", "✓ Finiti (stima): 10 RAT alle 22:00" in fp and "▹ 10 RAT · iniziato 22:00 (stima)" in fp, fp)
    # recurring: RIG 40 H2O ends 00:30, 4 h cycle
    pg.clock.set_fixed_time("2026-11-19T02:00:00+01:00"); c=cards()
    rig=c["RIG · Promitor"].inner_text()
    check("RIG ricorrente: ripartito da solo", "✓ Finiti (stima): 40 H2O alle 00:30" in rig and "▹ 40 H2O · ↻ · iniziato 00:30 (stima), fine 04:30" in rig, rig)
    pg.clock.set_fixed_time("2026-11-18T23:30:00+01:00"); c=cards()
    pg.screenshot(path="/tmp/q45sim.png", full_page=True)
    b.close()
for n,ok,i in res: print("OK  " if ok else "FAIL", n, "" if ok else i)
print("errori pagina:", errors)
