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
    return {"MaterialTicker":t,"UnitsPerInterval":a*pop/100,"UnitsPerOneHundred":a,"Essential":e}
def worker(type,pop,items):
    return {"WorkforceTypeName":type,"Population":pop,"WorkforceNeeds":[need(t,a,e,pop) for t,a,e in items]}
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
storage=[{"StorageId":s,"AddressableId":s,"Name":s,"Type":"STORE","StorageItems":[{"MaterialTicker":"RAT","MaterialAmount":162},{"MaterialTicker":"DW","MaterialAmount":2}]} for s in ["s1","s2"]]
def handle(route):
    path=urlparse(route.request.url).path
    auth=route.request.headers.get("authorization")
    if path=="/building/allbuildings": st,data=200,[staff("BMP",100,0),staff("PPF",0,100),staff("MCA",20,30)]
    elif auth==fixtures.KEY and path=="/sites/tester": st,data=200,sites
    elif auth==fixtures.KEY and path=="/storage/tester": st,data=200,storage
    elif auth==fixtures.KEY and path=="/production/tester": st,data=200,production
    elif auth==fixtures.KEY and path=="/workforce/tester": st,data=200,workforces
    elif auth==fixtures.KEY and path in ("/ship/ships/tester","/ship/flights/tester"): st,data=200,[]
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
        if v in ("profilesView","bilancioView"):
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
    row=open_recipe("MCG")
    expect(page.locator("#prodMode")).to_have_value("fio")
    expect(sim_text(row)).to_contain_text("175,00%")
    expect(row.locator("[data-need]")).to_have_count(0)
    full_gross=page.evaluate("async () => { const {price}=await import('./js/state.js'); return 10*price('MCG','bid')-2*price('H2O','ask'); }")
    approx(gross(row),full_gross*1.75/6)
    expect(row.locator(".recipe-needs")).to_contain_text("non consumo effettivo")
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
    expect(row.locator('input[data-need="EXO"]')).to_have_count(0)
    expect(page.locator("#prodNeeds")).to_have_count(0)
    expect(sim_text(row)).to_contain_text("79,44%")
    approx(gross(row),full_gross*(143/180)/6)
    toggle(row,"COF",True)
    toggle(row,"PWO",True)
    expect(sim_text(row)).to_contain_text("100,00%")
    approx(gross(row),full_gross/6)
    print("OK M41: essenziali 79,44%, tutti 100%, costo e durata ricalcolati")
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
    # Pure calculations imported from the real served JS modules, exercised in Chromium.
    results=page.evaluate("""async () => {
      const {lineLedger,projectLine,autoBalance}=await import('./js/ledger.js');
      const {buildSnapshot,workerSupply}=await import('./js/queues.js');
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
      const workers={types:[{type:'PIONEER',population:100,needs:fullNeeds(4)}]};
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
      return true;
    }""")
    assert results
    print("OK M42/M46: ordini conclusi, attivi, misti, paralleli, ricorrenti e sconosciuti")
    print("OK M47: ricavi null quando ignoti, base parziale e totale non determinabile")
    print("OK M48: costo a linee ferme e autonomia a lotti")
    print("OK M44: SiteId distinti anche a parità di nome")
    assert not errors,errors
    assert "NaN" not in page.locator("#prodResults").inner_text() and "Infinity" not in page.locator("#prodResults").inner_text()
    print("OK nessun errore pagina, NaN o Infinity")
    browser.close()
