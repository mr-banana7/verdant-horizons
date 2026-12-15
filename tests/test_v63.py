"""v63: inventory, conditional legs, reserves and chronological surplus, with FIO fixtures."""
import json, functools, http.server, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=fixtures.SITE))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{server.server_port}/index.html"
def handle(route):
    st,data=fixtures.route(urlparse(route.request.url).path,route.request.headers.get("authorization"))
    route.fulfill(status=st,headers={"content-type":"application/json","access-control-allow-origin":"*"},body=json.dumps(data) if data is not None else "")

with sync_playwright() as p:
    browser=p.chromium.launch(**fixtures.LAUNCH)
    ctx=browser.new_context(viewport={"width":320,"height":844},service_workers="block",locale="it-IT",timezone_id="Europe/Rome")
    page=ctx.new_page(); errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    page.route("https://rest.fnar.net/**",handle)
    page.goto(URL)
    page.wait_for_function("document.getElementById('status').className==='success' && !document.getElementById('update').classList.contains('busy')")
    page.evaluate("""async()=>{
      const {buildSnapshot}=await import('./js/queues.js'),{buildShips}=await import('./js/ships.js');
      const {db,setActiveProfile}=await import('./js/store.js');
      const now=Date.now(),stamp=new Date(now).toISOString();
      const sites=[{siteId:'A',planet:'Alpha'},{siteId:'B',planet:'Beta'}];
      const store=(id,site,type,n,cap)=>({StorageId:id,AddressableId:site,Name:id,Type:type,Timestamp:stamp,WeightLoad:n,WeightCapacity:cap,VolumeLoad:n,VolumeCapacity:cap,StorageItems:[{MaterialTicker:'RAT',MaterialAmount:n,MaterialWeight:1,MaterialVolume:1}]});
      const raw=[store('a','A','STORE',10,20),store('b','B','STORE',6,20),store('cargo','ship','SHIP_STORE',4,20)];
      const storage={status:200,data:raw};
      const wf={status:200,data:sites.map(s=>({SiteId:s.siteId,PlanetName:s.planet,Timestamp:stamp,Workforces:[{WorkforceTypeName:'PIONEER',Population:0,WorkforceNeeds:[]}]}))};
      const snap=buildSnapshot(sites,storage,{status:200,data:[]},wf);
      if(snap.bases.length!==2||snap.bases[0].stocks.RAT!==10||snap.bases[1].stocks.RAT!==6||snap.bases[0].stores[0].items[0].amount!==10)throw Error('wrong store association');
      const duplicate=buildSnapshot(sites,{status:200,data:[...raw,store('a','B','STORE',10,20)]},{status:200,data:[]},wf);
      if(duplicate.bases[1].stocks.RAT!==6||duplicate.bases[0].stocksObservationComplete!==false)throw Error('duplicate store');
      const ships=buildShips({status:200,data:[{Registration:'SHIP-1',StoreId:'cargo',Timestamp:stamp,Location:'Alpha'}]},{status:200,data:[]},storage);
      db.profiles=[{name:'Test',fioUser:'tester',fioSnapshot:snap,fioSyncedAt:stamp,fioShips:ships,inventoryRevision:1},{name:'Other'}];setActiveProfile('Test');
    }""")
    page.click('.tabbar [data-nav="moreView"]');page.click('#moreView [data-nav="warehousesView"]')
    expect(page.locator("#warehouseBase option")).to_have_count(3)
    page.select_option("#warehouseBase","A")
    expect(page.locator("#warehouseLoads [role=progressbar]")).to_have_count(2)
    expect(page.locator('#warehouseItems [data-ticker="RAT"]')).to_have_attribute("data-amount","10")
    expect(page.locator("#warehouseItems")).not_to_contain_text("Beta")
    page.select_option("#warehouseStore","a")
    page.fill("#warehouseFilter","RAT")
    expect(page.locator("#warehouseItems .inventory-row")).to_have_count(1)
    assert page.locator("#warehousesView .inventory-row").evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    print("OK M77: inventari distinti, stiva esclusa, duplicati, selettori e mobile")
    page.evaluate("""async()=>{
      const {activeProfile}=await import('./js/store.js');const {previewPlans,snapshotToken,inventoryReport}=await import('./js/inventory.js');
      const p=activeProfile(),now=Date.now();
      const plan={id:'p1',siteId:'A',storeId:'a',shipId:'cargo',direction:'load',ticker:'RAT',amount:3,at:now+3600000,snapshot:snapshotToken(p)};
      const x=previewPlans(p,now,[plan]).results[0];
      if(x.status!=='condizionale'||x.after.store.weight!==7||x.after.ship.volume!==7)throw Error(JSON.stringify(x));
      const blocked=previewPlans(p,now,[{...plan,amount:30}]).results[0];
      if(blocked.status==='condizionale')throw Error('impossible load');
      const unknown=previewPlans(p,now,[{...plan,storeId:'missing'}]).results[0];
      if(unknown.status==='condizionale')throw Error('unknown destination');
      const overdue=previewPlans(p,now,[{...plan,at:now-1}]).results[0];
      if(overdue.status==='condizionale')throw Error('past plan');
      p.inventory={plans:[plan],reserves:[]};
      const baseline=inventoryReport(p,now)[0].rows.find(r=>r.ticker==='RAT');
      const scenario=inventoryReport(p,now,{withPlans:true})[0].rows.find(r=>r.ticker==='RAT');
      if(baseline.excess!==10||scenario.excess!==7)throw Error('scenario separation');
      p.inventoryRevision++;
      if(previewPlans(p,now).results[0].status==='condizionale')throw Error('duplicate after import');
      p.inventoryRevision--;
    }""")
    page.click('[data-inventory-tab="plans"]') # M90: transfer controls are now on their own tab
    page.select_option("#transferShip","cargo")
    page.select_option("#transferStore",'["A","a"]')
    page.fill("#transferTicker","RAT");page.fill("#transferAmount","2")
    page.fill("#transferAt","2026-11-18T22:45")
    page.click("#transferPreview")
    expect(page.locator("#transferMessage")).to_contain_text("prima:")
    page.click("#transferSave")
    expect(page.locator("#transferList")).to_contain_text("Carico")
    page.locator("#transferList [data-plan-edit]").first.click()
    page.click("#transferCancel")
    page.locator("#transferList [data-plan-remove]").last.click()
    print("OK M78: anteprima due capacità, scenari separati, orario, modifica e sospensione dopo import")
    page.click('[data-inventory-tab="reserves"]') # M90: reserve controls are now on their own tab
    page.select_option("#reserveBase","")
    page.fill("#reserveTicker","RAT");page.fill("#reserveAmount","3");page.click("#reserveSave")
    page.select_option("#reserveBase","A");page.fill("#reserveAmount","0");page.click("#reserveSave")
    page.evaluate("""async()=>{
      const {activeProfile,backupData,parseBackup,cleanInventory}=await import('./js/store.js');const {reserveFor}=await import('./js/inventory.js');
      const p=activeProfile(),r=cleanInventory(p.inventory).reserves;
      if(reserveFor(r,'A','RAT')!==0||reserveFor(r,'B','RAT')!==3)throw Error('override zero');
      const restored=parseBackup(backupData({})).profiles[0];
      if(reserveFor(restored.inventory.reserves,'B','RAT')!==3||restored.inventory.plans.some(x=>x.snapshot!==null))throw Error('backup');
      if(cleanInventory(undefined).reserves.length)throw Error('old backup');
    }""")
    page.reload()
    page.click('.tabbar [data-nav="moreView"]');page.click('#moreView [data-nav="warehousesView"]')
    page.click('[data-inventory-tab="reserves"]')
    expect(page.locator("#reserveList")).to_contain_text("Globale")
    expect(page.locator("#reserveList")).to_contain_text("0,00")
    print("OK M80: riserva globale, override zero, persistenza e migrazione")
    page.evaluate("""async()=>{
      const {requirementRows}=await import('./js/inventory.js');
      const reserve={get:()=>3,tickers:['RAT']};
      const events=[{at:1,ticker:'RAT',delta:-8,kind:'production'},{at:2,ticker:'RAT',delta:10,kind:'output'}];
      const r=requirementRows({RAT:10},events,reserve,true)[0];
      if(r.shortage!==1||r.excess!==null||r.first!==1)throw Error(JSON.stringify(r));
      const s=requirementRows({RAT:10},[{at:1,ticker:'RAT',delta:-4,kind:'workers'}],{get:()=>2,tickers:[]},true)[0];
      if(s.excess!==4||Object.values(s.allocation).reduce((a,b)=>a+b,0)!==10)throw Error('allocation');
      if(requirementRows({RAT:10},[],reserve,false)[0].excess!==null)throw Error('unknown excess');
    }""")
    print("OK M81: carenza intermedia, riserva, eccedenza e allocazione senza doppio conto")
    page.evaluate("""async()=>{
      const {inventoryValues}=await import('./js/inventory.js');
      const v=inventoryValues([{ticker:'RAT',amount:10},{ticker:'DW',amount:2},{ticker:'ZZZ',amount:0}],(t,s)=>t==='RAT'?(s==='bid'?2:3):null,true);
      if(v.bid!==20||v.ask!==30||!v.bidPartial||!v.askPartial)throw Error(JSON.stringify(v));
      const zero=inventoryValues([{ticker:'ZZZ',amount:0}],()=>null,true);
      if(zero.bid!==0||zero.ask!==0||zero.bidPartial)throw Error('zero known');
      if(inventoryValues([{ticker:'DW',amount:2}],()=>null,true).bid!==null)throw Error('unknown not zero');
    }""")
    page.click('.tabbar [data-nav="moreView"]');page.click('#moreView [data-nav="bilancioView"]')
    expect(page.locator("#balanceInventory")).to_contain_text("Valore scorte separato dal margine")
    print("OK M79: Bid/Ask, zero, parzialità e valore separato dal Bilancio")
    assert not errors,errors
    browser.close()
