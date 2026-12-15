import re
"""v60: mobile, UTC quotes, company/base filters and notification migration."""
import json, functools, http.server, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=fixtures.SITE))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{server.server_port}/index.html"
stage=[0]
quotes=[(100,110,200,220),(120,150,200,220),(132,135,200,242),(144,150,200,242)]
def building(t,c,rep=[]):
    return {"BuildingTicker":t,"Condition":c,"RepairMaterials":rep}
def part(t,n):
    return {"MaterialTicker":t,"MaterialAmount":n}
sites=[{"SiteId":"s1","PlanetName":"Promitor","Buildings":[building("CM",.1),building("HB2",.1),building("BMP",.9,[part("RAT",1),part("RAT",None)]),building("FRM",.5),building("HB1",.2),building("PPF",.6,[part("RAT",2)]),building("HB3",.8,[part("ZZZ",1)])]},
       {"SiteId":"s2","PlanetName":"Katoa","Buildings":[building("RIG",.7)]}]
prod=fixtures.production()
second={**prod[0],"SiteId":"s2","PlanetName":"Katoa","Type":"RIG","Capacity":1,"Orders":[fixtures.order("RIG:test",[],[("H2O",40)],4)]}
def handle(route):
    path=urlparse(route.request.url).path
    auth=route.request.headers.get("authorization")
    if path=="/exchange/all":
        data=fixtures.exchange_all(); st=200
        a,b,c,d=quotes[stage[0]]
        for r in data:
            if r["MaterialTicker"]=="RAT" and r["ExchangeCode"] in ("IC1","NC1"):
                r["Bid"],r["Ask"]=(a,b) if r["ExchangeCode"]=="IC1" else (c,d)
    elif auth==fixtures.KEY and path=="/sites/tester": st,data=200,sites
    elif auth==fixtures.KEY and path=="/production/tester": st,data=200,prod+[second]
    else: st,data=fixtures.route(path,auth)
    route.fulfill(status=st,headers={"content-type":"application/json","access-control-allow-origin":"*"},body=json.dumps(data) if data is not None else "")

with sync_playwright() as p:
    browser=p.chromium.launch(**fixtures.LAUNCH)
    ctx=browser.new_context(viewport={"width":320,"height":844},service_workers="block",locale="it-IT",timezone_id="Europe/Rome")
    page=ctx.new_page(); errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    page.route("https://rest.fnar.net/**",handle)
    page.goto(URL)
    def loaded():
        page.wait_for_function("document.getElementById('status').className==='success' && !document.getElementById('update').classList.contains('busy')")
    loaded()
    def nav(view):
        # M105: no ordinary navigation; retained manual scenarios are exercised directly.
        if view=="planningView":
            assert page.locator('[data-nav="planningView"]').count()==0
            page.evaluate("async()=>{const {showView}=await import('./js/nav.js');showView('planningView');}")
            return
        if view in ("profilesView","bilancioView","structuresView","notifyView"):
            page.click('.tabbar [data-nav="moreView"]'); page.click(f'#moreView [data-nav="{view}"]')
        else: page.click(f'.tabbar [data-nav="{view}"]')
    nav("bilancioView")
    expect(page.locator("#autoProfile option")).to_have_count(0)
    expect(page.locator("#autoProfile")).to_be_disabled()
    expect(page.locator("#autoProfileHint")).to_contain_text("Crea o importa")
    nav("profilesView")
    page.fill("#profileFioUser","tester");page.fill("#fioSessionKey",fixtures.KEY);page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    nav("marketsView")
    grid=page.locator(".my-material-grid")
    assert grid.locator(".market-row").count()>2
    assert grid.evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length") == 2
    assert grid.locator(".market-row").evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    rat=grid.locator('[data-material="RAT"]')
    expect(rat.locator(".chg")).to_have_count(2)
    assert rat.locator(".chg").all_text_contents()==["N/D","N/D"]
    def refresh(n):
        stage[0]=n
        page.click("#update");loaded()
    refresh(1)
    assert rat.locator(".chg").all_text_contents()==["N/D","N/D"]
    page.clock.set_fixed_time("2026-11-19T00:01:00Z")
    refresh(2)
    assert rat.locator(".chg").all_text_contents()==["▲10%","▼10%"]
    page.select_option("#exchange","NC1")
    assert rat.locator(".chg").all_text_contents()==["= 0%","▲10%"]
    page.select_option("#exchange","IC1")
    refresh(3)
    assert rat.locator(".chg").all_text_contents()==["▲20%","= 0%"]
    page.reload();nav("marketsView")
    assert rat.locator(".chg").all_text_contents()==["▲20%","= 0%"]
    assert page.evaluate("""async()=>{const {dailyDelta,rememberQuotes}=await import('./js/markets.js'); const day=Date.parse('2026-11-19T00:01Z'); const d=rememberQuotes({},[{MaterialTicker:'RAT',ExchangeCode:'IC1',Bid:0,Ask:10}],'2026-11-18T23:59Z');const row={ticker:'RAT',exchange:'IC1',bid:10,ask:20};return dailyDelta(row,'bid',d,day,day)===null&&dailyDelta(row,'ask',d,day,day)===100&&dailyDelta(row,'ask',d,day+86400e3,day+86400e3)===null;}""")
    print("OK M63: due colonne a 320 px, UTC, riferimento fisso, mercati distinti, cache e N/D")
    nav("plannerView")
    expect(page.locator("#queueBase option")).to_have_count(3)
    page.select_option("#queueBase","s2")
    expect(page.locator("#fioQueues")).to_contain_text("Katoa")
    expect(page.locator("#fioQueues")).not_to_contain_text("Promitor")
    page.select_option("#queueBase","s1")
    expect(page.locator("#fioQueues")).to_contain_text("Promitor")
    expect(page.locator("#fioQueues")).not_to_contain_text("Katoa")
    assert page.evaluate("""async()=>{const {deadlineText}=await import('./js/queues.js');const now=Date.now(),t=Math.floor(now/60000)*60000+3600000;const same=deadlineText({first:t,last:t+500,recurring:false},now),different=deadlineText({first:t,last:t+3600000,recurring:false},now);return same.includes('Disponibilità e completamento')&&same.split('stima').length===2&&different.includes('Disponibilità:')&&different.includes('Completamento:')&&!/Primo|Fine coda/.test(different);}""")
    # M73: independent presentation, actual line data and unknown/combined deadlines.
    expect(page.locator("#fioQueues .queue-deadlines").first).to_be_visible()
    assert page.locator("#fioQueues .queue-deadlines").evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    assert page.locator("#fioQueuesRefresh").bounding_box()["y"] < page.locator("#fioQueues").bounding_box()["y"]
    page.evaluate("""async()=>{const {activeProfile}=await import('./js/store.js');const {renderQueues}=await import('./js/queues.js');const line=activeProfile().fioSnapshot.bases[0].lines[0]; const saved=line.capacityKnown;line.capacityKnown=false;renderQueues();line.capacityKnown=saved;}""")
    expect(page.locator("#fioQueues")).to_contain_text("Ignota")
    page.evaluate("""async()=>{const {renderQueues}=await import('./js/queues.js');renderQueues();}""")
    print("OK M73: riquadri a 320 px, aggiornamento in alto e capacità ignota")
    nav("dashboardView")
    expect(page.locator("#homeQueues")).to_contain_text("Promitor")
    expect(page.locator("#homeQueues")).to_contain_text("Katoa")
    print("OK M64: filtro solo Code, Home multibase e scadenza unica anche allo stesso minuto")
    nav("structuresView")
    page.select_option("#structBase","s1")
    rows=page.locator("#structResults .struct-row")
    assert rows.locator("b").all_text_contents()==["PPF","HB3","BMP","FRM","HB1","HB2","CM"]
    expect(rows.nth(0)).to_contain_text("Totale Ask: 300,00 ICA")
    expect(rows.nth(1)).to_contain_text("N/D")
    expect(rows.nth(2)).to_contain_text("N/D")
    expect(rows.nth(4)).to_have_class(re.compile("struct-compact"))
    expect(page.locator(".struct-empty-note")).to_contain_text("Nessuna riparazione attualmente indicata da FIO")
    expect(rows.nth(2)).not_to_have_class(re.compile("struct-compact"))
    grid=page.locator("#structResults .struct-grid")
    assert grid.evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==2
    assert rows.evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)")
    expect(rows.nth(0).locator('[role="progressbar"]')).to_have_attribute("aria-valuenow","60")
    expect(page.locator(".struct-base-total")).to_contain_text("N/D")
    expect(page.locator(".struct-base-total")).to_contain_text("parziale 300,00 ICA")
    page.select_option("#exchange","NC1")
    expect(rows.nth(0)).to_contain_text("Totale Ask: 484,00 NCC")
    page.select_option("#structBase","s2")
    assert rows.locator("b").all_text_contents()==["RIG"]
    expect(page.locator(".struct-base-total")).to_contain_text("0,00 NCC")
    expect(rows.first).to_have_class(re.compile("struct-compact"))
    page.evaluate("""async()=>{const {activeProfile}=await import('./js/store.js');const {renderStructures}=await import('./js/structures.js');const b=activeProfile().fioSites.find(s=>s.siteId==='s2').structures[0];b.repair=[{ticker:'DW',amount:1}];b.repairState='ok';b.repairSent=1;renderStructures();}""")
    expect(rows.first).not_to_have_class(re.compile("struct-compact"))
    expect(rows.first).to_contain_text("DW")
    expect(page.locator(".struct-empty-note")).to_have_count(0)
    print("OK M82: compatto solo vuoto valido, passaggio a riparabile")
    print("OK M68: riquadri 2 colonne, barra e totale base parziale/noto")
    page.select_option("#exchange","IC1")
    print("OK M66: ordine riparabili, abitativi/CM, costi Ask, incompletezza e base")
    nav("bilancioView")
    expect(page.locator("#autoProfile option")).to_have_count(1)
    expect(page.locator("#autoProfile")).to_be_enabled()
    nav("planningView")
    expect(page.locator("#dashProfile option")).to_have_count(1)
    expect(page.locator("#dashProfile")).to_be_enabled()
    company=page.locator("#dashProfile").input_value()
    page.evaluate("""async(company)=>{const {db,commitProfiles}=await import('./js/store.js');const {setDashboard}=await import('./js/balance.js');db.profiles.push({name:'Other Corp',planet:'',buildings:''});setDashboard({selected:'',scenarios:{__private:{lines:[],other:77},[company]:{lines:[],other:12},'Other Corp':{lines:[],other:34}}});commitProfiles();}""",company)
    expect(page.locator("#dashProfile option")).to_have_count(2)
    expect(page.locator("#dashOther")).to_have_value("77")
    page.click("#dashLegacy")
    expect(page.locator("#dashProfile")).to_have_value(company)
    expect(page.locator("#dashOther")).to_have_value("12")
    page.select_option("#dashProfile","Other Corp")
    expect(page.locator("#dashOther")).to_have_value("34")
    nav("bilancioView")
    expect(page.locator("#autoProfile")).to_have_value(company)
    nav("planningView");page.click("#dashLegacy")
    expect(page.locator("#dashOther")).to_have_value("77")
    page.reload();nav("planningView")
    expect(page.locator("#dashOther")).to_have_value("77")
    print("OK M65: zero/una/due aziende, scenario indipendente e storico locale preservato")
    nav("notifyView")
    assert page.evaluate("""async()=>{const {KEYS}=await import('./js/store.js');const {settings}=await import('./js/notify.js');localStorage.setItem(KEYS.notify,JSON.stringify({lead:30}));return settings().leads.join(',')==='30';}""")
    page.evaluate("""async()=>{const {KEYS}=await import('./js/store.js');const {emit}=await import('./js/state.js');localStorage.setItem(KEYS.notify,JSON.stringify({leads:[2880,1440,30,15,0],ships:true}));emit('notify');}""")
    expect(page.locator("#notifyLeads input")).to_have_count(4)
    for n in (2880,30,15): expect(page.locator(f'#notifyCustomList [data-lead-remove="{n}"]')).to_have_count(1)
    page.check('#notifyLeads input[value="120"]')
    assert page.evaluate("""async()=>{const {settings}=await import('./js/notify.js');const s=settings();return s.ships&&s.leads.join(',')==='2880,1440,120,30,15,0';}""")
    print("OK M67: migrazione lead singolo e multipli, predefiniti e personalizzati")
    assert not errors,errors
    browser.close()
