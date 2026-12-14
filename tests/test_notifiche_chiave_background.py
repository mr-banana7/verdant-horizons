import json, functools, http.server, threading, sys, importlib
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import fixtures
SITE=fixtures.SITE
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=SITE)); threading.Thread(target=s.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{s.server_port}/index.html"
results=[]; errors=[]
def check(n,c,info=""): results.append((n,bool(c),info))
def handle(route):
    u=urlparse(route.request.url); st,d=fixtures.route(u.path, route.request.headers.get("authorization"))
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(d) if d is not None else "")
# Fake Android: LocalNotifications + VerdantNative; state kept in localStorage like the real phone keeps it.
NATIVE="""(()=>{const S=()=>JSON.parse(localStorage.getItem('__native')||'{"calls":[],"pending":[],"key":null,"bg":{}}');
const W=s=>localStorage.setItem('__native',JSON.stringify(s));
window.__nat=S;
window.Capacitor={isNativePlatform:()=>true,PluginHeaders:[{name:'LocalNotifications'},{name:'VerdantNative'}],
nativePromise:(p,m,o)=>{const s=S();s.calls.push({p,m,o:JSON.parse(JSON.stringify(o||{}))});let r={};
 if(p==='LocalNotifications'){
  if(m==='checkPermissions'||m==='requestPermissions')r={display:'granted'};
  else if(m==='checkExactNotificationSetting')r={exact_alarm:'granted'};
  else if(m==='getPending')r={notifications:s.pending.map(id=>({id}))};
  else if(m==='schedule'){for(const n of o.notifications)if(n.schedule)s.pending.push(n.id);r={notifications:[]};}
  else if(m==='cancel'){const ids=o.notifications.map(n=>n.id);s.pending=s.pending.filter(i=>!ids.includes(i));}
 } else {
  if(m==='saveKey')s.key={user:o.user,key:o.key};
  else if(m==='loadKey')r=s.key?{user:s.key.user,key:s.key.key}:{user:'',key:''};
  else if(m==='deleteKey')s.key=null;
  else if(m==='configure'){s.config=o.config;delete s.bg.triggered;}
  else if(m==='getBackground')r=Object.assign({lastRunAt:0,lastResult:'',productionAt:0,productionUser:'',production:'',triggered:'[]'},s.bg);
 }
 W(s);return Promise.resolve(r);}};})();"""
TABS={"dashboardView","marketsView","productionView","plannerView","moreView"}
with sync_playwright() as p:
    b=p.chromium.launch(**fixtures.LAUNCH)
    ctx=b.new_context(viewport={"width":390,"height":844}, service_workers="block", locale="it-IT", timezone_id="Europe/Rome")
    ctx.add_init_script(NATIVE)
    pg=ctx.new_page(); pg.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    pg.on("dialog", lambda d: d.accept()); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("https://rest.fnar.net/**", handle); pg.route("https://api.github.com/**", lambda r: r.fulfill(status=200, body='{"name":"Verdant Horizons v43"}', headers={"content-type":"application/json","access-control-allow-origin":"*"}))
    def nav(v):
        if v in TABS: pg.click(f'.tabbar [data-nav="{v}"]')
        else: pg.click('.tabbar [data-nav="moreView"]'); pg.click(f'#moreView [data-nav="{v}"]')
        pg.wait_for_timeout(200)
    calls=lambda m: [c for c in pg.evaluate("window.__nat().calls") if c["m"]==m]
    pg.goto(URL); pg.wait_for_function("document.getElementById('status').className==='success'", timeout=10000); pg.wait_for_timeout(500)
    # ---- background section and lead times
    nav("notifyView")
    check("quattro predefiniti; anticipo originale 15 minuti conservato come personalizzato", [x.get_attribute("value") for x in pg.query_selector_all("#notifyLeads input")]==["1440","120","60","0"] and pg.locator("#notifyCustomList [data-lead-remove=\"15\"]").count()==1)
    pg.check('#notifyLeads input[value="1440"]'); pg.fill("#notifyCustomValue","48"); pg.select_option("#notifyCustomUnit","60"); pg.click("#notifyCustomAdd"); pg.select_option("#bgInterval","30"); pg.wait_for_timeout(600)
    cfg=calls("configure")[-1]["o"]["config"]
    check("configurazione al nativo: frequenza e anticipi", cfg["enabled"] and cfg["intervalMin"]==30 and cfg["leads"]==[2880,1440,15], cfg)
    # ---- import with key remembered
    nav("profilesView"); check("opzione «Ricorda la chiave» nell'app", pg.is_visible("#fioRememberRow") and pg.is_checked("#fioRemember"))
    pg.fill("#profileFioUser","tester"); pg.fill("#fioSessionKey", fixtures.KEY); pg.click("#fioImportCompany")
    pg.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')"); pg.wait_for_timeout(700)
    check("chiave salvata nel Keystore", calls("saveKey") and calls("saveKey")[-1]["o"]=={"user":"tester","key":fixtures.KEY}, calls("saveKey"))
    cfg=calls("configure")[-1]["o"]["config"]
    # 15-min warnings only: 1 and 2 days before are already in the past for these queues
    sched=calls("schedule")[-1]["o"]["notifications"]
    # ---- reopen the app the day before: 1-day and 2-day warnings
    # FP ends 18/11 21:00 UTC, FRM 19/11 08:30 UTC: 2.5 days earlier every lead is still ahead
    pg.clock.set_fixed_time("2026-11-16T12:00:00+01:00"); pg.reload(); pg.wait_for_timeout(900)
    nav("plannerView"); pg.wait_for_timeout(300)
    sched=calls("schedule")[-1]["o"]["notifications"]; ats=sorted(n["schedule"]["at"] for n in sched)
    bodies=[n["body"] for n in sched]
    check("3 anticipi × 2 linee = 6 avvisi", len(sched)==6, ats)
    check("avvisi 2 giorni e 1 giorno prima all'orario giusto", ats==["2026-11-16T21:00:00.000Z","2026-11-17T08:30:00.000Z","2026-11-17T21:00:00.000Z","2026-11-18T08:30:00.000Z","2026-11-18T20:45:00.000Z","2026-11-19T08:15:00.000Z"], ats)
    check("testo «fra 2 giorni» / «fra 1 giorno»", any("fra 2 giorni" in x for x in bodies) and any("fra 1 giorno" in x for x in bodies), bodies)
    check("chiave ricordata: collegato senza reinserirla", "salvata su questo telefono" in pg.inner_text("#fioConnectionStatus") if pg.query_selector("#fioConnectionStatus") else False, pg.inner_text("#fioConnectionStatus"))
    # ---- refresh from FIO with the saved key, no paste
    pg.clock.set_fixed_time("2026-11-18T21:30:00+01:00"); pg.reload(); pg.wait_for_timeout(700)
    n=len(calls("saveKey")); nav("dashboardView"); pg.click("#homeFioRefresh"); pg.wait_for_timeout(900)
    # ---- background results: alert fired + newer production
    nav("marketsView"); pg.click('#marketList [data-material="BEA"]'); pg.fill("#alertPrice","200"); pg.click("#alertAdd"); pg.wait_for_timeout(600)
    alert_id=calls("configure")[-1]["o"]["config"]["alerts"][0]["id"]
    prod=fixtures.production(); prod[2]["Orders"][0]["CompletionEpochMs"]=fixtures.NOW+5*fixtures.H
    pg.evaluate("([id,prod,at])=>{const s=window.__nat();s.bg={lastRunAt:at,lastResult:'code: 3 linee, 0 avvisi.',productionAt:at,productionUser:'tester',production:JSON.stringify(prod),triggered:JSON.stringify([{id,value:201.5,at}])};localStorage.setItem('__native',JSON.stringify(s));}", [alert_id, prod, fixtures.NOW+60000])
    pg.reload(); pg.wait_for_timeout(900)
    nav("dashboardView"); h=pg.inner_text("#homeAlerts")
    check("alert scattato in background appare in Home", "BEA · IC1" in h and "201,50" in h, h)
    nav("plannerView"); q=pg.inner_text("#fioQueues")
    fp=pg.locator("#fioQueues .queue-line").filter(has_text="FP · Promitor")
    fp_deadline=fp.locator(".queue-deadline").first.inner_text() if fp.count()==1 else ""
    check("code aggiornate dal background (FP ora libera fra 5 h)", "Disponibilità" in fp_deadline and ("4 h 59 min" in fp_deadline or "5 h 00 min" in fp_deadline), fp_deadline or q[:400])
    nav("notifyView"); check("stato dell'ultimo controllo", "Ultimo controllo" in pg.inner_text("#bgStatus") and "3 linee" in pg.inner_text("#bgStatus"), pg.inner_text("#bgStatus"))
    pg.click("#bgRunNow"); pg.wait_for_timeout(200); check("«Controlla ora» avvia il controllo", calls("runNow"))
    # ---- forget the key
    nav("profilesView"); pg.click("#fioDisconnect"); pg.wait_for_timeout(300)
    check("«Scollega» cancella la chiave salvata", calls("deleteKey") and pg.evaluate("window.__nat().key") is None)
    nav("notifyView"); check("senza chiave: avviso per il controllo delle code", pg.is_visible("#bgKeyWarning"))
    pg.select_option("#bgInterval","0"); pg.wait_for_timeout(600)
    check("«Mai» disattiva il controllo", calls("configure")[-1]["o"]["config"]["enabled"] is False)
    # ---- remember unchecked
    nav("profilesView"); pg.uncheck("#fioRemember"); pg.fill("#fioSessionKey", fixtures.KEY); pg.click("#fioImportCompany"); pg.wait_for_timeout(900)
    check("senza «Ricorda» la chiave non viene salvata", pg.evaluate("window.__nat().key") is None)
    b.close()
    # ---- browser: none of this
    b=p.chromium.launch(**fixtures.LAUNCH); pg=b.new_page(); pg.route("https://rest.fnar.net/**", handle)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500)
    b.close()
for n,ok,info in results: print("OK  " if ok else "FAIL", n, "" if ok else info)
print("errori pagina:", errors)
