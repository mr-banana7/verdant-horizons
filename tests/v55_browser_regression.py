import json, functools, http.server, threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import fixtures

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=fixtures.SITE))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/index.html"
fixtures.MATS.extend([("MCG", "mineralConstructionGoods"), ("AL", "aluminium"), ("OVE", "overalls"), ("COF", "coffee")])
fixtures.BASE.update({"MCG": 200, "AL": 50, "OVE": 40, "COF": 30})
orig_recipes = fixtures.recipes
def recipes():
    return orig_recipes() + [{"BuildingTicker": "BMP", "RecipeName": "MCG", "Inputs": [{"Ticker": "AL", "Amount": 2}], "Outputs": [{"Ticker": "MCG", "Amount": 10}], "TimeMs": 6*fixtures.H}]
fixtures.recipes = recipes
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
needs = [{"MaterialTicker": t,"UnitsPerInterval": a,"UnitsPerOneHundred": a,"Essential": e}
         for t,a,e in [("RAT",47,True),("DW",21,True),("OVE",2,False),("COF",2,False)]]
recurrence_missing = [False]
def handle(route):
    path = urlparse(route.request.url).path
    auth = route.request.headers.get("authorization")
    if path == "/building/allbuildings":
        st, data = 200, [{"Ticker":"BMP","Pioneers":100,"Settlers":0,"Technicians":0,"Engineers":0,"Scientists":0}]
    elif auth == fixtures.KEY and path == "/sites/tester":
        st, data = 200, [{"PlanetName":"Promitor","SiteId":"s1","Buildings":[{"BuildingTicker":"BMP"}]}]
    elif auth == fixtures.KEY and path == "/storage/tester":
        st, data = 200, stores
    elif auth == fixtures.KEY and path == "/production/tester":
        st, data = 200, [{"SiteId":"s1","PlanetName":"Promitor","Type":"BMP","Capacity":1,"Efficiency":1,"Orders":[fixtures.order("BMP:MCG",[("AL",2)],[("MCG",10)],6,fixtures.NOW-fixtures.H,fixtures.NOW+5*fixtures.H,True)]}]
        if recurrence_missing[0]:
            data[0]["Orders"][0].pop("Recurring", None)
    elif auth == fixtures.KEY and path == "/workforce/tester":
        st, data = 200, [{"SiteId":"s1","PlanetName":"Promitor","Workforces":[{"WorkforceTypeName":"PIONEER","Population":100,"WorkforceNeeds":needs},{"WorkforceTypeName":"SETTLER","Population":100,"WorkforceNeeds":[{"MaterialTicker":"GRN","UnitsPerInterval":2,"UnitsPerOneHundred":2,"Essential":False},{"MaterialTicker":"COF","UnitsPerInterval":2,"UnitsPerOneHundred":2,"Essential":False}]}]}]
    elif auth == fixtures.KEY and path == "/ship/ships/tester":
        st, data = 200, ships
    elif auth == fixtures.KEY and path == "/ship/flights/tester":
        st, data = 200, []
    else:
        st, data = fixtures.route(path, auth)
        if path == "/exchange/all" and st == 200:
            for x in data:
                if x["MaterialTicker"] == "OVE": x["Ask"] = None
    route.fulfill(status=st, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body=json.dumps(data) if data is not None else "")

def num(s):
    return float(s.replace(".","").replace(",","."))

with sync_playwright() as p:
    browser = p.chromium.launch(**fixtures.LAUNCH)
    ctx = browser.new_context(viewport={"width":390,"height":844},service_workers="block",locale="it-IT",timezone_id="Europe/Rome")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-11-18T21:30:00+01:00")
    page.route("https://rest.fnar.net/**", handle)
    page.goto(URL)
    page.wait_for_function("document.getElementById('status').className === 'success'")
    page.wait_for_function("Array.from(document.querySelectorAll('#prodBuilding option')).some(o => o.value === 'BMP')")
    def nav(v):
        if v in ("profilesView","bilancioView","shipsView"):
            page.click('.tabbar [data-nav="moreView"]')
            page.click(f'#moreView [data-nav="{v}"]')
        else:
            page.click(f'.tabbar [data-nav="{v}"]')
    nav("profilesView")
    page.fill("#profileFioUser","tester")
    page.fill("#fioSessionKey",fixtures.KEY)
    page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    def open_recipe():
        nav("productionView")
        page.fill("#prodSearch","MCG")
        row = page.locator("#prodResults .recipe-row").first
        row.locator(":scope > summary").click()
        return row
    row = open_recipe()
    expect(page.locator("#prodNeeds")).to_have_count(0)
    assert page.locator("#productionView [data-need]").evaluate_all("(els) => els.every(e => !!e.closest('.recipe-row'))")
    expect(row.locator(".worker-legend")).to_contain_text("Pionieri")
    expect(row.locator(".worker-legend")).to_contain_text("Coloni")
    expect(row.locator(".worker-legend > span")).to_have_count(5)
    for name in ("Tecnici","Ingegneri","Scienziati"):
        expect(row.locator(".worker-legend")).to_contain_text(name)
    # The inner locator of filter(has=...) must be relative to each candidate label.
    # A row-scoped inner locator looks for a recipe row INSIDE the label.
    expect(row.locator('input[data-need="COF"]')).to_have_count(1)
    cof_label = row.locator(".need-option").filter(has=page.locator('input[data-need="COF"]'))
    expect(cof_label).to_have_count(1)
    expect(cof_label.locator('input[data-need="COF"]')).to_have_count(1)
    print("OK diagnosi: COF presente nel DOM; selettore relativo individua una sola etichetta")
    expect(cof_label.locator(".worker-dot")).to_have_count(2)
    expect(cof_label.locator(".worker-dots")).to_have_attribute("aria-label","Pionieri, Coloni")
    expect(cof_label.locator(".worker-dot-pioneer")).to_have_count(1)
    expect(cof_label.locator(".worker-dot-settler")).to_have_count(1)
    assert cof_label.locator(".worker-dot-pioneer").evaluate("(e) => getComputedStyle(e).backgroundColor") != cof_label.locator(".worker-dot-settler").evaluate("(e) => getComputedStyle(e).backgroundColor")
    dw_label = row.locator(".need-option").filter(has=page.locator('input[data-need="DW"]'))
    expect(dw_label).to_have_count(1)
    expect(dw_label.locator(".worker-dots")).to_have_attribute("aria-label","Pionieri")
    expect(dw_label.locator(".worker-dot")).to_have_count(1)
    for worker_type in ("pioneer","settler"):
        legend_dot = row.locator(f".worker-legend .worker-dot-{worker_type}")
        expect(legend_dot).to_have_count(1)
        assert legend_dot.evaluate("(e) => getComputedStyle(e).backgroundColor") == cof_label.locator(f".worker-dot-{worker_type}").evaluate("(e) => getComputedStyle(e).backgroundColor")
    colors = row.locator(".worker-legend .worker-dot").evaluate_all("(els) => els.map(e => getComputedStyle(e).backgroundColor)")
    assert len(set(colors)) == 5, colors
    print("OK M25 v55: sola lista nella ricetta, legenda e due pallini COF distinti")
    dw = row.locator('[data-need="DW"]')
    expect(dw).to_be_checked()
    before = num(row.locator("[data-worker-net] strong").first.inner_text())
    dw.uncheck()
    expect(row).to_have_attribute("open","")
    after = num(row.locator("[data-worker-net] strong").first.inner_text())
    assert after > before, (before,after)
    assert "DW" not in row.locator("[data-worker-counted]").inner_text()
    expect(row.locator('[data-need="DW"]')).not_to_be_checked()
    assert page.locator('#productionView input[data-need="DW"]').evaluate_all("(els) => els.length > 0 && els.every(e => !e.checked)")
    print("OK M25: ricetta aperta, DW modifica netto, spunte sincronizzate")
    detail = row.locator("[data-worker-detail]")
    row.locator("details.info > summary").click()
    cof = row.locator('[data-need="COF"]')
    net_before = num(row.locator("[data-worker-net] strong").first.inner_text())
    cof.check()
    expect(row).to_have_attribute("open","")
    expect(row.locator("details.info")).to_have_attribute("open","")
    cof_detail = detail.locator(".worker-detail-item").filter(has_text="COF")
    expect(cof_detail).to_contain_text("Pionieri")
    expect(cof_detail).to_contain_text("0,5 unità/ciclo")
    ask = page.evaluate("async () => (await import('./js/state.js')).price('COF','ask')")
    assert abs(num(cof_detail.locator("strong").inner_text()) - ask*.5) < .02
    assert abs(net_before-num(row.locator("[data-worker-net] strong").first.inner_text())-ask*.5) < .03
    print("OK M25: COF, tipo, quantità e costo per ciclo")
    grn = row.locator('[data-need="GRN"]')
    net_before = row.locator("[data-worker-net] strong").first.inner_text()
    grn.check()
    expect(detail.locator(".worker-detail-item").filter(has_text="GRN")).to_contain_text("Coloni: non consumato dai lavoratori della ricetta")
    assert row.locator("[data-worker-net] strong").first.inner_text() == net_before
    grn.uncheck()
    cof.uncheck()
    print("OK M25: bene non pertinente distinto, netto invariato")
    ove = row.locator('[data-need="OVE"]')
    ove.check()
    expect(row.locator("[data-worker-net]")).to_contain_text("manca il prezzo di OVE")
    expect(row.locator("[data-worker-counted]")).to_contain_text("Selezionati ma non calcolabili: OVE")
    expect(detail.locator(".worker-detail-item").filter(has_text="OVE")).to_contain_text("prezzo Ask mancante")
    expect(row).to_have_attribute("open","")
    print("OK M25: prezzo mancante, netto non disponibile")
    nav("bilancioView")
    base = page.locator("#dashAuto .home-base").first
    expect(base.locator(".dash-auto-stats > div").nth(2).locator("strong")).to_have_text("—")
    expect(base.locator(".dash-auto-stats > div").nth(3).locator("strong")).to_have_text("—")
    print("OK M7: nessun netto inventato con prezzo mancante")
    row = open_recipe()
    expect(row.locator('[data-need="DW"]')).not_to_be_checked()
    expect(row.locator('[data-need="OVE"]')).to_be_checked()
    row.locator('[data-need="OVE"]').uncheck()
    nav("bilancioView")
    base = page.locator("#dashAuto .home-base").first
    values = base.locator(".dash-auto-stats > div > strong")
    assert values.count() == 4
    expected = page.evaluate("async () => (await import('./js/state.js')).price('RAT','ask')*47")
    assert abs(num(values.nth(2).inner_text())-expected) < .02
    assert abs(num(values.nth(0).inner_text())-num(values.nth(1).inner_text())-num(values.nth(2).inner_text())-num(values.nth(3).inner_text())) < .03
    expect(base.locator(".dash-auto-stats .micro-note")).to_contain_text("RAT")
    base.locator("summary").click()
    expect(base).to_contain_text("FIO Recurring: 1 sì, 0 no")
    expect(base).to_contain_text("giro")
    assert "." in values.nth(2).inner_text(), values.nth(2).inner_text()
    print("OK M7: costo RAT corretto, separatore migliaia, netto e Recurring")
    recurrence_missing[0] = True
    nav("profilesView")
    page.fill("#profileFioUser","tester")
    page.fill("#fioSessionKey",fixtures.KEY)
    page.click("#fioImportCompany")
    page.wait_for_function("document.getElementById('fioConnectionStatus').textContent.includes('Profilo')")
    nav("bilancioView")
    base = page.locator("#dashAuto .home-base").first
    base.locator("summary").click()
    expect(base).to_contain_text("ricorrenza non disponibile: periodo non ricorrente (stima)")
    expect(base).to_contain_text("FIO Recurring: 0 sì, 0 no, 1 non disponibile")
    print("OK M7: reimport con Recurring assente, stima esplicita")
    page.reload()
    row = open_recipe()
    expect(row.locator('[data-need="DW"]')).not_to_be_checked()
    expect(row.locator('[data-need="OVE"]')).not_to_be_checked()
    expect(row.locator(".worker-legend")).to_contain_text("Pionieri")
    expect(page.locator("#prodNeeds")).to_have_count(0)
    print("OK M25: preferenze e legenda mantenute dopo reload")
    nav("shipsView")
    cards = page.locator("#shipsResults .recipe-section")
    expect(cards).to_have_count(2)
    for i, wanted in enumerate([[(495.09,500),(281.39,500),(682,1500),(300,300)],[(309.8,500),(154.24,500),(1301,1500),(300,300)]]):
        card = cards.nth(i)
        expect(card.locator('[role="progressbar"]')).to_have_count(4)
        actual = []
        for v in card.locator(".ship-load-label strong").all_text_contents():
            left, right = v.split("/")
            actual.append((num(left),num(right.split()[0])))
        assert actual == wanted, (actual,wanted)
    cards.first.locator("[data-ship-cargo] summary").click()
    expect(cards.first.locator("[data-ship-cargo]")).to_contain_text("AL × 2")
    print("OK M28: otto valori attesi e carico espandibile")
    assert not errors, errors
    print("OK nessun errore di pagina")
    browser.close()
