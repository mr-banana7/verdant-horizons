import functools, http.server, json, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=fixtures.SITE))
threading.Thread(target=server.serve_forever,daemon=True).start()
def route(r):
    path=urlparse(r.request.url).path
    status,data=fixtures.route(path,r.request.headers.get("authorization"))
    if path=="/storage/tester" and status==200: data[0]["StorageItems"][0]["MaterialAmount"]=0
    r.fulfill(status=status,headers={"content-type":"application/json","access-control-allow-origin":"*"},body=json.dumps(data) if data is not None else "")
with sync_playwright() as pw:
    browser=pw.chromium.launch(**fixtures.LAUNCH)
    page=browser.new_page(viewport={"width":320,"height":844},service_workers="block")
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("https://rest.fnar.net/**",route)
    page.route("https://api.github.com/**",lambda r:r.fulfill(status=200,content_type="application/json",body=json.dumps({"name":f"Verdant Horizons v{fixtures.CUR}"})))
    page.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    page.wait_for_function("document.getElementById('status').className==='success' && !document.getElementById('update').classList.contains('busy')")
    def nav(view):
        if view in ("profilesView","homeSettingsView","bilancioView","structuresView","warehousesView","shipsView","notifyView","fxView"):
            page.click('.tabbar [data-nav="moreView"]');page.click(f'#moreView [data-nav="{view}"]')
        else: page.click(f'.tabbar [data-nav="{view}"]')
    expect(page.locator("#headerCompany")).to_be_visible()
    expect(page.locator("#exchange")).not_to_be_visible()
    expect(page.locator("#homeFioRefresh")).to_be_visible()
    nav("profilesView")
    page.fill("#profileFioUser","tester");page.fill("#fioSessionKey",fixtures.KEY);page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    nav("dashboardView")
    expect(page.locator("#headerCompany")).to_have_value("Test Corp")
    for view,button,exchange in [("plannerView","fioQueuesRefresh",False),("marketsView","update",True),("productionView","contextBothRefresh",True),("bilancioView","contextBothRefresh",True),("warehousesView","warehouseRefresh",True),("shipsView","shipsFioRefresh",False),("structuresView","contextBothRefresh",True)]:
        nav(view)
        expect(page.locator("#"+button)).to_be_visible()
        assert page.locator("#exchange").is_visible()==exchange
        assert page.locator("#exchangeBar .refresh-button:visible").count()==1
    nav("moreView")
    expect(page.locator("#exchange")).not_to_be_visible()
    assert page.locator("#exchangeBar .refresh-button:visible").count()==0
    print("OK M88: intestazioni contestuali e selettore azienda")
    # M88/N94: title text and controls must fit, including back + exchange + refresh.
    # No overflow hiding: measure the actual text fragments, controls, header and document.
    def check_header(view):
        result=page.evaluate("""view=>{
          const header=document.querySelector('#exchangeBar'), title=document.querySelector('#vhActiveSection');
          const h=header.getBoundingClientRect(), t=title.getBoundingClientRect();
          const range=document.createRange(); range.selectNodeContents(title);
          const rects=[...range.getClientRects()];
          const visible=[...header.querySelectorAll('.app-bar-row > *, .header-company:not([hidden]) > *, .freshness:not([hidden])')].filter(e=>e.getClientRects().length);
          const failures=[];
          if(title.textContent!==document.getElementById(view).dataset.title||!rects.length)failures.push('titolo');
          if(h.left < -1 || h.right > innerWidth+1 || header.scrollWidth>header.clientWidth+1)failures.push('header overflow');
          if(rects.some(r=>r.left<t.left-1||r.right>t.right+1||r.top<t.top-1||r.bottom>t.bottom+1)||title.scrollWidth>title.clientWidth+1||title.scrollHeight>title.clientHeight+1)failures.push('titolo troncato');
          for(const e of visible){const r=e.getBoundingClientRect();if(r.left<h.left-1||r.right>h.right+1)failures.push(e.id||e.tagName);}
          const controls=visible.filter(e=>e.matches('button,select'));
          for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
            const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)failures.push('controlli sovrapposti');
          }
          if(document.documentElement.scrollWidth>innerWidth+1)failures.push('overflow pagina '+document.documentElement.scrollWidth);
          return failures;
        }""",view)
        assert not result,(view,page.viewport_size,result)
    for width in (320,390,1280):
        page.set_viewport_size({"width":width,"height":844 if width<1280 else 900})
        for view in ("dashboardView","marketsView","productionView","plannerView","moreView","bilancioView","warehousesView","shipsView","structuresView","profilesView","homeSettingsView","notifyView","fxView"):
            nav(view);check_header(view)
        # Materiale is reached from Mercati; open a real ticker.
        nav("marketsView")
        page.locator('#marketsView [data-material]:visible').first.click()
        expect(page.locator("#materialView")).to_be_visible()
        check_header("materialView")
    page.set_viewport_size({"width":320,"height":844})
    print("OK M88 responsive: titoli completi, controlli non sovrapposti e nessun overflow a 320/390/1280 px")
    nav("homeSettingsView")
    for key in ("Idle","Production","Workers"):expect(page.locator(f"#home{key}Hours")).to_have_value("24")
    before=page.evaluate("Object.entries(localStorage).filter(([k])=>k.includes('notify'))")
    page.fill("#homeIdleHours","12.5");page.fill("#homeProductionHours","0");page.click("#homeSettingsSave")
    page.select_option("#homeSettingsBase","s1")
    expect(page.locator("#homeSettingsInherit")).to_be_checked()
    page.uncheck("#homeSettingsInherit");page.fill("#homeWorkersHours","6");page.uncheck("#homeLuxury");page.click("#homeSettingsSave")
    page.reload();nav("homeSettingsView")
    expect(page.locator("#homeIdleHours")).to_have_value("12.5")
    expect(page.locator("#homeProductionHours")).to_have_value("0")
    page.select_option("#homeSettingsBase","s1")
    expect(page.locator("#homeWorkersHours")).to_have_value("6")
    expect(page.locator("#homeLuxury")).not_to_be_checked()
    assert page.evaluate("""async()=>{const {backupData,parseBackup}=await import('./js/store.js');const b=parseBackup(backupData({}));return b.profiles[0].homePreferences.bases[0].settings.workers.hours===6;}""")
    page.click("#homeSettingsReset")
    expect(page.locator("#homeSettingsInherit")).to_be_checked()
    expect(page.locator("#homeWorkersHours")).to_have_value("24")
    assert page.evaluate("Object.entries(localStorage).filter(([k])=>k.includes('notify'))")==before
    print("OK M70: anticipi indipendenti, override, reset, backup, persistenza e notifiche intatte")
    nav("dashboardView")
    expect(page.locator("#homeQueues")).to_contain_text("Promitor")
    assert page.locator("#homeBuildings,#homeWatch,#homeInventory,#homeQueues [data-deadline]").count()==0
    expect(page.locator("#homeQueues")).to_contain_text("Dati incompleti")
    assert not errors, errors
    print("OK M69: Home solo operativa, dati incerti espliciti e niente preferiti")
    nav("homeSettingsView");page.select_option("#homeSettingsBase","");page.click("#homeSettingsReset");nav("dashboardView")
    home=page.locator('#homeQueues [data-operational="production"][data-ticker="H2O"]').first
    expect(home).to_be_visible()
    at=home.get_attribute("data-at")
    site=home.get_attribute("data-base")
    home.click();expect(page.locator("#plannerView")).to_be_visible()
    warning=page.locator(f'#fioQueues [data-warning-ticker="H2O"][data-warning-at="{at}"][data-warning-base="{site}"]').first
    expect(warning).to_be_visible();warning.locator("summary").click()
    expect(warning).to_contain_text("Disponibili nello scenario: 0")
    expect(page.locator("#fioQueues .queue-group-title").first).to_have_text("Attivi")
    assert page.locator("#queueInventory").count()==0
    assert not errors,errors
    print("OK M89: avviso di linea con ticker/base/tempo identici alla Home, dettaglio e ordini separati")
    # A shortage at -3h, a producer finishes at -1h, another start at +1h.
    # Both views must remove the obsolete card yet retain a later shortage
    # on the very same line when the replenishment is insufficient.
    await_js="""async (amount)=>{
      const {activeProfile}=await import('./js/store.js'),{renderQueues}=await import('./js/queues.js');
      const p=activeProfile(), now=Date.now(), H=3600000, anchor=now-3*H;
      if(!window.__n94Snapshot)window.__n94Snapshot=p.fioSnapshot;
      if(amount===null){p.fioSnapshot=window.__n94Snapshot;delete window.__n94Snapshot;renderQueues();return;}
      const order={recipe:'FRM',durationMs:4*H,recurring:false,recurringKnown:true,halted:false,inputs:[{ticker:'H2O',amount:2}],outputs:[{ticker:'GRN',amount:4}]};
      const l={building:'FRM',capacity:1,capacityKnown:true,efficiency:1,seenAt:anchor,ordersKnown:true,fioOrders:2,orders:[order,{...order,durationMs:H}]};
      const supply={...l,building:'RIG',fioOrders:1,orders:[{...order,inputs:[],outputs:[{ticker:'H2O',amount}],started:anchor-H,completion:now-H,durationMs:3*H}]};
      p.fioSnapshot={syncedAt:new Date(anchor).toISOString(),productionStatus:200,productionComplete:true,bases:[{planet:'N94',siteId:'n94',lines:[l,supply],stocks:{H2O:0},stocksKnown:true,stocksObservationComplete:true,stores:[{id:'s',siteVerified:true,seenAt:anchor}],workers:null}]};
      renderQueues();
    }"""
    try:
        page.evaluate(await_js,3)
        nav("dashboardView")
        expect(page.locator('#homeQueues [data-operational="production"][data-ticker="H2O"]')).to_have_count(0)
        expect(page.locator("#homeQueues")).to_contain_text("Carenze stimate precedenti")
        nav("plannerView")
        expect(page.locator('#fioQueues [data-warning-ticker="H2O"]')).to_have_count(0)
        expect(page.locator("#fioQueuesMeta")).to_contain_text("Carenze stimate precedenti")
        page.evaluate(await_js,1)
        nav("dashboardView")
        later=page.locator('#homeQueues [data-operational="production"][data-ticker="H2O"]')
        expect(later).to_have_count(1)
        at=later.get_attribute("data-at")
        assert int(at)==page.evaluate("Date.now()+3600000")
        expect(later).to_contain_text("1 mancanti")
        later.click()
        code=page.locator(f'#fioQueues [data-warning-ticker="H2O"][data-warning-at="{at}"]')
        expect(code).to_have_count(1)
        code.locator("summary").click()
        expect(code).to_contain_text("Disponibili nello scenario: 1")
        expect(code).to_contain_text("necessari agli avvii simultanei: 2")
    finally:
        page.evaluate(await_js,None)
    assert not errors,errors
    print("OK M69/M89 N94: deficit storico non riciclato, deficit futuro condiviso e incertezza conservata")
    nav("moreView")
    groups=page.locator("#moreView .more-grid")
    expect(groups).to_have_count(2)
    assert groups.evaluate_all("els=>els.every(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===2)")
    assert page.locator("#moreView .more-item").evaluate_all("els=>els.every(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1)")
    print("OK M101: menu per ambito in due colonne, strumenti e aggiornamento")
    assert page.locator('[data-nav="planningView"]').count()==0
    assert page.locator("#planningView").count()==1
    assert not page.locator("#planningView").is_visible()
    page.evaluate("async()=>{const {showView}=await import('./js/nav.js');showView('planningView');}")
    expect(page.locator("#planningView")).to_be_visible()
    expect(page.locator("#dashProfile")).to_be_visible()
    print("OK M105: accesso ordinario sospeso, vista e scenario conservati")
    nav("warehousesView")
    expect(page.locator("#vhActiveSection")).to_have_text("Inventari")
    expect(page.locator(".inventory-tabs button")).to_have_count(4)
    for key,panel in [("needs","inventoryNeedsPanel"),("reserves","warehouseReservesPanel"),("plans","warehousePlansPanel"),("stock","inventoryStockPanel")]:
        page.click(f'[data-inventory-tab="{key}"]');expect(page.locator("#"+panel)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.select_option("#warehouseType","rent");expect(page.locator("#warehouseLoads")).to_contain_text("non verificati")
    page.select_option("#warehouseType","all");expect(page.locator("#warehouseItems")).to_be_visible()
    assert not errors,errors
    print("OK M90/M91: quattro schede, perimetri distinti, affitto non verificato e responsive")
    page.click('[data-inventory-tab="needs"]')
    page.select_option("#warehouseBase","s1")
    expect(page.locator("#warehouseNeeds")).to_contain_text("Spazio potenzialmente liberabile")
    page.fill("#shoppingProduction","7");page.fill("#shoppingWorkers","10")
    page.select_option("#shoppingStock","none");page.click("#shoppingCalculate")
    expect(page.locator("#shoppingResult")).to_contain_text("produzione 7 gg, lavoratori 10 gg")
    expect(page.locator("#shoppingResult")).to_contain_text("Proposta di carico")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert not errors,errors
    print("OK M81/N85 M92: spazio liberabile, orizzonti distinti, scenario e lista copiabile")
    browser.close()
server.shutdown()
