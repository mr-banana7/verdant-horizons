// M69/M89: one operational projection, pure and independent of UI, prices and notifications.
import { scheduleLine, lineDeadlines } from "./production-events.js";
import { forecastBase, OLD_SNAPSHOT_MS } from "./stock-forecast.js";
import { demandComplete, WORKER_INTERVAL_MS } from "./workforce-domain.js";
import { homeSettingsFor } from "./home-preferences.js";

const H=3600000, HORIZON=14*WORKER_INTERVAL_MS;
const fresh=(t,now)=>Number.isFinite(t)&&t<=now&&now-t<=OLD_SNAPSHOT_MS;
function lineProjection(line,now,since) {
  const s=scheduleLine(line,now,since), deadlines=lineDeadlines(line,s,now);
  const known=deadlines.first!==null && !s.ambiguous && !s.truncated && !s.uncertainActive &&
    line.ordersKnown===true && line.capacityKnown===true && line.fioOrders===line.orders.length &&
    !s.halted && !s.flags.unknown && (!line.orders.length||Number.isFinite(line.efficiency));
  const idle=[];
  if(known&&!(s.stopped&&s.queued)){
    const ends=Array(s.slots).fill(now);
    for(const it of s.items)ends[it.slot]=Math.max(ends[it.slot],it.end);
    for(const [slot,end] of ends.entries()){
      if(s.recurring&&end>now+HORIZON)continue;
      if(!Number.isFinite(end))continue;
      idle.push({slot,at:end,classification:!line.orders.length&&fresh(line.seenAt,now)?"rilevato":"previsto"});
    }
  }
  return {line,s,deadlines,idle,known,warnings:[]};
}
function workerKinds(base,ticker){
  const kinds=new Set();
  for(const t of base.workers?.types||[])if(t.population!==0)
    for(const n of t.needs||[])if(n.ticker===ticker&&n.perInterval>0)
      kinds.add(n.essentialKnown===false?"ignoto":n.essential?"essenziale":"lusso");
  return [...kinds];
}
function grouped(rows){
  const groups=new Map();
  for(const r of rows){
    const key=r.kind==="idle"?"idle:"+r.lineIndex+":"+r.at:"material:"+r.ticker+":"+r.at;
    if(!groups.has(key))groups.set(key,{...r,lines:[],kinds:[],idleCount:0,productionMissing:null,workerMissing:null,productionRequired:null,workerRequired:null,available:null});
    const g=groups.get(key);
    if(r.lineIndex!=null&&!g.lines.includes(r.lineIndex))g.lines.push(r.lineIndex);
    if(!g.kinds.includes(r.kind))g.kinds.push(r.kind);
    if(r.kind==="idle")g.idleCount++;
    else {
      const field=r.kind==="workers"?"worker":"production";
      g[field+"Missing"]=Math.max(g[field+"Missing"]??0,r.missing);
      if(Number.isFinite(r.required))g[field+"Required"]=Math.max(g[field+"Required"]??0,r.required);
      if(Number.isFinite(r.available))g.available=g.available===null?r.available:Math.min(g.available,r.available);
    }
    if(r.workerKinds)g.workerKinds=[...new Set([...(g.workerKinds||[]),...r.workerKinds])];
  }
  const rank={rilevato:0,previsto:1,condizionale:2,ignoto:3};
  return [...groups.values()].sort((a,b)=>(rank[a.classification]??3)-(rank[b.classification]??3)||a.at-b.at);
}
export function operationalModel(snapshot,preferences,now) {
  if(!snapshot)return {bases:[],complete:false};
  const since=Date.parse(snapshot.syncedAt);
  const bases=(snapshot.bases||[]).map(base=>{
    const settings=homeSettingsFor(preferences,base.siteId), issues=new Set();
    if(!fresh(since,now))issues.add("Import FIO vecchio o non disponibile");
    const records=base.lines.map(l=>lineProjection(l,now,since));
    if(snapshot.productionStatus!==200||snapshot.productionComplete!==true||!records.length)issues.add("Perimetro delle code non completamente verificabile");
    if(records.some(r=>!r.known||!fresh(r.line.seenAt,now)))issues.add("Code o ultima rilevazione di gioco incomplete/incerte");
    const horizon=now+HORIZON;
    if(Object.values(settings).some(v=>v?.enabled&&v.hours*H>HORIZON))issues.add("Anticipo oltre i 14 giorni verificabili: proiezione parziale");
    const forecast=forecastBase(base,now,since,{horizon,detailedWarnings:true});
    const without=forecastBase(base,now,since,{horizon,detailedWarnings:true,withWorkers:false});
    const hasWorkers=!!base.workers&&!base.workers.incomplete&&!!base.workers.types?.length&&base.workers.types.every(demandComplete);
    const stockComplete=base.stocksKnown===true&&base.stocksObservationComplete===true;
    const stores=base.stores||[], allocation=stores.length===1&&stores[0].siteVerified===true;
    if(!stockComplete||!allocation||!fresh(stores[0]?.seenAt,now))issues.add("Scorte, allocazione locale o rilevazione magazzino incomplete");
    if(!hasWorkers||!fresh(base.workers?.seenAt,now))issues.add("Fabbisogni o rilevazione lavoratori incompleti");
    if(forecast.issues.some(x=>/eventi produttivi incompleti|ordine non determinabile|limite prelievi|avvio stimato precedente/.test(x)))issues.add("Cronologia non completamente determinabile");
    // A previous simulated shortage can have been replenished. It does not
    // establish a current shortage, nor prove that an interrupted order resumed.
    if(forecast.issues.includes("carenza possibile precedente alla previsione corrente"))issues.add("Carenze stimate precedenti: esito e ripresa effettivi non verificabili; avvisi solo per eventi da ora in poi.");
    const production=forecast.warnings.filter(w=>!w.worker).map(w=>({...w,
      workerNeed:workerKinds(base,w.ticker).length>0,
      byWorkers:!without.warnings.some(x=>!x.worker&&x.ticker===w.ticker&&x.line===w.line&&x.order===w.order),
      classification:stockComplete&&allocation&&w.at>=now?"condizionale":"ignoto"}));
    records.forEach(r=>{r.warnings=production.filter(w=>w.line===r.line);});
    const enabled=(kind,at)=>settings[kind].enabled&&at<=now+Math.min(settings[kind].hours*H,HORIZON);
    const rows=[];
    for(const [lineIndex,r] of records.entries()){
      for(const w of r.warnings)if(enabled("production",w.at))rows.push({...w,kind:"production",lineIndex});
      for(const idle of r.idle)if(enabled("idle",idle.at)&&!r.warnings.some(w=>enabled("production",w.at)&&w.at<=idle.at))
        rows.push({...idle,kind:"idle",lineIndex});
    }
    for(const w of forecast.warnings.filter(w=>w.worker&&enabled("workers",w.at))){
      const kinds=workerKinds(base,w.ticker);
      if(kinds.includes("ignoto")||kinds.includes("essenziale")&&settings.essential||kinds.includes("lusso")&&settings.luxury)
        rows.push({...w,kind:"workers",workerKinds:kinds,classification:hasWorkers&&stockComplete&&allocation&&w.at>=now?"condizionale":"ignoto"});
    }
    return {base,records,settings,forecast,hasWorkers,issues:[...issues],warnings:grouped(rows),complete:issues.size===0};
  });
  return {bases,complete:bases.length>0&&bases.every(b=>b.complete)};
}
