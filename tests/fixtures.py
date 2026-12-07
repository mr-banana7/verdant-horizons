import json
EX = {"IC1": 1.0, "NC1": 1.3, "CI1": 0.9, "AI1": 1.1}
MATS = [("BEA","proteinBeans"),("H2O","water"),("RAT","basicRations"),("GRN","grain"),("DW","drinkingWater"),("NS","nutrientSolution"),("C","carbon"),("HCP","hydrocarbonPlants")]
BASE = {"BEA":90,"H2O":40,"RAT":180,"GRN":75,"DW":95,"NS":60,"C":120,"HCP":70}
DOWNLOADS=[0]
def exchange_all():
    DOWNLOADS[0]+=1
    bump=1+0.02*(DOWNLOADS[0]-1)
    out=[]
    for ex,f in EX.items():
        for i,(t,_) in enumerate(MATS):
            if ex=="AI1" and t=="C": continue
            b=BASE[t]*f*(bump if t!="H2O" else 1/bump)
            out.append({"MaterialTicker":t,"ExchangeCode":ex,"Bid":round(b,2),"Ask":round(b*1.08,2) if not (ex=="NC1" and t=="NS") else None,"Demand":1000+i*37,"Supply":800+i*53,"Timestamp":"2026-11-18T10:00:00Z"})
    return out
def materials(): return [{"Ticker":t,"Name":n} for t,n in MATS]
def stations(): return [{"ComexCode":"IC1","Name":"Hortus Station"},{"ComexCode":"NC1","Name":"Moria Station"},{"ComexCode":"CI1","Name":"Benten Station"},{"ComexCode":"AI1","Name":"Antares Station"}]
def recipes():
    R=[("FRM","1xH2O=>4xGRN",[("H2O",1)],[("GRN",4)],12*3600e3),
       ("FRM","4xH2O=>12xBEA",[("H2O",4)],[("BEA",12)],15*3600e3),
       ("FP","1xBEA 1xGRN 1xDW=>10xRAT",[("BEA",1),("GRN",1),("DW",1)],[("RAT",10)],6*3600e3),
       ("FP","10xH2O=>7xDW",[("H2O",10)],[("DW",7)],4.5*3600e3),
       ("RIG","=>40xH2O",[],[("H2O",40)],4*3600e3),
       ("HYF","1xNS=>4xHCP",[("NS",1)],[("HCP",4)],None),
       ("INC","4xHCP=>4xC",[("HCP",4)],[("C",4)],8*3600e3)]
    return [{"BuildingTicker":b,"RecipeName":n,"Inputs":[{"Ticker":t,"Amount":a} for t,a in i],"Outputs":[{"Ticker":t,"Amount":a} for t,a in o],"TimeMs":ms} for b,n,i,o,ms in R]
def cxpc(t):
    rows=[]; d0=1760054400000
    for k in range(95):
        traded=(k*37+len(t)*11)%400+20
        rows.append({"Interval":"DAY_ONE","DateEpochMs":d0+k*86400000,"Traded":traded,"Volume":traded*BASE.get(t,50)*(1+(k%7)/50)})
        rows.append({"Interval":"HOUR_ONE","DateEpochMs":d0+k*86400000,"Traded":1,"Volume":1})
    return rows
def book(t,ex):
    b=BASE.get(t,50)*EX.get(ex,1)
    return {"BuyingOrders":[{"ItemCost":round(b-i,2),"ItemCount":10*i+5} for i in range(7)],"SellingOrders":[{"ItemCost":round(b*1.08+i,2),"ItemCount":8*i+3} for i in range(6)]}
KEY="0123456789abcdef0123456789abcdef"
def route(path, auth):
    if path=="/exchange/all": return 200, exchange_all()
    if path=="/material/allmaterials": return 200, materials()
    if path=="/exchange/station": return 200, stations()
    if path=="/global/comexexchanges": return 200, []
    if path=="/recipes/allrecipes": return 200, recipes()
    if path.startswith("/exchange/cxpc/"): return 200, cxpc(path.split("/")[-1].split(".")[0])
    if path.startswith("/exchange/"):
        t,ex=path.split("/")[-1].split("."); return 200, book(t,ex)
    if auth!=KEY: return 401, None
    if path=="/auth": return 200, {"UserName":"tester"}
    if path=="/sites/tester": return 200, [{"PlanetName":"Promitor","SiteId":"s1","Buildings":[{"BuildingTicker":"FRM"},{"BuildingTicker":"FRM"},{"BuildingTicker":"RIG"},{"BuildingTicker":"FP"}]}]
    if path=="/storage/tester": return 200, storage()
    if path=="/production/tester": return 200, production()
    if path=="/user/tester": return 200, {"CompanyName":"Test Corp"}
    return 404, None

NOW=1795033800000  # 2026-11-18T21:30:00+01:00, the harness clock
H=3600000
def order(rec, i, o, dur_h, started=None, completion=None, recurring=False, halted=False):
    return {"StandardRecipeName":rec,"Inputs":[{"MaterialTicker":t,"MaterialAmount":a} for t,a in i],"Outputs":[{"MaterialTicker":t,"MaterialAmount":a} for t,a in o],
            "DurationMs":int(dur_h*H),"StartedEpochMs":started,"CompletionEpochMs":completion,"CompletedPercentage":None,"Recurring":recurring,"IsHalted":halted,"CreatedEpochMs":NOW-50*H}
def production():
    return [
      {"SiteId":"s1","PlanetName":"Promitor","PlanetNaturalId":"UV-351a","Type":"FRM","Capacity":2,"Efficiency":1.0,"Condition":1.0,"Orders":[
         order("FRM:4xH2O=>12xBEA",[("H2O",4)],[("BEA",12)],15,NOW-3*H,NOW+12*H),
         order("FRM:1xH2O=>4xGRN",[("H2O",1)],[("GRN",4)],12,NOW-11.3*H,NOW+0.7*H),
         order("FRM:1xH2O=>4xGRN",[("H2O",1)],[("GRN",4)],12),
      ]},
      {"SiteId":"s1","PlanetName":"Promitor","PlanetNaturalId":"UV-351a","Type":"RIG","Capacity":1,"Efficiency":1.0,"Condition":1.0,"Orders":[
         order("RIG:=>40xH2O",[],[("H2O",40)],4,NOW-1*H,NOW+3*H,recurring=True),
      ]},
      {"SiteId":"s1","PlanetName":"Promitor","PlanetNaturalId":"UV-351a","Type":"FP","Capacity":1,"Efficiency":1.0,"Condition":1.0,"Orders":[
         order("FP:1xBEA-1xGRN-1xDW=>10xRAT",[("BEA",1),("GRN",1),("DW",1)],[("RAT",10)],6,NOW-5.5*H,NOW+0.5*H),
      ]},
    ]
def storage():
    return [{"StorageId":"a"*32,"AddressableId":"s1","Name":"Promitor","Type":"STORE","StorageItems":[
              {"MaterialTicker":"H2O","MaterialAmount":120},{"MaterialTicker":"DW","MaterialAmount":15},{"MaterialTicker":"BEA","MaterialAmount":2}]},
            {"StorageId":"b"*32,"AddressableId":"sh1","Name":"Ship","Type":"SHIP_STORE","StorageItems":[{"MaterialTicker":"RAT","MaterialAmount":50}]}]


# ---- percorsi e avvio del browser, comuni a tutti i test ----
import os as _os, re as _re
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
SITE = ROOT
CUR = int(_re.search(r"APP_VERSION\s*=\s*(\d+)", open(_os.path.join(ROOT, "js", "version.js")).read()).group(1))
NEXT = CUR + 1
LAUNCH = {"args": ["--no-sandbox"]}
if _os.environ.get("CHROME_PATH"):
    LAUNCH["executable_path"] = _os.environ["CHROME_PATH"]
