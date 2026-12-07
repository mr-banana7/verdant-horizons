import json, functools, http.server, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import fixtures
SITE=fixtures.SITE
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=SITE)); threading.Thread(target=s.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{s.server_port}/index.html"
results=[]; errors=[]; api=[]; downloads=[]
release={"status":200,"name":f"Verdant Horizons v{fixtures.NEXT}"}
def check(n,c,info=""): results.append((n,bool(c),info))
def fio(route):
    u=urlparse(route.request.url); st,d=fixtures.route(u.path, route.request.headers.get("authorization"))
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(d) if d is not None else "")
def gh_api(route):
    api.append(route.request.url)
    route.fulfill(status=release["status"], headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps({"name":release["name"],"tag_name":"apk"}))
def gh(route):
    downloads.append(route.request.url); route.fulfill(status=204)  # like Capacitor: link opened outside, app stays
NATIVE="window.Capacitor={isNativePlatform:()=>true,PluginHeaders:[{name:'LocalNotifications'}],nativePromise:(p,m)=>Promise.resolve(m==='checkPermissions'?{display:'granted'}:m==='checkExactNotificationSetting'?{exact_alarm:'granted'}:m==='getPending'?{notifications:[]}:{})}"
with sync_playwright() as p:
    b=p.chromium.launch(**fixtures.LAUNCH)
    def page(init=None):
        ctx=b.new_context(viewport={"width":390,"height":844}, service_workers="block", locale="it-IT")
        if init: ctx.add_init_script(init)
        pg=ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("https://rest.fnar.net/**", fio); pg.route("https://api.github.com/**", gh_api); pg.route("https://github.com/**", gh)
        pg.goto(URL); pg.wait_for_timeout(700); return pg
    def altro(pg): pg.click('.tabbar [data-nav="moreView"]'); pg.wait_for_timeout(150)
    # --- app, newer release available
    pg=page(NATIVE)
    pg.click("#updateDownload"); pg.wait_for_timeout(300)
    altro(pg)
    n=len(downloads); pg.click("#vhRefreshApp"); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(500)
    # --- app, already up to date
    release["name"]=f"Verdant Horizons v{fixtures.CUR}"; pg=page(NATIVE)
    altro(pg)
    n=len(downloads); calls=len(api); pg.click("#vhRefreshApp"); pg.wait_for_timeout(400)
    # a new version is published a minute later: the button finds it at once and downloads it
    release["name"]=f"Verdant Horizons v{fixtures.NEXT}"; n=len(downloads); pg.click("#vhRefreshApp"); pg.wait_for_timeout(400)
    check("nuova versione appena pubblicata: trovata e scaricata subito", len(downloads)==n+1 and pg.inner_text("#updateTitle")=="Scarica l'aggiornamento", (len(downloads)-n, pg.inner_text("#updateTitle")))
    release["name"]=f"Verdant Horizons v{fixtures.CUR}"; pg.evaluate("localStorage.removeItem('verdant-horizons-updates-v42')"); pg.reload(); pg.wait_for_timeout(500); altro(pg)
    release["status"]=500; pg.click("#vhRefreshApp"); pg.wait_for_timeout(400)
    check("GitHub non risponde: messaggio chiaro", "Controllo non riuscito" in pg.inner_text("#updateStatus"), pg.inner_text("#updateStatus"))
    # --- browser
    release.update(status=200, name=f"Verdant Horizons v{fixtures.NEXT}"); api.clear(); pg=page()
    check("browser: nessun controllo né avviso", not api and not pg.is_visible("#updateBanner"))
    altro(pg)
    with pg.expect_navigation(): pg.click("#vhRefreshApp")
    b.close()
for n,ok,info in results: print("OK  " if ok else "FAIL", n, "" if ok else info)
print("errori pagina:", errors)
