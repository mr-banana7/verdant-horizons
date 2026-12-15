import json, functools, http.server, threading, sys, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import fixtures
SITE=fixtures.SITE
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=SITE)); threading.Thread(target=s.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{s.server_port}/index.html"
hang=set(); results=[]; errors=[]
def check(n,c,info=""): results.append((n,bool(c),info))
def handle(route):
    u=urlparse(route.request.url)
    if u.path in hang: return  # never answers, like a stuck mobile connection
    st,d=fixtures.route(u.path, route.request.headers.get("authorization"))
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(d) if d is not None else "")
with sync_playwright() as p:
    b=p.chromium.launch(**fixtures.LAUNCH)
    pg=b.new_page(viewport={"width":390,"height":844}); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("https://rest.fnar.net/**", handle)
    # 1) a secondary list never answers
    hang.add("/exchange/station")
    pg.goto(URL); time.sleep(12); pg.wait_for_timeout(100)
    st=pg.evaluate("({dis:document.getElementById('update').disabled, txt:document.getElementById('update').textContent, fr:document.getElementById('freshness').textContent, n:document.querySelectorAll('#marketList .market-row').length})")
    pg.click('.tabbar [data-nav="marketsView"]') # M88: refresh mercato solo nelle viste pertinenti
    # 2) the main price list never answers: the user can cancel and retry
    hang.clear(); hang.add("/exchange/all")
    pg.click("#update"); pg.wait_for_timeout(300)
    st=pg.evaluate("({dis:document.getElementById('update').disabled, txt:document.getElementById('update').textContent})")
    check("download appeso: pulsante cliccabile per annullare", not st["dis"] and "Annulla" in st["txt"], st)
    pg.click("#update"); pg.wait_for_timeout(300)
    st=pg.evaluate("({dis:document.getElementById('update').disabled, txt:document.getElementById('update').textContent, fr:document.getElementById('freshness').textContent})")
    hang.clear(); pg.click("#update"); pg.wait_for_timeout(800)
    # 3) main list stuck and nobody cancels: gives up by itself
    hang.add("/exchange/all"); pg.click("#update"); time.sleep(31.5)
    st=pg.evaluate("({txt:document.getElementById('update').textContent, fr:document.getElementById('freshness').textContent})")
    b.close()
for n,ok,info in results: print("OK  " if ok else "FAIL", n, "" if ok else info)
print("errori pagina:", errors)
