// M77–M81: pure inventory, conditional transfer and chronological requirement calculations.
import { forecastBase } from "./stock-forecast.js";
import { WORKER_INTERVAL_MS } from "./workforce-domain.js";
import { cleanInventory } from "./inventory-schema.js";
import { isTicker } from "./ticker.js";

const DAY=WORKER_INTERVAL_MS, OLD=6*3600e3, EPS=1e-8;
const nonnegative=x=>Number.isFinite(x)&&x>=0;
const fresh=(t,now)=>Number.isFinite(t)&&t<=now&&now-t<=OLD;
export const snapshotToken=p=>p?.fioSnapshot?String(p.fioSyncedAt||p.fioSnapshot.syncedAt)+":"+String(p.inventoryRevision||0):null;
export const reserveFor=(reserves,siteId,ticker)=>reserves.find(r=>r.siteId===siteId&&r.ticker===ticker)?.amount??reserves.find(r=>r.siteId===""&&r.ticker===ticker)?.amount??0;
const amounts=items=>{
  const out=Object.create(null);
  for(const x of items||[])if(isTicker(x.ticker)&&nonnegative(x.amount))out[x.ticker]=(out[x.ticker]||0)+x.amount;
  return out;
};
const dims=(items,ticker)=>{
  const candidates=(items||[]).filter(x=>x.ticker===ticker&&nonnegative(x.weight)&&nonnegative(x.volume));
  if(!candidates.length||candidates.some(x=>x.weight!==candidates[0].weight||x.volume!==candidates[0].volume))return null;
  return {weight:candidates[0].weight,volume:candidates[0].volume};
};
const completeItems=items=>Array.isArray(items)&&items.every(x=>x&&isTicker(x.ticker)&&nonnegative(x.amount));
const load=s=>({weight:s?.weight??null,volume:s?.volume??null});
const capacities=s=>({weight:s?.weightCapacity??null,volume:s?.volumeCapacity??null});
const changed=(before,u,n)=>Object.fromEntries(["weight","volume"].map(k=>[k,nonnegative(before[k])&&nonnegative(u?.[k])&&before[k]+n*u[k]>=-EPS?Math.max(0,before[k]+n*u[k]):null]));
const fits=(after,cap)=>["weight","volume"].every(k=>nonnegative(after[k])&&nonnegative(cap[k])&&after[k]<=cap[k]+EPS);
const dimensionKnown=(before,cap)=>["weight","volume"].every(k=>nonnegative(before[k])&&nonnegative(cap[k]));
const timeOf=p=>Date.parse(p?.fioSyncedAt||p?.fioSnapshot?.syncedAt||"");

// Each plan is a single conditional leg (warehouse <-> ship), not a claim of flight
// association. Re-import invalidates every plan, including those in the future.
// A later leg uses only earlier valid legs in the same explicitly selected scenario.
export function previewPlans(profile,now,rawPlans=cleanInventory(profile?.inventory).plans){
  const bases=profile?.fioSnapshot?.bases||[], ships=profile?.fioShips?.ships||[], token=snapshotToken(profile);
  const transfers=new Map(), shipStates=new Map(), results=[];
  const ordered=[...rawPlans].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  for(const plan of ordered){
    const row={plan,status:"non determinabile",reason:"",before:null,after:null};
    results.push(row);
    const reject=reason=>{row.reason=reason;};
    if(!token||plan.snapshot!==token){reject("Nuova rilevazione o backup: riconferma il piano, non applicato.");continue;}
    if(plan.at<now){reject("Orario trascorso: verifica in gioco e reimporta; non applicato.");continue;}
    if(plan.at>now+14*DAY){reject("Oltre l’orizzonte massimo di anteprima (14 giorni): non applicato.");continue;}
    const b=bases.find(x=>x.siteId===plan.siteId), store=b?.stores?.find(s=>s.id===plan.storeId);
    const candidates=ships.filter(x=>x.cargo?.id===plan.shipId);
    const ship=candidates.length===1?candidates[0]:null,cargo=ship?.cargo;
    if(!b||!store||store.siteVerified!==true||!cargo||!store.complete||b.stocksObservationComplete!==true||!completeItems(store.items)||!completeItems(cargo.items)){
      reject("Magazzino/stiva o inventario non verificabili; reimporta FIO.");continue;
    }
    if(!fresh(store.seenAt,now)||!fresh(cargo.seenAt,now)){reject("Rilevazioni vecchie o senza timestamp: aggiornare FIO.");continue;}
    const current=shipStates.get(plan.shipId)||{stock:amounts(cargo.items),load:load(cargo),units:[...cargo.items]};
    const earlier=transfers.get(b.siteId)||[];
    // Same-time competing moves are not assigned an arbitrary priority.
    if(ordered.some(x=>x!==plan&&x.snapshot===token&&x.at===plan.at&&(x.shipId===plan.shipId||x.storeId===plan.storeId))){
      reject("Trasferimenti simultanei sullo stesso deposito: specifica orari distinti.");continue;
    }
    const sign=plan.direction==="load"?-1:1;
    const sourceUnits=sign<0?store.units:current.units;
    const destUnits=sign<0?current.units:store.units;
    const u=dims(sourceUnits,plan.ticker)||dims(destUnits,plan.ticker);
    const other=dims(destUnits,plan.ticker);
    if(!u||other&&(u.weight!==other.weight||u.volume!==other.volume)){reject("Dimensioni unitarie assenti o incoerenti.");continue;}
    if(b.stores.length!==1){row.before={store:load(store),ship:current.load};row.after={store:changed(row.before.store,u,sign*plan.amount),ship:changed(row.before.ship,u,-sign*plan.amount)};reject("Anteprima isolata dalle rilevazioni: più magazzini, allocazione della produzione non verificata; piano conservato ma non applicato alla previsione.");continue;}
    const f=forecastBase(b,now,timeOf(profile),{horizon:plan.at,transfers:earlier});
    row.capacity={store:capacities(store),ship:capacities(cargo)};
    const storeBefore=f.load, shipBefore=current.load;
    row.before={store:storeBefore,ship:shipBefore};
    const storeAfter=changed(storeBefore,u,sign*plan.amount), shipAfter=changed(shipBefore,u,-sign*plan.amount);
    row.after={store:storeAfter,ship:shipAfter};
    const have=sign<0?(f.stocks[plan.ticker]||0):(current.stock[plan.ticker]||0);
    if(have+EPS<plan.amount){reject("Quantità insufficiente nello scenario; piano non applicato.");continue;}
    if(!dimensionKnown(storeBefore,capacities(store))||!dimensionKnown(shipBefore,capacities(cargo))){reject("Capacità o peso/volume previsti non determinabili.");continue;}
    if(!fits(storeAfter,capacities(store))||!fits(shipAfter,capacities(cargo))){reject("Superamento capacità peso/volume; piano non applicato.");continue;}
    const deficit=f.issues.some(x=>/deficit|carenza possibile precedente/.test(x));
    const uncertain=profile.fioSnapshot.productionStatus!==200||profile.fioSnapshot.productionComplete!==true||f.issues.some(x=>/incompleti|non determinabile|ordine non|precedente alla rilevazione|scorte assenti|vecchie|ignoto: riferimento/.test(x))||(sign<0&&deficit);
    if(uncertain||f.limits.some(x=>x.kind==="capacity")){reject("Eventi o disponibilità precedenti incerti; piano non applicato.");continue;}
    row.status="condizionale";row.reason="Solo ipotesi: verifica posizione, orario e disponibilità in gioco."+(deficit?" Carenze precedenti non annullate dal rifornimento; esito produttivo incerto.":"");
    const event={classification:"condizionale",storeId:store.id,ticker:plan.ticker,amount:sign*plan.amount,at:plan.at,...u};
    transfers.set(b.siteId,[...earlier,event]);
    const next={stock:{...current.stock,[plan.ticker]:(current.stock[plan.ticker]||0)-sign*plan.amount},load:shipAfter,units:[...current.units,{ticker:plan.ticker,...u}]};
    shipStates.set(plan.shipId,next);
  }
  return {results,transfers};
}

// Minimum initial requirement = maximum chronological drawdown, not ending balance.
// Allocate only the increment in required initial stock to the event causing it;
// then reserve and excess. Categories never sum to more than initial stock.
export function requirementRows(stocks,timeline,reserve,complete=true){
  const tickers=new Set([...Object.keys(stocks||{}),...(timeline||[]).map(e=>e.ticker)]);
  for(const t of reserve.tickers||[])tickers.add(t);
  const result=[];
  for(const ticker of [...tickers].sort()){
    const raw=stocks?.[ticker], stock=raw===undefined?0:nonnegative(raw)?raw:null;
    const reserved=reserve.get(ticker),events=(timeline||[]).filter(e=>e.ticker===ticker);
    let balance=0,min=0,production=0,workers=0,transfer=0,required={production:0,workers:0,transfer:0},first=null;
    for(const e of events){
      balance+=e.delta;
      if(e.delta<0){
        if(e.kind==="production")production-=e.delta;
        if(e.kind==="workers")workers-=e.delta;
        if(e.kind==="transfer")transfer-=e.delta;
      }
      if(balance<min){
        const increase=min-balance;
        if(Object.hasOwn(required,e.kind))required[e.kind]+=increase;
        min=balance;
      }
      if(stock!==null&&first===null&&stock+balance+EPS<reserved)first=e.at;
    }
    const enough=complete&&stock!==null;
    const need=Math.max(0,-min)+reserved;
    const shortage=stock===null?null:Math.max(0,need-stock);
    const excess=enough&&shortage<=EPS?Math.max(0,stock-need):null;
    const allocation={production:0,workers:0,transfer:0,reserve:0,excess:0,unknown:stock??0};
    if(enough){
      let left=stock;
      for(const k of ["production","workers","transfer"]){allocation[k]=Math.min(left,required[k]);left-=allocation[k];}
      allocation.reserve=Math.min(left,reserved);left-=allocation.reserve;
      allocation.excess=excess??0;allocation.unknown=Math.max(0,left-allocation.excess);
    }
    result.push({ticker,stock,reserve:reserved,production,workers,transfer,required:need,shortage,first,excess,complete:enough,allocation});
  }
  return result;
}

export function inventoryReport(profile,now,{days=7,withPlans=false}={}){
  const snap=profile?.fioSnapshot, prefs=cleanInventory(profile?.inventory);
  const horizon=now+Math.max(1,Math.min(14,days))*DAY;
  const plans=withPlans?previewPlans(profile,now):{results:[],transfers:new Map()};
  return (snap?.bases||[]).map(base=>{
    const stores=base.stores||[], f=forecastBase(base,now,timeOf(profile),{horizon,transfers:plans.transfers.get(base.siteId)||[]});
    const reserve={get:t=>reserveFor(prefs.reserves,base.siteId,t),tickers:prefs.reserves.filter(r=>!r.siteId||r.siteId===base.siteId).map(r=>r.ticker)};
    // Never label a quantity potentially removable when the event list, stock
    // observation, worker demands, or upstream production are uncertain.
    const essentialIssue=f.issues.some(x=>!/prelievi a lotti|trasferimento ipotetico/.test(x));
    const unresolvedPlan=withPlans&&plans.results.some(x=>x.plan.siteId===base.siteId&&x.status!=="condizionale");
    const complete=snap.productionStatus===200&&snap.productionComplete===true&&base.stocksKnown===true&&base.stocksObservationComplete===true&&stores.length===1&&stores[0].siteVerified===true&&stores[0].complete===true&&fresh(stores[0].seenAt,now)&&!essentialIssue&&!unresolvedPlan&&!f.limits.some(x=>x.kind==="capacity");
    const rows=requirementRows(base.stocks,f.timeline||[],reserve,complete);
    for(const r of rows)if(r.stock!==null&&r.stock<r.reserve)r.first=now;
    // If snapshot inventory is absent, a missing ticker is not a measured zero.
    if(!base.stocksKnown||base.stocksObservationComplete!==true)for(const r of rows)if(!Object.hasOwn(base.stocks||{},r.ticker)){r.stock=null;r.shortage=null;r.excess=null;r.complete=false;}
    return {base,forecast:f,rows,complete,horizon,withPlans};
  });
}

export function inventoryValues(items,price,complete=true){
  let bid=0,ask=0,bidKnown=0,askKnown=0,bidPartial=!complete,askPartial=!complete;
  for(const x of items||[]){
    if(!nonnegative(x.amount)){bidPartial=askPartial=true;continue;}
    if(x.amount===0){bidKnown++;askKnown++;continue;}
    const b=price(x.ticker,"bid"),a=price(x.ticker,"ask");
    if(nonnegative(b)){bid+=x.amount*b;bidKnown++;}else bidPartial=true;
    if(nonnegative(a)){ask+=x.amount*a;askKnown++;}else askPartial=true;
  }
  return {bid:bidPartial&&!bidKnown?null:bid,ask:askPartial&&!askKnown?null:ask,bidPartial,askPartial};
}
export function baseItems(b){return Object.entries(b?.stocks||{}).filter(([ticker,amount])=>isTicker(ticker)&&nonnegative(amount)).map(([ticker,amount])=>({ticker,amount}));}

/** N85: initially removable stock only. Unit dimensions must agree across observations. */
export function releasableSpace(report){
  const units=(report.base.stores||[]).flatMap(s=>s.units||[]);
  const result={weight:null,volume:null,weightPartial:!report.complete,volumePartial:!report.complete};
  if(!report.complete)return result;
  for(const k of ["weight","volume"]){
    let total=0,known=0,unknown=false;
    for(const row of report.rows){
      if(!row.complete){unknown=true;continue;}
      if(row.excess===null&&row.shortage>0)continue; // known deficit: no initially removable quantity
      if(!nonnegative(row.excess)){unknown=true;continue;}
      if(!row.excess)continue;
      const candidates=units.filter(x=>x.ticker===row.ticker).map(x=>x[k]);
      if(!candidates.length||candidates.some(v=>!nonnegative(v)||v!==candidates[0])){unknown=true;continue;}
      total+=row.excess*candidates[0];known++;
    }
    result[k]=unknown&&!known?null:total;
    result[k+"Partial"]=unknown;
  }
  return result;
}
