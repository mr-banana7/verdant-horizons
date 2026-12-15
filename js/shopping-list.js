// M92: one chronological M71 event ledger for both domains, then a conditional
// integer packing proposal. Never infer a transfer from a ship arrival.
import { forecastBase, OLD_SNAPSHOT_MS } from "./stock-forecast.js";
import { previewPlans, requirementRows, reserveFor } from "./inventory.js";
import { cleanInventory } from "./inventory-schema.js";
import { inventoryScopes } from "./inventory-scope.js";
import { WORKER_INTERVAL_MS as DAY } from "./workforce-domain.js";
const finite=v=>Number.isFinite(v)&&v>=0;
const fresh=(t,now)=>Number.isFinite(t)&&t<=now&&now-t<=OLD_SNAPSHOT_MS;
export const validDays=d=>Number.isFinite(d)&&d>=0&&d<=14;
function dimensions(profile,ticker){
  const entries=inventoryScopes(profile).filter(e=>e.kind!=="unknown"&&!e.ambiguous);
  const items=entries.flatMap(e=>e.store.units||[]).filter(x=>x.ticker===ticker);
  return Object.fromEntries(["weight","volume"].map(k=>{
    const v=items.map(x=>x[k]).filter(finite);
    return [k,v.length&&v.every(x=>x===v[0])?v[0]:null];
  }));
}
function total(rows,k){
  let sum=0,known=0,partial=false;
  for(const row of rows){if(finite(row[k])){sum+=row[k];known++;}else partial=true;}
  return {value:partial&&!known?null:sum,partial};
}
// Capacity preview: same events, actual local load, hypothetical delivery now.
// Never fill in missing dimensions, or count future hypothetical stocks as actual.
function destinationCapacity(base,rows,timeline,profile,now){
  const s=base.stores?.length===1?base.stores[0]:null;
  if(!s||s.siteVerified!==true||!s.complete||!fresh(s.seenAt,now)||base.stocksObservationComplete!==true)return null;
  const stock={...base.stocks},events=[...timeline.map((x,i)=>({...x,seq:i})),...rows.map((r,i)=>({at:now,ticker:r.ticker,delta:r.quantity,seq:-rows.length+i,delivery:true}))].sort((a,b)=>a.at-b.at||a.seq-b.seq);
  const state={weight:s.weight,volume:s.volume},cap={weight:s.weightCapacity,volume:s.volumeCapacity};
  const valid={weight:finite(state.weight)&&finite(cap.weight),volume:finite(state.volume)&&finite(cap.volume)};
  const min={weight:valid.weight?cap.weight-state.weight:null,volume:valid.volume?cap.volume-state.volume:null};
  const receipt={weight:null,volume:null};
  for(const e of events){
    const qty=(stock[e.ticker]||0)+e.delta;
    if(qty< -1e-8){valid.weight=valid.volume=false;} // an earlier deficit makes later physical load uncertain
    stock[e.ticker]=Math.max(0,qty);
    const u=dimensions(profile,e.ticker);
    for(const k of ["weight","volume"]){
      if(!valid[k]||!finite(u[k])||!Number.isFinite(e.delta)){valid[k]=false;continue;}
      state[k]+=e.delta*u[k];
      if(state[k]< -1e-8){valid[k]=false;continue;}
      min[k]=Math.min(min[k],cap[k]-state[k]);
      if(e.delivery)receipt[k]=cap[k]-state[k];
    }
  }
  for(const k of ["weight","volume"]){if(!valid[k]){min[k]=null;receipt[k]=null;}else if(!rows.length)receipt[k]=null;}
  return {minimum:min,receipt,capacity:cap};
}
export function shoppingList(profile,siteId,now,{productionDays,workerDays,useStock=true,withPlans=false,price=()=>null}={}){
  if(!validDays(productionDays)||!validDays(workerDays))return {error:"Orizzonti non validi: da 0 a 14 giorni."};
  const snap=profile?.fioSnapshot,base=snap?.bases?.find(b=>b.siteId===siteId);
  if(!base)return {error:"Seleziona una base di destinazione."};
  const known=base.stocksKnown===true&&base.stocksObservationComplete===true&&base.stores?.length===1&&base.stores[0].siteVerified===true&&base.stores[0].complete===true;
  if(useStock&&!known)return {error:"Scorte locali o allocazione produttiva non verificabili; scegli esplicitamente senza scorte per una stima lorda."};
  const productionUntil=now+productionDays*DAY,workersUntil=now+workerDays*DAY,horizon=Math.max(productionUntil,workersUntil);
  const planned=withPlans?previewPlans(profile,now):{results:[],transfers:new Map()};
  const transfers=(planned.transfers.get(siteId)||[]).filter(e=>e.at<=horizon);
  const f=forecastBase(useStock?base:{...base,stocks:{},stocksKnown:true,stocksObservationComplete:true},now,Date.parse(snap.syncedAt),{horizon,productionUntil,workersUntil,transfers});
  const reserves=cleanInventory(profile.inventory).reserves;
  const reserve={get:t=>reserveFor(reserves,siteId,t),tickers:reserves.filter(r=>!r.siteId||r.siteId===siteId).map(r=>r.ticker)};
  const required=requirementRows(useStock?base.stocks:{},f.timeline||[],reserve,false);
  const rows=required.filter(r=>r.shortage>0).map(r=>{
    const quantity=Math.ceil(r.shortage),u=dimensions(profile,r.ticker),ask=price(r.ticker,"ask");
    return {ticker:r.ticker,quantity,stock:r.stock,required:r.required,first:r.first,unitWeight:u.weight,unitVolume:u.volume,
      weight:finite(u.weight)?quantity*u.weight:null,volume:finite(u.volume)?quantity*u.volume:null,cost:finite(ask)?quantity*ask:null};
  });
  const issues=[...f.issues];
  if(productionDays>0&&(!base.lines?.length||base.lines.some(l=>l.ordersKnown!==true)))issues.push("Code assenti o incomplete: lista non esaustiva");
  if(rows.some(r=>!Number.isSafeInteger(r.quantity)))return {error:"Quantità oltre il limite numerico rappresentabile: verifica dati e orizzonti."};
  if(snap.productionStatus!==200||snap.productionComplete!==true)issues.push("Perimetro produzione incompleto");
  if(!known||!fresh(base.stores?.[0]?.seenAt,now))issues.push("Scorte locali incomplete o vecchie");
  if(withPlans&&planned.results.some(x=>x.plan.siteId===siteId&&x.status!=="condizionale"))issues.push("Piani non applicati: riconferma necessaria");
  if(!useStock)issues.push("Scenario senza uso delle scorte locali; arrivi e consumi sempre condizionali");
  return {rows,issues,siteId,horizon,productionDays,workerDays,useStock,withPlans,totals:{weight:total(rows,"weight"),volume:total(rows,"volume"),cost:total(rows,"cost")},capacity:known?destinationCapacity(base,rows,f.timeline||[],profile,now):null};
}
export function allocateCargo(rows,ships,now){
  const seen=new Set(),duplicates=new Set();
  for(const s of ships)if(s?.cargo?.id){if(seen.has(s.cargo.id))duplicates.add(s.cargo.id);seen.add(s.cargo.id);}
  seen.clear();
  const states=[];
  for(const ship of ships){
    const c=ship?.cargo,id=c?.id;
    if(!id||seen.has(id))continue;seen.add(id);
    const known=!duplicates.has(id)&&fresh(c.seenAt,now)&&[c.weight,c.volume,c.weightCapacity,c.volumeCapacity].every(finite)&&c.weight<=c.weightCapacity&&c.volume<=c.volumeCapacity;
    states.push({id,name:ship.registration||id,known,weight:known?Math.max(0,c.weightCapacity-c.weight):null,volume:known?Math.max(0,c.volumeCapacity-c.volume):null,items:[]});
  }
  const residual=[];
  for(const row of rows){
    if(!Number.isSafeInteger(row.quantity)||row.quantity<0||!finite(row.unitWeight)||!finite(row.unitVolume)){
      residual.push({ticker:row.ticker,quantity:row.quantity,reason:"Dati quantità/dimensioni N/D"});continue;
    }
    let left=row.quantity;
    for(const s of states){
      if(!s.known||!left)continue;
      const n=Math.max(0,Math.min(left,row.unitWeight===0?left:Math.floor(s.weight/row.unitWeight),row.unitVolume===0?left:Math.floor(s.volume/row.unitVolume)));
      if(n){s.items.push({ticker:row.ticker,quantity:n});s.weight-=n*row.unitWeight;s.volume-=n*row.unitVolume;left-=n;}
    }
    if(left)residual.push({ticker:row.ticker,quantity:left,reason:"Non allocato dalla proposta; impossibilità globale non dimostrata"});
  }
  return {ships:states,residual};
}
