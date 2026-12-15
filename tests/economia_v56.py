"""Economic regression tests for v56; actual app, synthetic FIO, no game access."""
import json, functools, http.server, threading, math
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=fixtures.SITE))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/index.html"
extras = {"MCG":200,"MFK":250,"AL":100,"OVE":40,"PWO":20,"COF":30,"EXO":45,"PT":35,"REP":25,"KOM":55}
fixtures.MATS.extend((t,t) for t in extras)
fixtures.BASE.update(extras)
orig_recipes = fixtures.recipes
def recipes():
    return orig_recipes()+[{"BuildingTicker":b,"RecipeName":t,"Inputs":[{"Ticker":"H2O","Amount":2}],"Outputs":[{"Ticker":t,"Amount":10}],"TimeMs":6*fixtures.H} for b,t in [("BMP","MCG"),("PPF","MFK"),("MCA","AL")]]
fixtures.recipes = recipes
def staff(b,p,s):
    return {"Ticker":b,"Pioneers":p,"Settlers":s,"Technicians":0,"Engineers":0,"Scientists":0}
def need(t,a,e,pop):
    return {"MaterialTicker":t,"UnitsPerInterval":a*pop/100,"UnitsPerOneHundred":a,"Essential":e,"Satisfaction":1}
def worker(type,pop,items):
    return {"WorkforceTypeName":type,"Population":pop,"Satisfaction":1,"WorkforceNeeds":[need(t,a,e,pop) for t,a,e in items]}
P=[("DW",4,True),("RAT",4,True),("OVE",.5,True),("PWO",.2,False),("COF",.5,False)]
S=[("DW",5,True),("RAT",6,True),("EXO",.5,True),("PT",.5,True),("REP",.1,False),("KOM",.1,False)]
def prod(s,b,c,e,t,orders=None):
    if orders is None:
        orders=[fixtures.order(b+":"+t,[("H2O",2)],[(t,10)],6)]
    return {"SiteId":s,"PlanetName":s,"Type":b,"Capacity":c,"Efficiency":e,"Orders":orders}
sites=[{"SiteId":"s1","PlanetName":"s1","Buildings":[{"BuildingTicker":"BMP"}]},
       {"SiteId":"s2","PlanetName":"s2","Buildings":[{"BuildingTicker":"BMP"}]*3+[{"BuildingTicker":"PPF"},{"BuildingTicker":"MCA"}]}]
workforces=[{"SiteId":"s1","PlanetName":"s1","Workforces":[worker("PIONEER",100,P)]},
            {"SiteId":"s2","PlanetName":"s2","Workforces":[worker("PIONEER",320,P),worker("SETTLER",130,S)]}]
production=[prod("s1","BMP",1,1,"MCG"),prod("s2","BMP",3,2,"MCG"),prod("s2","PPF",1,0,"MFK"),prod("s2","MCA",1,None,"AL")]
def item(t, a, w, v):
    return {"MaterialTicker": t, "MaterialAmount": a, "MaterialWeight": w, "MaterialVolume": v}
def store(id, addr, type, weight, wc, volume, vc, items):
    return {"StorageId": id, "AddressableId": addr, "Type": type, "WeightLoad": weight, "WeightCapacity": wc, "VolumeLoad": volume, "VolumeCapacity": vc, "StorageItems": items, "Timestamp": "2026-11-18T20:00:00Z"}
ships = [{"Registration":"AVI-07ND9","StoreId":"c9","StlFuelStoreId":"s9","FtlFuelStoreId":"f9","Condition":1,"Location":"Promitor"},
         {"Registration":"AVI-07ND8","StoreId":"c8","StlFuelStoreId":"s8","FtlFuelStoreId":"f8","Condition":1,"Location":"Promitor"}]
stores = [fixtures.storage()[0],
          store("c9","9","SHIP_STORE",495.09,500,281.39,500,[item("AL",2,1,1)]),
          store("s9","9","STL_FUEL_STORE",40.92,90,40.92,90,[item("SF",682,.06,.06)]),
          store("f9","9","FTL_FUEL_STORE",15,15,3,3,[item("FF",300,0.05000000074505806,0.009999999776482582)]),
          store("c8","8","SHIP_STORE",309.8,500,154.24,500,[]),
          store("s8","8","STL_FUEL_STORE",78.06,90,78.06,90,[item("SF",1301,.06,.06)]),
          store("f8","8","FTL_FUEL_STORE",15,15,3,3,[item("FF",300,0.05000000074505806,0.009999999776482582)])]

storage=[{"StorageId":s,"AddressableId":s,"Name":s,"Type":"STORE","StorageItems":[{"MaterialTicker":"RAT","MaterialAmount":162},{"MaterialTicker":"DW","MaterialAmount":2}]} for s in ["s1","s2"]]
def handle(route):
    path=urlparse(route.request.url).path
    auth=route.request.headers.get("authorization")
    if path=="/building/allbuildings": st,data=200,[staff("BMP",100,0),staff("PPF",0,100),staff("MCA",20,30)]
    elif auth==fixtures.KEY and path=="/sites/tester": st,data=200,sites
    elif auth==fixtures.KEY and path=="/storage/tester": st,data=200,storage+stores[1:]
    elif auth==fixtures.KEY and path=="/production/tester": st,data=200,production
    elif auth==fixtures.KEY and path=="/workforce/tester": st,data=200,workforces
    elif auth==fixtures.KEY and path=="/ship/ships/tester": st,data=200,ships
    elif auth==fixtures.KEY and path=="/ship/flights/tester": st,data=200,[]
    else: st,data=fixtures.route(path,auth)
    route.fulfill(status=st,headers={"content-type":"application/json","access-control-allow-origin":"*"},body=json.dumps(data) if data is not None else "")

def num(s):
    return float(s.replace(".","").replace(",","."))

with sync_playwright() as p:
    browser=p.chromium.launch(**fixtures.LAUNCH)
    ctx=browser.new_context(viewport={"width":390,"height":844},service_workers="block",locale="it-IT",timezone_id="Europe/Rome")
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    page.route("https://rest.fnar.net/**",handle)
    page.goto(URL)
    page.wait_for_function("document.getElementById('status').className === 'success'")
    page.wait_for_function("Array.from(document.querySelectorAll('#prodBuilding option')).some(o => o.value === 'BMP')")
    def nav(v):
        # M105: no ordinary navigation; retained manual scenarios are exercised directly.
        if v=="planningView":
            assert page.locator('[data-nav="planningView"]').count()==0
            page.evaluate("async()=>{const {showView}=await import('./js/nav.js');showView('planningView');}")
            return
        if v in ("profilesView","bilancioView","shipsView"):
            page.click('.tabbar [data-nav="moreView"]')
            page.click(f'#moreView [data-nav="{v}"]')
        else: page.click(f'.tabbar [data-nav="{v}"]')
    nav("profilesView")
    page.fill("#profileFioUser","tester")
    page.fill("#fioSessionKey",fixtures.KEY)
    page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    def open_recipe(t):
        nav("productionView")
        page.fill("#prodSearch",t)
        row=page.locator("#prodResults .recipe-row").first
        if row.get_attribute("open") is None: row.locator(":scope > summary").click()
        return row
    def balance_values():
        nav("bilancioView")
        return page.locator("#dashAuto .dash-auto-stats > div > strong").all_text_contents()
    def sim_text(row):
        return row.locator("[data-worker-sim]")
    def toggle(row,t,selected):
        row.locator(f'input[data-need="{t}"]').set_checked(selected)
        expect(row).to_have_attribute("open","")
    def gross(row):
        return num(row.locator("[data-worker-gross] strong").nth(1).inner_text())
    def net(row):
        return num(row.locator("[data-worker-net] strong").nth(1).inner_text())
    def approx(a,b,t=.03): assert abs(a-b)<t,(a,b)
    initial_balance=balance_values()
    # M56 mobile rendering as well as numerical checks below.
    page.set_viewport_size({"width":320,"height":844})
    # M69 intentionally replaces ordinary Home deadlines with operational warnings.
    nav("dashboardView")
    expect(page.locator("#homeQueues")).to_be_visible()
    assert page.locator("#homeQueues [data-deadline]").count()==0
    assert page.locator("#homeQueues .operational-warning").evaluate_all("(els)=>els.every(e=>e.getBoundingClientRect().right<=window.innerWidth+1)")
    for view,sel in [("plannerView","#fioQueues [data-deadline]")]:
        nav(view)
        deadlines=page.locator(sel)
        assert deadlines.count()>0
        assert any("completamento" in txt.lower() for txt in deadlines.all_text_contents())
        assert deadlines.evaluate_all("(els)=>els.every(e=>e.getBoundingClientRect().right<=window.innerWidth+1)")
    page.set_viewport_size({"width":390,"height":844})
    row=open_recipe("MCG")
    expect(page.locator("#prodMode")).to_have_value("fio")
    expect(sim_text(row)).to_contain_text("175,00%")
    expect(row.locator("[data-need]")).to_have_count(0)
    full_gross=page.evaluate("async () => { const {price}=await import('./js/state.js'); return 10*price('MCG','bid')-2*price('H2O','ask'); }")
    approx(gross(row),full_gross*1.75/6)
    expect(row.locator(".recipe-needs")).to_contain_text("non consumo effettivo")
    # M59 in the actual FIO view: a need at 0% cannot be treated as zero cost.
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); const n=activeProfile().fioSnapshot.bases[1].workers.types.find(t=>t.type==='PIONEER').needs.find(n=>n.ticker==='DW'); n.satisfaction={status:'valido',value:0}; renderProduction(true); }""")
    expect(row.locator("[data-worker-net]")).to_contain_text("soddisfazione non piena")
    expect(sim_text(row)).to_contain_text("Subtotale parziale")
    expect(row.locator(".recipe-needs")).to_contain_text("non pienamente soddisfatto")
    assert balance_values()!=initial_balance
    expect(page.locator("#dashAuto")).to_contain_text("Subtotale parziale")
    row=open_recipe("MCG")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); activeProfile().fioSnapshot.bases[1].workers.types.find(t=>t.type==='PIONEER').needs.find(n=>n.ticker==='DW').satisfaction={status:'valido',value:1}; renderProduction(true); }""")
    assert balance_values()==initial_balance
    # M60 order multiplication uses the existing scenario control and keeps the open recipe.
    row=open_recipe("MCG")
    page.set_viewport_size({"width":320,"height":844})
    table=row.locator(".prod-margin-table")
    expect(table).to_be_visible()
    assert table.evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==3
    assert row.locator(".prod-margin-table,.prod-parts,.recipe-card").evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    order=row.locator("[data-order-economics]")
    order.locator("summary").click()
    expect(order.locator("[data-order-cycles]")).to_be_visible()
    order.locator("[data-order-cycles]").fill("3")
    order.locator("[data-order-cycles]").press("Tab")
    expect(order).to_have_attribute("open","")
    expect(order.locator("[data-order-output]")).to_have_text("30 MCG")
    expect(page.locator("#prodCycles")).to_have_value("3")
    order.locator("[data-order-cycles]").fill("1")
    order.locator("[data-order-cycles]").press("Tab")
    expect(order.locator("[data-order-output]")).to_have_text("10 MCG")
    row.locator("[data-prod-assumptions] summary").click()
    expect(row.locator("[data-worker-sim]")).to_be_visible()
    page.fill("#prodSearch","")
    page.select_option("#prodBuilding","BMP")
    expect(page.locator("#prodResults .recipe-section")).to_have_count(1)
    assert page.locator("#prodResults .recipe-row").count()>0
    page.select_option("#prodBuilding","")
    row=open_recipe("MCG")
    page.set_viewport_size({"width":390,"height":844})
    print("OK M72: tabella mobile, moltiplicatore locale, ipotesi e lista non duplicata")
    approx(num(row.locator("[data-gross-day]").inner_text()),gross(row)*24,.15)
    approx(num(row.locator("[data-net-day]").inner_text()),net(row)*24,.15)
    approx(num(row.locator("[data-gross-unit]").inner_text()),full_gross/10)
    order=row.locator("[data-order-economics]")
    if order.get_attribute("open") is None: order.locator("summary").click()
    expect(order.locator("[data-order-net]")).to_be_visible()
    one=num(row.locator("[data-order-net]").inner_text())
    page.locator("#prodCycles").evaluate("(e)=>{e.value='3';e.dispatchEvent(new Event('input',{bubbles:true}));}")
    expect(row).to_have_attribute("open","")
    expect(row.locator("[data-order-output]")).to_have_text("30 MCG")
    approx(num(row.locator("[data-order-hours]").inner_text()),18/1.75)
    approx(num(row.locator("[data-order-net]").inner_text()),3*one,.05)
    page.locator("#prodCycles").evaluate("(e)=>{e.value='1';e.dispatchEvent(new Event('input',{bubbles:true}));}")
    assert balance_values()==initial_balance
    print("OK M60: rendimento, unità e ordine x3; Bilancio invariato")
    print("OK M45/M41: FIO ponderato 1+3 edifici, nessuna riapplicazione bonus")
    row=open_recipe("MFK")
    expect(sim_text(row)).to_contain_text("Produzione ferma")
    approx(gross(row),0)
    assert net(row)<0
    expect(row.locator("[data-worker-net] strong").first).to_have_text("—")
    row=open_recipe("AL")
    expect(sim_text(row)).to_contain_text("Efficienza non determinabile")
    expect(row.locator("[data-worker-gross] strong").nth(1)).to_have_text("—")
    print("OK M43: 0%, efficienza assente e costi a linee ferme")
    row=open_recipe("MCG")
    # Old cost-selection preferences are intentionally NOT reinterpreted as actual supply.
    page.evaluate("async () => { const {KEYS}=await import('./js/store.js'); const p=JSON.parse(localStorage.getItem(KEYS.prefs)||'{}'); p.workerNeeds={DW:false,COF:true}; localStorage.setItem(KEYS.prefs,JSON.stringify(p)); }")
    page.select_option("#prodMode","simulation")
    expect(row.locator('input[data-need="DW"]')).to_be_checked()
    expect(row.locator('input[data-need="COF"]')).not_to_be_checked()
    expect(row).to_have_attribute("open","")
    expect(row.locator(".worker-legend > span")).to_have_count(5)
    expect(row.locator("input[data-need]")).to_have_count(5)
    for width in (320,390,540):
        page.set_viewport_size({"width":width,"height":844})
        grid=row.locator(".need-grid")
        assert grid.evaluate("(e)=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==2
        boxes=row.locator(".need-option").evaluate_all("(els)=>els.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})")
        assert len(boxes)==5 and abs(boxes[0][1]-boxes[1][1])<1 and boxes[2][1]>boxes[0][1] and abs(boxes[2][1]-boxes[3][1])<1
        assert all(abs(b[2]-boxes[0][2])<1 and b[3]>=44 for b in boxes)
        assert row.locator("input[data-need]").evaluate_all("(els)=>els.every(e=>e.getBoundingClientRect().width>=18 && e.getBoundingClientRect().height>=18 && !e.disabled && getComputedStyle(e).visibility==='visible')")
    page.set_viewport_size({"width":390,"height":844})
    detail=row.locator(".recipe-needs details")
    detail.locator("summary").click()
    toggle(row,"COF",True)
    expect(row.locator('input[data-need="COF"]')).to_be_checked()
    expect(detail).to_have_attribute("open","")
    toggle(row,"COF",False)
    expect(row.locator('input[data-need="COF"]')).not_to_be_checked()
    expect(detail).to_have_attribute("open","")
    print("OK v57 UI: griglia 2 colonne a 320/390/540px, spunte native e dettaglio aperto")
    expect(row.locator('input[data-need="EXO"]')).to_have_count(0)
    expect(page.locator("#prodNeeds")).to_have_count(0)
    expect(sim_text(row)).to_contain_text("79,44%")
    approx(gross(row),full_gross*(143/180)/6)
    toggle(row,"COF",True)
    toggle(row,"PWO",True)
    expect(sim_text(row)).to_contain_text("100,00%")
    approx(gross(row),full_gross/6)
    print("OK M41: essenziali 79,44%, tutti 100%, costo e durata ricalcolati")
    # M53: with both categories supplied, MFK ranks ahead of MCG; excluding EXO reverses it.
    page.fill("#prodSearch","H2O")
    page.select_option("#prodSort","marginHour")
    group=page.locator("#prodResults .recipe-section").nth(1)
    mcg=group.locator(".recipe-row").filter(has_text="BMP 10 MCG")
    mfk=group.locator(".recipe-row").filter(has_text="PPF 10 MFK")
    expect(mcg).to_have_count(1)
    expect(mfk).to_have_count(1)
    mfk.locator(":scope > summary").click()
    mfk.locator(".recipe-needs details summary").click()
    def positions():
        return group.locator(".recipe-row > summary").all_text_contents()
    def before(a,b):
        values=positions()
        return next(i for i,v in enumerate(values) if a in v)<next(i for i,v in enumerate(values) if b in v)
    assert before("PPF","BMP"),positions()
    toggle(mfk,"EXO",False)
    assert before("BMP","PPF"),positions()
    expect(mfk.locator(".recipe-needs details")).to_have_attribute("open","")
    expect(page.locator("#prodSearch")).to_have_value("H2O")
    expect(page.locator("#prodSort")).to_have_value("marginHour")
    toggle(mfk,"EXO",True)
    assert before("PPF","BMP"),positions()
    assert balance_values()==initial_balance
    row=open_recipe("MCG")
    print("OK M53: inversione reale classifica, filtri, ricetta/dettaglio aperti e Bilancio invariato")
    toggle(row,"DW",False)
    expect(sim_text(row)).to_contain_text("essenziali esclusi: DW")
    assert 0<gross(row)<full_gross/6
    toggle(row,"RAT",False)
    toggle(row,"OVE",False)
    expect(sim_text(row)).to_contain_text("categoria ferma")
    approx(gross(row),0)
    assert net(row)<0
    toggle(row,"COF",False)
    toggle(row,"PWO",False)
    approx(net(row),0)
    print("OK M41: essenziali parziali, solo lusso e nessun bene; nessun ricavo impossibile")
    assert balance_values()==initial_balance
    row=open_recipe("MFK")
    expect(row.locator('input[data-need="OVE"]')).to_have_count(0)
    expect(row.locator('input[data-need="EXO"]')).to_have_count(1)
    expect(row.locator('input[data-need="DW"]')).not_to_be_checked()
    toggle(row,"EXO",False)
    row=open_recipe("MCG")
    expect(row.locator('input[data-need="DW"]')).not_to_be_checked()
    expect(row.locator('input[data-need="EXO"]')).to_have_count(0)
    for t in ("DW","RAT","OVE","PWO","COF"): toggle(row,t,True)
    row=open_recipe("MCA")
    expect(row.locator('input[data-need="OVE"]')).to_have_count(1)
    expect(row.locator('input[data-need="EXO"]')).not_to_be_checked()
    dw=row.locator(".need-option").filter(has=page.locator('input[data-need="DW"]'))
    expect(dw.locator(".worker-dots")).to_have_attribute("aria-label","Pionieri, Coloni")
    expect(dw.locator(".worker-dot")).to_have_count(2)
    expect(sim_text(row)).to_contain_text("Coloni")
    mixed_factor=(20+30*(143/360))/50
    expect(sim_text(row)).to_contain_text("63,83%")
    mixed_gross=page.evaluate("async () => { const {price}=await import('./js/state.js'); return 10*price('AL','bid')-2*price('H2O','ask'); }")
    approx(gross(row),mixed_gross*mixed_factor/6)
    print("OK M25/M44: mono/misto, bisogni della seconda base, scelta invisibile conservata; fattore misto verificato")
    page.reload()
    row=open_recipe("MCG")
    expect(page.locator("#prodMode")).to_have_value("simulation")
    expect(row.locator('input[data-need="COF"]')).to_be_checked()
    row=open_recipe("MCA")
    expect(row.locator('input[data-need="EXO"]')).not_to_be_checked()
    assert balance_values()==initial_balance
    print("OK M25/M41: preferenze persistenti e Bilancio FIO invariato")
    row=open_recipe("MCG")
    # Exercise incomplete/conflicting definitions in the actual production view.
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); const n=activeProfile().fioSnapshot.bases[1].workers.types.find(t=>t.type==='PIONEER').needs.find(n=>n.ticker==='DW'); n.per100=999; renderProduction(true); }""")
    expect(sim_text(row)).to_contain_text("Efficienza non determinabile")
    expect(row.locator("[data-worker-net]")).to_contain_text("consumo FIO non disponibile per DW")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); activeProfile().fioSnapshot.bases[1].workers.types.find(t=>t.type==='PIONEER').needs.find(n=>n.ticker==='DW').per100=4; renderProduction(true); }""")
    print("OK M44: conflitto tra fabbisogni per 100 esplicito, non sommato")
    page.select_option("#prodMode","fio")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); activeProfile().fioSnapshot.bases[0].lines.find(l=>l.building==='BMP').efficiency=0; renderProduction(true); }""")
    expect(sim_text(row)).to_contain_text("150,00%")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); activeProfile().fioSnapshot.bases[0].lines.find(l=>l.building==='BMP').efficiency=null; renderProduction(true); }""")
    expect(sim_text(row)).to_contain_text("Efficienza non determinabile")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const {renderProduction}=await import('./js/production.js'); activeProfile().fioSnapshot.bases[0].lines.find(l=>l.building==='BMP').efficiency=1; renderProduction(true); }""")
    page.select_option("#prodMode","simulation")
    print("OK M45: zero ponderato, valore assente non sostituito")
    row=open_recipe("MCG")
    page.evaluate("async () => { const {market,emit}=await import('./js/state.js'); market.current.find(p=>p.ticker==='COF').ask=null; emit('market'); }")
    row=open_recipe("MCG")
    expect(row.locator("[data-worker-net]")).to_contain_text("manca il prezzo di COF")
    print("OK M41/M47: prezzo mancante esplicito")
    # M50 diagnostic: the selected line is copied in full, without the API key.
    nav("profilesView")
    page.locator("details.info").filter(has_text="Diagnostica: copia una risposta grezza di FIO").locator("summary").click()
    page.select_option("#fioRawRoute","production")
    page.fill("#fioRawLine","2")
    page.fill("#fioSessionKey",fixtures.KEY)
    page.click("#fioCopyRaw")
    expect(page.locator("#fioRawOut")).to_be_visible()
    copied=page.locator("#fioRawOut").input_value()
    assert json.loads(copied)==[production[1]] and fixtures.KEY not in copied
    print("OK M50: diagnostica linea selezionata integra e senza chiave")
    # Pure calculations imported from the real served JS modules, exercised in Chromium.
    results=page.evaluate("""async () => {
      const {lineLedger,projectLine,autoBalance,workersCost,estimateWorkerType,regimeLine,operatingBalance}=await import('./js/ledger.js');
      const {buildSnapshot,workerSupply,productionEvents,simulateLine,scheduleLine,stockWarnings,forecastBase,workforceNeedStatus,workforceObservationHtml,lineDeadlines,deadlineText}=await import('./js/queues.js');
      const H=3600000, now=100*H;
      const o=(h,recurring,started=null,completion=null,recipe='R',ticker='RAT')=>({recipe,started,completion,recurring,recurringKnown:recurring!==null,durationMs:h*H,outputs:[{ticker,amount:1}],inputs:[]});
      const line=(orders,capacity=1,seenAt=now,efficiency=1)=>({building:'FRM',capacity,capacityKnown:true,seenAt,efficiency,orders,ordersKnown:true,fioOrders:orders.length});
      const price=t=>t==='MISSING'?null:10;
      const val=l=>lineLedger(l,now,price);
      const eq=(actual,expected,name)=>{if(actual!==expected)throw Error(name+': '+actual+' != '+expected);};
      const mixed=projectLine(line([o(6,true),o(2,false,null,null,'U')]),now);
      eq(mixed.done.filter(x=>x.order.recipe==='U').length,1,'mixed once');
      eq(val(line([o(6,true)])).orders,4,'recurring');
      eq(val(line([o(6,true),o(6,true)],2)).orders,8,'parallel');
      eq(val(line([o(6,true,now-H,now+5*H),o(6,true)])).orders,4,'active pending pair');
      eq(val(line([o(1,false,now-2*H,now-H),o(1,false),o(1,false,now-H/2,now+H/2)])).orders,2,'finished excluded');
      eq(val(line([o(1,false)],1,now-2*H)).orders,0,'estimated finished');
      eq(val(line([o(1,null)])).partial,true,'unknown recurrence');
      eq(val(line([o(1,false)],1,now,0)).revenue,0,'zero efficiency');
      eq(val(line([])).revenue,0,'idle');
      eq(val({...line([]),efficiency:null,capacityKnown:false}).revenue,0,'known idle despite missing efficiency');
      eq(val({...line([]),fioOrders:1,efficiency:null}).revenue,null,'unreadable order not zero');
      eq(val(line([o(1,false,null,null,'bad','MISSING')])).revenue,null,'all missing prices');
      const fullNeeds=(dw,rat=0)=>[{ticker:'DW',per100:dw,perInterval:dw,essential:true},{ticker:'RAT',per100:rat,perInterval:rat,essential:true},...['OVE','PWO','COF'].map(ticker=>({ticker,per100:0,perInterval:0,essential:ticker==='OVE'}))];
      const workers={types:[{type:'PIONEER',population:100,needs:fullNeeds(4).map(n=>({...n,satisfaction:{status:'valido',value:1}}))}]};
      const snap={productionStatus:200,productionComplete:true,bases:[{planet:'A',lines:[line([o(1,false)])],workers},{planet:'B',lines:[line([o(1,false,null,null,'bad','MISSING')])],workers:null}]};
      const b=autoBalance(snap,now,price,()=>true);
      eq(b.bases[0].net,-30,'complete base');
      eq(b.bases[1].net,null,'incomplete base');
      eq(b.total.net,null,'partial total');
      eq(b.total.revenue,10,'known subtotal');
      const idle=autoBalance({productionStatus:200,productionComplete:true,bases:[{planet:'A',lines:[],workers}]},now,price,()=>true);
      eq(idle.total.net,-40,'idle workers');
      eq(autoBalance({productionStatus:200,productionComplete:true,bases:[{planet:'A',lines:[],workers}]},now,price,()=>false).total.net,-40,'balance cannot accept simulation choice');
      const supply=workerSupply({stocksKnown:true,stocks:{RAT:162,DW:2},workers:{types:[{type:'PIONEER',population:100,needs:fullNeeds(4,22)}]},lines:[]},now);
      eq(supply[0].ticker,'DW','first shortage');
      eq(supply[0].runsOut,now,'phase unknown');
      eq(supply[1].runsOut,now+7*24*H,'earliest shortage after seven batches');
      eq(supply[1].autonomyDays,162/22,'average autonomy');
      const wf=(id,pop)=>({SiteId:id,PlanetName:'Same',Workforces:[{WorkforceTypeName:'PIONEER',Population:pop,WorkforceNeeds:[{MaterialTicker:'DW',UnitsPerInterval:pop*.04,UnitsPerOneHundred:4,Essential:true}]}]});
      const s=buildSnapshot([{siteId:'a',planet:'Same'},{siteId:'b',planet:'Same'}],{status:200,data:[]},{status:200,data:[]},{status:200,data:[wf('a',100),wf('b',300)]});
      eq(s.bases.length,2,'distinct sites');eq(s.bases[0].workers.types[0].population,100,'site A');eq(s.bases[1].workers.types[0].population,300,'site B');
      const duplicate=wf('a',100);duplicate.Workforces.push(wf('a',200).Workforces[0]);
      const d=buildSnapshot([{siteId:'a',planet:'Same'}],{status:200,data:[]},{status:200,data:[]},{status:200,data:[duplicate]});
      eq(d.bases[0].workers.types.length,1,'duplicate type not summed');eq(d.bases[0].workers.incomplete,true,'duplicate explicit');
      // M49: identical shared events and a concrete shortage at the shared second start.
      const recurringOrder={...o(6,true),inputs:[{ticker:'DW',amount:3}]};
      const single={...o(12,false,null,null,'U'),inputs:[{ticker:'DW',amount:1}]};
      const m=line([recurringOrder,single],2);
      const events=productionEvents(m,now,now+24*H).items;
      eq(JSON.stringify(projectLine(m,now).done),JSON.stringify(simulateLine(m,now).filter(x=>x.end>now&&x.end<=now+24*H)),'same completion events');
      eq(JSON.stringify(scheduleLine(m,now).items),JSON.stringify(simulateLine(m,now)),'same schedule events');
      eq(events.filter(x=>x.order===single).length,1,'once only');
      const shortage=stockWarnings({stocksKnown:true,stocks:{DW:4},lines:[m],workers:null},now,now);
      eq(shortage[0].at,now+6*H,'shortage at same start');
      const a={...o(6,true,now-H,now+5*H),recurrenceIdentity:'A'};
      const copy={...o(6,true),recurrenceIdentity:'A'};
      eq(projectLine(line([a,copy]),now).ambiguous,false,'verified linkage fixture');
      const distinct={...copy,recurrenceIdentity:'B'};
      eq(projectLine(line([a,distinct],2),now).done.length,8,'distinct identical fixture');
      eq(projectLine(line([a,distinct],2),now).ambiguous,false,'distinct verified fixture');
      const unknownA={...a,recurrenceIdentity:null},unknownB={...copy,recurrenceIdentity:null};
      eq(projectLine(line([unknownA,unknownB],2),now).ambiguous,true,'no identity inference');
      const stopped=line([unknownA,unknownB],2,now,0);
      eq(val(stopped).revenue,null,'active zero uncertain');
      eq(simulateLine(stopped,now).filter(x=>!x.fio).length,0,'no new start at zero');
      eq(val(line([o(6,true,now-7*H,now-H)],1,now,0)).partial,true,'past estimated completion still uncertain at zero');
      // M51: HTTP 200 malformed vs valid empty vs missing Orders.
      const rawLine={SiteId:'a',Type:'FRM',Capacity:1,Efficiency:1};
      const snapFor=data=>buildSnapshot([{siteId:'a',planet:'A'}],{status:200,data:[]},{status:200,data},{status:200,data:[wf('a',100)]});
      const invalid=snapFor({unexpected:true});
      eq(invalid.productionComplete,false,'invalid HTTP 200');
      eq(autoBalance(invalid,now,price).total.revenue,null,'invalid not zero');
      eq(val(snapFor([rawLine]).bases[0].lines[0]).revenue,null,'Orders absent');
      eq(val(snapFor([{...rawLine,Orders:[]}]).bases[0].lines[0]).revenue,0,'Orders valid empty');
      const invalidNeeds={types:[{type:'PIONEER',population:100,needs:fullNeeds(4).slice(0,1)}]};
      const bad=autoBalance({productionStatus:200,productionComplete:true,bases:[{planet:'A',lines:[],workers:invalidNeeds},{planet:'B',lines:[],workers:invalidNeeds}]},now,price);
      eq(bad.total.net,null,'identical incomplete needs not complete');
      eq(bad.total.workers,null,'incomplete worker cost');
      const supplyFor=w=>workerSupply({stocksKnown:true,stocks:{DW:10},workers:w},now);
      eq(supplyFor(invalidNeeds),null,'unknown need autonomy');
      eq(supplyFor({types:[{type:'PIONEER',population:0,needs:[]}]}).length,0,'known population zero');
      eq(supplyFor({types:[{type:'PIONEER',population:100,needs:fullNeeds(0)}]}).length,0,'known demand zero');
      eq(supplyFor({types:[{type:'PIONEER',population:100,needs:[{...fullNeeds(4)[0],perInterval:null},...fullNeeds(4).slice(1)]}]}),null,'invalid demand');
      const long=val(line([o(30,true)]));
      eq(long.revenue,0,'30h no completion in 24h');eq(long.period,24*H,'24h horizon');
      eq(val(line([o(30,false)])).horizon,30*H,'finite 30h actual horizon');
      eq(val(line([o(6,false)])).period,24*H,'short finite normalized');
      eq(val(line([o(6,false)])).horizon,6*H,'short finite actual horizon');
      // M57: actual Katoa quantities, synthetic intermediate and missing satisfaction.
      const need=(ticker,per100,pop,essential,value)=>({MaterialTicker:ticker,UnitsPerOneHundred:per100,UnitsPerInterval:per100*pop/100,Essential:essential,Satisfaction:value});
      const katoP=[need('DW',4,400,true,1),need('RAT',4,400,true,1),need('OVE',.5,400,true,1),need('COF',.5,400,false,1),need('PWO',.2,400,false,1)];
      const katoS=[need('DW',5,100,true,1),need('RAT',6,100,true,1),need('EXO',.5,100,true,1),need('PT',.5,100,true,1),need('REP',.2,100,false,1),need('KOM',1,100,false,1)];
      const kato={SiteId:'k',PlanetName:'Katoa',Timestamp:'2026-12-12T10:22:09.002568Z',Workforces:[{WorkforceTypeName:'PIONEER',Population:400,Satisfaction:1,WorkforceNeeds:katoP},{WorkforceTypeName:'SETTLER',Population:100,Satisfaction:1,WorkforceNeeds:katoS},{WorkforceTypeName:'ENGINEER',Population:0,Required:0,Satisfaction:0,WorkforceNeeds:[]}]};
      const other={SiteId:'other',PlanetName:'Katoa',Workforces:[{WorkforceTypeName:'PIONEER',Population:100,Satisfaction:.5,WorkforceNeeds:[need('DW',4,100,true,0),need('RAT',4,100,true,.25),need('OVE',.5,100,true,undefined),need('PWO',.2,100,false,2)]}]};
      const ws=buildSnapshot([{siteId:'k',planet:'Katoa'},{siteId:'other',planet:'Katoa'}],{status:200,data:[]},{status:200,data:[]},{status:200,data:[kato,other]});
      const kt=ws.bases[0].workers.types, ot=ws.bases[1].workers.types[0];
      eq(kt[0].population,400,'Katoa pioneers');eq(kt[1].population,100,'Katoa settlers');
      eq(kt[0].satisfaction.value,1,'category full');eq(ot.satisfaction.value,.5,'category intermediate');
      eq(kt[0].needs[0].satisfaction.value,1,'same ticker other base');eq(ot.needs[0].satisfaction.value,0,'zero valid');
      eq(ot.needs[1].satisfaction.value,.25,'intermediate valid');eq(ot.needs[2].satisfaction.status,'assente','missing');eq(ot.needs[3].satisfaction.status,'invalido','invalid');
      eq(ws.bases[0].workers.seenAt,Date.parse(kato.Timestamp),'workforce observation timestamp');
      eq(new Set(kt.flatMap(t=>t.needs.map(n=>n.ticker))).size,9,'nine distinct needs');
      eq(kt[0].needs[1].perInterval+kt[1].needs[1].perInterval,22,'RAT 22');
      // M58: separate observed satisfaction and future risk, aggregate shared local demand.
      const local={...ws.bases[0],stocksKnown:true,stocksObservationComplete:true,stocks:{DW:0,RAT:22*5}};
      const localSupply=workerSupply(local,now);
      eq(workforceNeedStatus(kt[0].needs[0],localSupply,now).observed,'full','full even with no stock');
      eq(workforceNeedStatus(kt[0].needs[0],localSupply,now).risk,'risk','no stock risk');
      eq(workforceNeedStatus(kt[1].needs[1],localSupply,now).risk,'clear','shared RAT supply');
      const available=[{ticker:'DW',stock:100,runsOut:now+5*24*H},{ticker:'RAT',stock:100,runsOut:now+5*24*H}];
      eq(workforceNeedStatus(ot.needs[0],available,now).observed,'unmet','zero despite stock');
      eq(workforceNeedStatus(ot.needs[1],available,now).observed,'unmet','partial despite stock');
      eq(workforceNeedStatus(ot.needs[2],null,now).risk,'unknown','unknown risk');
      eq(workforceNeedStatus(ot.needs[2],null,now).observed,'unknown','unknown satisfaction');
      const stocksSnap=buildSnapshot([{siteId:'k',planet:'Katoa'},{siteId:'other',planet:'Katoa'}],{status:200,data:[{AddressableId:'k',Name:'Katoa',Type:'STORE',StorageItems:[{MaterialTicker:'DW',MaterialAmount:4}]},{AddressableId:'other',Name:'Katoa',Type:'STORE',StorageItems:[{MaterialTicker:'DW',MaterialAmount:100}]},{AddressableId:'ship',Name:'Katoa',Type:'SHIP_STORE',StorageItems:[{MaterialTicker:'DW',MaterialAmount:999}]}]},{status:200,data:[]},{status:200,data:[kato,other]});
      eq(stocksSnap.bases[0].stocks.DW,4,'local stock only');eq(stocksSnap.bases[1].stocks.DW,100,'other stock');
      eq(workforceObservationHtml(local,null,now,now).includes('scorte insufficienti'),true,'readable risk');
      eq(workforceObservationHtml(local,null,now,now).includes('Ingegneri'),false,'ignore zero population');
      eq(workforceObservationHtml({...local,stocksObservationComplete:false},null,now,now).includes('rischio scorte ignoto'),true,'malformed stock unknown');
      eq(workforceObservationHtml(local,null,Date.parse(kato.Timestamp)+7*H,now).includes('dato vecchio'),true,'old observation distinguished');
      const oldObservation={...local,workers:{types:[{...kt[0],satisfaction:undefined,needs:kt[0].needs.map(n=>({...n,satisfaction:undefined}))}]}};
      eq(workforceObservationHtml(oldObservation,null,now,now).includes('dato assente; reimporta FIO'),true,'old snapshot non destructive');
      eq(workforceObservationHtml(local,{ENGINEER:1},now,now).includes('personale richiesto assente'),true,'required zero population');
      // M59: shared cost assumption at 100%; no proportional or zero consumption inference.
      const kcost=workersCost(local,price);
      eq(kcost.cost,kcost.theoretical,'Katoa full theoretical retained');
      eq(kcost.cost,(21+22+2+2+.8+.5+.5+.2+1)*10,'Katoa full amount');
      const partialType={...kt[0],needs:kt[0].needs.map((n,i)=>({...n,satisfaction:i===0?{status:'valido',value:0}:i===1?{status:'valido',value:.5}:i===2?undefined:n.satisfaction}))};
      const partialBase={...local,workers:{types:[partialType,kt[1]]}};
      const pc=workersCost(partialBase,price);
      eq(pc.cost,null,'non-full worker cost unknown');eq(pc.theoretical,kcost.theoretical,'theory unchanged');
      eq(pc.uncertain.length,3,'zero partial missing all uncertain');
      eq(pc.subtotal,(2+.8+5+6+.5+.5+.2+1)*10,'only full needs in subtotal');
      const buildingEstimate=estimateWorkerType(partialType,n=>n.per100,price);
      eq(buildingEstimate.cost,null,'per building cost unknown');
      eq(buildingEstimate.theoretical,workersCost({...local,workers:{types:[kt[0]]}},price).theoretical/4,'same formula per building');
      eq(buildingEstimate.subtotal,(.5+.2)*10,'per building subtotal');
      const incompleteBuilding=estimateWorkerType(kt[0],n=>n.per100,price,{observationComplete:false});
      eq(incompleteBuilding.cost,null,'incomplete observation blocks complete building cost');
      eq(incompleteBuilding.subtotal,incompleteBuilding.theoretical,'known subtotal retained with incomplete observation');
      const missingAsk=workersCost(local,t=>t==='DW'?null:10);
      eq(missingAsk.cost,null,'missing ask incomplete');eq(missingAsk.theoretical,null,'missing theoretical ask');
      const legacy={...local,workers:{types:[{...kt[0],needs:kt[0].needs.map(({satisfaction,...n})=>n)}]}};
      eq(workersCost(legacy,price).cost,null,'legacy unknown not zero');
      eq(workersCost(legacy,price).subtotal,null,'no known cost subtotal');
      const company=autoBalance({productionStatus:200,productionComplete:true,bases:[local,partialBase]},now,price);
      eq(company.bases[0].workers,kcost.cost,'full base unaffected');eq(company.bases[1].workers,null,'partial base');
      eq(company.total.net,null,'company net not fabricated');eq(company.total.workersTheoretical,2*kcost.theoretical,'company reference');
      const {orderEconomics}=await import('./js/production.js');
      const recipe={outputs:[{ticker:'RAT',amount:10}],inputs:[{ticker:'DW',amount:1}],margin:654,net:420,perHour:109,netPerHour:70,workerHour:39,workerCycleHours:6};
      const order=orderEconomics(recipe,3);
      eq(order.quantity[0].amount,30,'order amount');eq(order.duration,18,'order duration');
      eq(order.gross,1962,'order gross');eq(order.net,1260,'order net');eq(order.workers,702,'order workers');
      eq(order.netDay,1680,'daily at regime');eq(order.netUnit,42,'unit net');
      eq(orderEconomics({...recipe,outputs:[...recipe.outputs,{ticker:'DW',amount:1}]},1).netUnit,null,'multi output');
      eq(orderEconomics({...recipe,margin:null,net:null,perHour:null,netPerHour:null},3).net,null,'missing price');
      const stoppedOrder=orderEconomics({...recipe,margin:null,net:null,perHour:0,netPerHour:-39,workerCycleHours:null},3);
      eq(stoppedOrder.grossDay,0,'stopped gross day');eq(stoppedOrder.netDay,-936,'stopped net day');eq(stoppedOrder.duration,null,'stopped order time');
      eq(stoppedOrder.net,null,'stopped order unknown');
      eq(orderEconomics({...recipe,workerCycleHours:null,net:null,perHour:null},3).gross,1962,'conditional gross with unknown duration');eq(orderEconomics(recipe,1.5).cycles,null,'invalid multiplier');
      // M61: rounded-up stock-risk scenario; fractional theoretical daily costs stay unchanged.
      const fractional={...local,stocks:{PWO:4}};
      const pwo=workerSupply(fractional,now).find(n=>n.ticker==='PWO');
      eq(pwo.perInterval,.8,'fractional demand retained');
      eq(pwo.batch,1,'round withdrawal up for risk');
      eq(pwo.runsOut,now+4*24*H,'pessimistic regular cycle');
      eq(pwo.autonomyDays,4/.8,'no rounding of theoretical daily demand');
      eq(workersCost({...fractional,lines:[]},price).cost,kcost.cost,'needs continue when idle');
      // M56: distinct dates come from the same events, no second simulation.
      const dates=l=>lineDeadlines(l,scheduleLine(l,now),now);
      const parallel=dates(line([o(2,false),o(6,false)],2));
      eq(parallel.first,now+2*H,'first free');eq(parallel.last,now+6*H,'last finite');
      const one=dates(line([o(2,false)]));eq(one.first,one.last,'single date');
      eq(deadlineText(one,now).includes('Disponibilità e completamento'),true,'single label');
      eq(dates(line([],2)).first,now,'already idle');
      eq(dates(line([o(6,false)],2)).first,now,'spare finite slot');
      eq(dates(line([o(6,true)])).last,null,'no recurring end');
      eq(dates({...line([o(6,false)]),ordersKnown:false}).first,null,'unknown orders');
      eq(dates(line([o(6,null)])).last,null,'unknown recurrence');
      // M71: no negative stock, no output from impossible starts, no implicit unload.
      const consume={...o(6,false),inputs:[{ticker:'DW',amount:3}],outputs:[{ticker:'RAT',amount:4}]};
      const store={id:'store-A',seenAt:now,weight:4,weightCapacity:5,volume:2,volumeCapacity:3,units:[{ticker:'DW',weight:2,volume:1},{ticker:'RAT',weight:2,volume:2}]};
      const base={siteId:'A',planet:'A',stocksKnown:true,stocksObservationComplete:true,stocks:{DW:2,RAT:0},stores:[store],lines:[line([consume])],workers:{types:[{type:'PIONEER',population:0,needs:[]}]}};
      const f=forecastBase(base,now,now,{horizon:now+24*H,withWorkers:false});
      eq(f.warnings[0].ticker,'DW','programmed deficit');
      eq(f.warnings[0].missing,1,'missing amount');
      eq(f.stocks.DW,0,'nonnegative stock');
      eq(f.completed.length,1,'scheduled conditional completion');
      eq(f.limits.map(x=>x.dimension).sort().join(','),'volume,weight','both capacity limits');
      const limited=forecastBase(base,now,now,{horizon:now+24*H,constrained:true,withWorkers:false});
      eq(limited.completed.length,0,'no output on impossible start');
      eq(limited.stocks.DW,2,'no input partially committed');
      eq(limited.blocked.length,1,'one uncertain line');
      const refill={classification:'condizionale',storeId:'store-A',ticker:'DW',amount:1,at:now};
      const withRefill=forecastBase(base,now,now,{horizon:now+24*H,constrained:true,withWorkers:false,transfers:[refill]});
      eq(withRefill.completed.length,1,'conditional replenishment enables start');
      const late=forecastBase(base,now,now,{horizon:now+24*H,constrained:true,withWorkers:false,transfers:[{...refill,at:now+H}]});
      eq(late.completed.length,0,'no invented restart after delayed replenishment');
      const simultaneous={...base,stocks:{DW:4,RAT:0},lines:[line([consume]),line([consume])]};
      eq(forecastBase(simultaneous,now,now,{horizon:now+24*H,constrained:true,withWorkers:false}).completed.length,0,'no invented priority on simultaneous shortage');
      const active={...consume,started:now-H,completion:now+5*H};
      const runningBase={...base,lines:[line([active])]};
      eq(forecastBase(runningBase,now,now,{horizon:now+24*H,constrained:true,withWorkers:false}).stocks.DW,2,'active not charged twice');
      const unknownStock={...base,stocksObservationComplete:false};
      eq(forecastBase(unknownStock,now,now,{horizon:now+24*H,constrained:true}).partial,true,'incomplete stocks explicit');
      const differentBase={...base,siteId:'B',stocks:{DW:10,RAT:0}};
      eq(forecastBase(differentBase,now,now,{horizon:now+24*H,constrained:true,withWorkers:false}).completed.length,1,'separate base');
      const workerBase={...base,lines:[],workers};
      eq(forecastBase(workerBase,now,now,{horizon:now+H}).warnings[0].worker,true,'worker draw independently of production');
      const rawStore={Type:'STORE',StorageId:'s',AddressableId:'A',Timestamp:new Date(now).toISOString(),WeightLoad:4,WeightCapacity:5,VolumeLoad:2,VolumeCapacity:3,StorageItems:[{MaterialTicker:'DW',MaterialAmount:2,MaterialWeight:2,MaterialVolume:1}]};
      const rawSnap=buildSnapshot([{siteId:'A',planet:'A'}],{status:200,data:[rawStore]},{status:200,data:[]});
      eq(rawSnap.bases[0].stores[0].id,'s','verified store ID');
      eq(rawSnap.bases[0].stores[0].weightCapacity,5,'weight capacity imported');
      // M74: maintained rhythm is stable with clock and separate from event counts.
      const ten={...o(10,false),inputs:[{ticker:'DW',amount:2}]};
      const approxEq=(a,b,name)=>{if(!Number.isFinite(a)||Math.abs(a-b)>1e-8)throw Error(name+': '+a+' != '+b);};
      const rg=regimeLine(line([ten],2),price);
      approxEq(rg.cycles,4.8,'fractional 10 h rhythm two buildings');
      approxEq(rg.revenue,48,'regime output');
      approxEq(rg.materials,96,'regime materials');
      const mixLine=line([o(10,false),{...o(20,false,null,null,'S'),outputs:[{ticker:'RAT',amount:3}]}]);
      approxEq(regimeLine(mixLine,price).revenue,32,'time-weighted observed mix');
      const longFinite={...o(30,false),inputs:[{ticker:'DW',amount:2}]};
      const cfg={productionStatus:200,productionComplete:true,syncedAt:new Date(now).toISOString(),bases:[{...base,lines:[line([longFinite])],workers}]};
      const op=operatingBalance(cfg,now,price),later=operatingBalance(cfg,now+H,price);
      approxEq(op.total.revenue,8,'long cycle at regime');
      eq(op.total.revenue,later.total.revenue,'stable regime as time passes');
      eq(op.total.net,later.total.net,'stable net as time passes');
      eq(op.bases[0].next.revenue,0,'no completion in 24 h');
      eq(op.bases[0].next.materials,20,'future input counted when starts');
      eq(op.bases[0].residual.revenue,10,'finite residual not normalized');
      const act=operatingBalance({...cfg,bases:[{...base,lines:[line([active])],workers}]},now,price).bases[0];
      eq(act.next.materials,0,'active input not future');
      eq(act.next.committed,30,'already committed input separate');
      eq(act.residual.committed,30,'residual committed separate');
      eq(operatingBalance({...cfg,bases:[{...base,lines:[],workers}]},now,price).total.net,-40,'idle workforce cost');
      eq(regimeLine({...line([ten]),capacityKnown:false},price).revenue,null,'unknown capacity');
      eq(regimeLine(line([{...ten,outputs:[{ticker:'MISSING',amount:1}]}]),price).partial,true,'missing price partial');
      return true;
    }""")
    assert results
    print("OK M71: scenari condivisi, capacità doppia, prelievi, carenze e trasferimenti condizionali")
    print("OK M74: regime stabile, mix a tempo, orizzonti e input impegnati separati")
    print("OK M61: lotti interi prudenziali, fabbisogni frazionari anche a linee ferme")
    print("OK M56: prima disponibilità e fine coda, paralleli, ricorrenti e ignoti")
    print("OK M57: Katoa, soddisfazione per base/tipo/bene e valori mancanti")
    print("OK M58: soddisfazione e scorte locali indipendenti, rischi e organico zero")
    print("OK M59: costi condivisi, teorico e subtotali, prezzi e soddisfazione ignoti")
    print("OK M42/M46: ordini conclusi, attivi, misti, paralleli, ricorrenti e sconosciuti")
    print("OK M47: ricavi null quando ignoti, base parziale e totale non determinabile")
    print("OK M48: costo a linee ferme e autonomia a lotti")
    print("OK M44: SiteId distinti anche a parità di nome")
    print("OK M49/M50: eventi condivisi, scorte, identità verificate/sospese e attivi zero")
    print("OK M51: HTTP 200 invalido, Orders assente/vuoto, bisogni identicamente incompleti")
    print("OK M52: zero verificato e fabbisogno ignoto distinti")
    print("OK M54: orizzonte 24h, ciclo 30h, durata e normalizzazione finite")
    nav("bilancioView")
    expect(page.locator("#bilancioView")).to_contain_text("condizionata alla disponibilità dei materiali produttivi")
    expect(page.locator("#bilancioView")).to_contain_text("inclusi i lussi")
    expect(page.locator("#bilancioView")).to_contain_text("non rendimento a regime")
    print("OK M54: ipotesi esplicite nel Bilancio")
    # M62: two independent views, single-base total is not duplicated, scenario persists.
    expect(page.locator("#dashAuto .home-base")).to_have_count(3)
    expect(page.locator("#dashAuto")).to_contain_text("Totale azienda")
    assert not page.locator("#planningView").is_visible()
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); const p=activeProfile(); window.testBases=p.fioSnapshot.bases; p.fioSnapshot.bases=p.fioSnapshot.bases.slice(0,1); }""")
    nav("bilancioView")
    expect(page.locator("#dashAuto .home-base")).to_have_count(1)
    expect(page.locator("#dashAuto")).not_to_contain_text("Totale azienda")
    page.evaluate("""async () => { const {activeProfile}=await import('./js/store.js'); activeProfile().fioSnapshot.bases=window.testBases; }""")
    before=balance_values()
    nav("planningView")
    expect(page.locator("#planningView")).to_be_visible()
    expect(page.locator("#bilancioView")).not_to_be_visible()
    page.select_option("#dashProfile",index=0)
    page.select_option("#dashRecipe",index=1)
    page.click("#dashAdd")
    page.fill("#dashOther","123")
    expect(page.locator("#dashLines [data-dash-remove]")).to_have_count(1)
    assert balance_values()==before
    page.reload()
    nav("planningView")
    expect(page.locator("#dashProfile")).not_to_have_value("")
    expect(page.locator("#dashOther")).to_have_value("123")
    expect(page.locator("#dashLines [data-dash-remove]")).to_have_count(1)
    page.click("#viewBack")
    expect(page.locator("#moreView")).to_be_visible()
    print("OK M62: viste separate, totale singolo/multiplo, navigazione e scenario persistente")
    # Prior v54/v55 cargo regression retained, independently of economic changes.
    nav("shipsView")
    cards = page.locator("#shipsResults .recipe-section")
    expect(cards).to_have_count(2)
    for i, wanted in enumerate([[(495.09,500),(281.39,500),(682,1500),(300,300)],[(309.8,500),(154.24,500),(1301,1500),(300,300)]]):
        card = cards.nth(i)
        expect(card.locator('.ship-load-grid [role="progressbar"]')).to_have_count(4)
        expect(card.locator('[aria-label="Condizione"][role="progressbar"]')).to_have_count(1)
        actual = []
        for v in card.locator(".ship-load-label strong").all_text_contents():
            left, right = v.split("/")
            actual.append((num(left),num(right.split()[0])))
        assert actual == wanted, (actual,wanted)
    cards.first.locator("[data-ship-cargo] summary").click()
    expect(cards.first.locator("[data-ship-cargo]")).to_contain_text("AL × 2")
    print("OK M28: otto valori attesi e carico espandibile")
    page.set_viewport_size({"width":320,"height":844})
    # Synthetic flight and missing data: existing parsing is exercised without inventing real FIO evidence.
    page.evaluate("""async()=>{const {activeProfile}=await import('./js/store.js');const {buildShips,renderShips}=await import('./js/ships.js');const data=activeProfile().fioShips,s=data.ships[0],now=Date.now();const raw={Registration:s.registration,FlightId:'fixture-flight',Condition:.75};const f={FlightId:'fixture-flight',Origin:'Benten',Destination:'Promitor',DepartureTimeEpochMs:now-3600000,ArrivalTimeEpochMs:now+90000000,CurrentSegmentIndex:1,Segments:[{Type:'TAKE_OFF',StlFuelConsumption:36,Damage:0},{Type:'TRANSIT',StlFuelConsumption:58,Damage:.0023}]};const parsed=buildShips({status:200,data:[raw]},{status:200,data:[f]},{status:0}).ships[0];Object.assign(s,{flightId:parsed.flightId,flight:parsed.flight,location:parsed.location,condition:parsed.condition});s.cargo.weight=499.98;s.sf.amount=0;s.ff.capacity=null;renderShips();}""")
    first=cards.first
    expect(first).to_contain_text("In viaggio")
    expect(first).to_contain_text("Benten → Promitor")
    expect(first).to_contain_text("posizione esatta non disponibile")
    expect(first.locator(".ship-countdown")).to_have_text("1 g 1 h 00 min")
    expect(first.locator(".ship-percent").first).to_have_text(">99,9%")
    expect(first.locator(".ship-load").nth(2)).to_contain_text("0%")
    expect(first.locator(".ship-load").nth(3)).to_contain_text("Dato non disponibile")
    expect(cards.nth(1)).to_contain_text("A terra")
    assert first.locator(".ship-load-grid").evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==2
    assert cards.evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    assert page.locator("#shipsFioRefresh").bounding_box()["y"] < page.locator("#shipsResults").bounding_box()["y"]
    first.locator("[data-ship-segments] summary").click()
    expect(first.locator("[data-ship-segments]")).to_contain_text("Decollo")
    expect(first.locator("[data-ship-segments]")).to_contain_text("Transito")
    expect(first.locator("[data-ship-segments]")).to_contain_text("0,23%")
    page.evaluate("""async()=>{const {renderShips}=await import('./js/ships.js');renderShips();}""")
    expect(first.locator("[data-ship-segments]")).to_have_attribute("open","")
    expect(first.locator("[data-ship-cargo]")).to_have_attribute("open","")
    print("OK M76: griglia mobile, volo/terra, quasi pieno, soglie, mancanze e dettagli persistenti")
    assert not errors,errors
    assert "NaN" not in page.locator("#prodResults").inner_text() and "Infinity" not in page.locator("#prodResults").inner_text()
    print("OK nessun errore pagina, NaN o Infinity")
    browser.close()
