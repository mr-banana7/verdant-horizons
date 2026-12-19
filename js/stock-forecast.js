import { isTicker } from "./ticker.js";
import { WORKER_INTERVAL_MS, demandComplete } from "./workforce-domain.js";
import { productionEvents } from "./production-events.js";

export const OLD_SNAPSHOT_MS = 6 * 3600e3;

/**
 * Estimate: materials that run out before an order can start (M3). Starts from the FIO stocks of
 * the base and moves all its lines on with simulateLine: orders already running have consumed
 * their inputs, estimated orders consume them when they start, every order that ends adds its
 * products (only those ending after the stocks were read: earlier ones are already in them).
 * M61: pessimistic regular-cycle scenario, rounded-up batches per category every 24 h.
 * Actual delay, grouping and exceptional events unknown; no simultaneous actual withdrawal assumed.
 * A warning that only appears because of the
 * workers has byWorkers = true. Without workers data nothing is subtracted (and the card says so).
 * Reports the first shortage of each material. It does not know about orders added in the game
 * after the last FIO update.
 */
// M71: project shared M49 events from the stock observation, without manufacturing
// transfers, negative stocks or a restart time. Scheduled and constrained are independent
// scenarios; a constrained interruption invalidates subsequent starts on that line.
export function forecastBase(base, now, since, {horizon=now+14*WORKER_INTERVAL_MS, constrained=false, withWorkers=true, transfers=[], threshold=null, detailedWarnings=false, productionUntil=null, workersUntil=null}={}) {
  const issues=new Set(), events=[], warnings=[], limits=[], completed=[], started=[], blocked=new Set(), skipped=new Set(), startedItems=new Set(), timeline=[];
  const stores=base.stores||[], store=stores.length===1?stores[0]:null;
  const stockAt=store?.seenAt;
  const anchor=Number.isFinite(stockAt)&&stockAt<=now?stockAt:Number.isFinite(since)&&since<=now?since:now;
  const stocks={...base.stocks};
  const known=base.stocksKnown===true;
  if(!known||base.stocksObservationComplete!==true)issues.add("scorte assenti o incomplete");
  if(!Number.isFinite(stockAt)||stockAt>now)issues.add("timestamp magazzino ignoto: riferimento import (stima)");
  else if(now-stockAt>OLD_SNAPSHOT_MS)issues.add("scorte FIO vecchie");
  if(stores.length!==1||!store?.id)issues.add("capacità per singolo magazzino non determinabile");
  const unit=new Map(), conflicts=new Set();
  for(const x of stores.flatMap(s=>s.units||[])){
    const old=unit.get(x.ticker);
    if(old&&(old.weight!==x.weight||old.volume!==x.volume))conflicts.add(x.ticker);
    else unit.set(x.ticker,x);
  }
  for(const x of transfers)if(x?.classification==="condizionale"&&x.storeId===store?.id&&isTicker(x.ticker)&&Number.isFinite(x.weight)&&x.weight>=0&&Number.isFinite(x.volume)&&x.volume>=0){
    const old=unit.get(x.ticker);
    if(old&&(old.weight!==x.weight||old.volume!==x.volume))conflicts.add(x.ticker);
    else if(!old)unit.set(x.ticker,{ticker:x.ticker,weight:x.weight,volume:x.volume});
  }
  for(const t of conflicts)unit.delete(t);
  const load={weight:store?.weight??null,volume:store?.volume??null};
  const capacity={weight:store?.weightCapacity??null,volume:store?.volumeCapacity??null};
  const flagged=new Set();
  const checkCapacity=(at)=>{
    for(const k of ["weight","volume"]){
      if(load[k]===null||capacity[k]===null){issues.add("peso/volume o capacità non determinabili");continue;}
      if(load[k]>capacity[k]+1e-8&&!flagged.has(k)){flagged.add(k);limits.push({dimension:k,at,load:load[k],capacity:capacity[k],classification:at===anchor&&at===stockAt?"rilevato":"condizionale",kind:"capacity"});}
      if(Number.isFinite(threshold)&&threshold>0&&threshold<1&&capacity[k]>0&&load[k]>=capacity[k]*threshold&&!flagged.has(k+":threshold")){
        flagged.add(k+":threshold");limits.push({dimension:k,at,load:load[k],capacity:capacity[k],classification:at===anchor&&at===stockAt?"rilevato":"condizionale",kind:"threshold"});
      }
    }
  };
  const change=(ticker,delta)=>{
    if(!delta)return;
    stocks[ticker]=Math.max(0,(stocks[ticker]||0)+delta);
    for(const k of ["weight","volume"]){
      const u=unit.get(ticker)?.[k];
      if(load[k]===null||!Number.isFinite(u)){load[k]=null;issues.add("dimensioni unitarie mancanti");}
      else {load[k]+=u*delta;if(load[k]<-1e-6){load[k]=null;issues.add("carico FIO incoerente con variazioni");}else load[k]=Math.max(0,load[k]);}
    }
  };
  const need=(parts)=>{
    const total=new Map();
    for(const p of parts)if(p.amount>0)total.set(p.ticker,(total.get(p.ticker)||0)+p.amount);
    return total;
  };
  const warned=new Set();
  const shortage=(ticker,amount,at,line=null,order=null,worker=false,required=null,available=null)=>{
    if(at<now)issues.add("carenza possibile precedente alla previsione corrente");
    // Historical deficits are evidence of uncertainty, not current alerts.
    // In particular they must never occupy the deduplication key of a later
    // shortage on the same line/material. Preserve the legacy default result.
    const key=detailedWarnings?ticker+":"+worker+":"+(line===null?"workers":base.lines.indexOf(line)):ticker+":"+worker;
    if(at>=now&&!warned.has(key)){
      warned.add(key);
      warnings.push({ticker,at,line,order,missing:amount,worker,classification:"condizionale",...(detailedWarnings?{required,available}: {})});
    }
  };
  if(!Number.isFinite(anchor)||anchor>now||!Number.isFinite(horizon)||horizon<now)return {stocks,load,capacity,issues:["orizzonte o rilevazione non determinabili"],warnings,limits,completed,started,events,blocked:[],partial:true};
  checkCapacity(anchor);
  const productionEnd=productionUntil===null?horizon:Math.min(horizon,productionUntil);
  const workerEnd=workersUntil===null?horizon:Math.min(horizon,workersUntil);
  for(const line of productionUntil!==null&&productionUntil<=now?[]:base.lines){
    const p=productionEvents(line,now,productionEnd,since);
    if(line.stale===true||p.ambiguous||p.uncertainActive||p.truncated||p.flags.unknown||line.ordersKnown!==true||line.fioOrders!==line.orders.length||line.capacityKnown!==true||!Number.isFinite(line.efficiency))issues.add("eventi produttivi incompleti o incerti");
    if(line.stale===true||line.ordersKnown!==true||line.fioOrders!==line.orders.length){issues.add("ordine non determinabile: coda incompleta o conservata");continue;}
    for(const it of p.items){
      if(it.uncertain||it.order.partsIncomplete){issues.add("ordine non determinabile");continue;}
      if(it.end>anchor&&it.end<=productionEnd)events.push({t:it.end,kind:0,it,line});
      if(!it.fio&&it.start>=anchor&&(productionUntil===null?it.start<=productionEnd:it.start<productionEnd))events.push({t:it.start,kind:2,it,line});
      if(!it.fio&&it.start<anchor&&it.end>anchor){
        issues.add("avvio stimato precedente alla rilevazione scorte");
        if(constrained){skipped.add(it);blocked.add(line);}
      }
    }
  }
  const drain=new Map();
  if(withWorkers&&(workersUntil===null||workersUntil>now)){
    if(!base.workers||base.workers.incomplete||base.workers.types?.some(t=>!demandComplete(t)))issues.add("fabbisogni lavoratori incompleti");
    for(const t of base.workers?.types||[])for(const n of t.population===0?[]:t.needs||[])if(Number.isFinite(n.perInterval)&&n.perInterval>0)drain.set(n.ticker,(drain.get(n.ticker)||0)+Math.ceil(n.perInterval));
    if(drain.size)issues.add("prelievi a lotti prudenziali, fase e consumi effettivi ignoti");
    if(drain.size){let n=0;for(let t=anchor;workersUntil===null?t<=workerEnd:t<workerEnd;t+=WORKER_INTERVAL_MS){if(++n>10000){issues.add("limite prelievi raggiunto: dati incompleti");break;}events.push({t,kind:1});}}
  }
  // Optional explicit, conditional store events for future M78. No caller derives
  // a transfer from a ship arrival or persists a plan in v62.
  for(const x of transfers){
    if(x?.classification!=="condizionale"||!store?.id||x.storeId!==store.id||!isTicker(x.ticker)||!Number.isFinite(x.amount)||x.amount===0||!Number.isFinite(x.at)||x.at<anchor||x.at>horizon){
      issues.add("trasferimento non determinabile o non associato al magazzino");continue;
    }
    events.push({t:x.at,kind:1,transfer:x,classification:"condizionale"});
    issues.add("trasferimento ipotetico, non scarico rilevato");
  }
  events.sort((a,b)=>a.t-b.t||a.kind-b.kind);
  for(let i=0;i<events.length;){
    const at=events[i].t, group=[];
    while(i<events.length&&events[i].t===at)group.push(events[i++]);
    // Output before inputs at equal timestamps: conditional convention, not a game guarantee.
    for(const e of group.filter(e=>e.kind===0)){
      if(skipped.has(e.it)||(constrained&&blocked.has(e.line)&&!e.it.fio&&e.it.start>=anchor&&!startedItems.has(e.it)))continue;
      completed.push({...e,classification:constrained?"condizionale":"previsto"});
      if(known)for(const p of e.it.order.outputs){timeline.push({at,ticker:p.ticker,delta:p.amount,kind:"output"});change(p.ticker,p.amount);}
    }
    checkCapacity(at);
    // Same-time conditional transfers before withdrawals and starts; no implicit arrival.
    for(const e of group.filter(e=>e.transfer))if(known){
      const x=e.transfer,have=stocks[x.ticker]||0;
      if(x.amount<0&&have<-x.amount){issues.add("trasferimento condizionale non eseguibile per scorta insufficiente");continue;}
      timeline.push({at,ticker:x.ticker,delta:x.amount,kind:"transfer"});change(x.ticker,x.amount);
    }
    checkCapacity(at);
    for(const e of group.filter(e=>e.kind===1&&!e.transfer))if(known)for(const [ticker,amount] of drain){
      const have=stocks[ticker]||0;
      if(have+1e-8<amount)shortage(ticker,amount-have,at,null,null,true,amount,have);
      timeline.push({at,ticker,delta:-amount,kind:"workers"});change(ticker,-Math.min(have,amount));
    }
    const starts=group.filter(e=>e.kind===2);
    // Shared inputs for simultaneous starts: don't select an arbitrary winner.
    const eligible=starts.filter(e=>!constrained||!blocked.has(e.line));
    const total=need(eligible.flatMap(e=>e.it.order.inputs));
    const insufficient=new Set([...total].filter(([ticker,amount])=>known&&(stocks[ticker]||0)+1e-8<amount).map(([ticker])=>ticker));
    for(const e of eligible){
      for(const [ticker,amount] of need(e.it.order.inputs))if(insufficient.has(ticker))shortage(ticker,Math.max(0,total.get(ticker)-(stocks[ticker]||0)),at,e.line,e.it.order,false,total.get(ticker),stocks[ticker]||0);
      if(constrained&&e.it.order.inputs.some(p=>p.amount>0)&&(!known||base.stocksObservationComplete!==true||e.it.order.inputs.some(p=>insufficient.has(p.ticker)))){
        blocked.add(e.line);skipped.add(e.it);issues.add("avvio non dimostrabile: esito e ripresa successivi incerti");
      }
    }
    for(const e of starts){
      if(constrained&&blocked.has(e.line)){skipped.add(e.it);continue;}
      startedItems.add(e.it);started.push({...e,classification:constrained?"condizionale":"previsto"});
      if(known)for(const [ticker,amount] of need(e.it.order.inputs)){timeline.push({at,ticker,delta:-amount,kind:"production"});change(ticker,-Math.min(stocks[ticker]||0,amount));}
    }
    if(insufficient.size)issues.add("deficit di materiali: disponibilità solo ipotetica nello scenario programmato");
    checkCapacity(at);
  }
  return {stocks,load,capacity,issues:[...issues],warnings,limits,completed,started,events,timeline,anchor,blocked:[...blocked],partial:issues.size>0};
}

export function stockWarnings(base, now, since) {
  if(!base.stocksKnown)return [];
  const withWorkers=forecastBase(base,now,since);
  const without=forecastBase(base,now,since,{withWorkers:false});
  const drain=new Set((base.workers?.types||[]).flatMap(t=>t.population===0?[]:(t.needs||[]).filter(n=>n.perInterval>0).map(n=>n.ticker)));
  return withWorkers.warnings.filter(w=>!w.worker).map(w=>({...w,workerNeed:drain.has(w.ticker),byWorkers:!without.warnings.some(x=>!x.worker&&x.ticker===w.ticker&&x.order===w.order)}));
}

/**
 * Per material the workers of a base use: FIO stock, FIO consumption per interval, and when the
 * stock first fails to cover a rounded-up batch in a pessimistic regular-cycle scenario.
 * Each material's next draw is unknown; theoretical days of autonomy remain fractional.
 * Counts only workers from the observation. null when the base has
 * no workers data or no stock data.
 */
export function workerSupply(base, since) {
  if (!base.workers || !base.stocksKnown || base.workers.incomplete || !base.workers.types?.length || base.workers.types.some(t=>!demandComplete(t))) return null;
  const use = new Map();
  for (const t of base.workers.types)
    for (const n of t.population===0?[]:t.needs) {
      if (!(n.perInterval > 0)) continue;
      const cur = use.get(n.ticker) || { perInterval: 0, batch: 0, essential: false };
      cur.perInterval += n.perInterval;
      cur.batch += Math.ceil(n.perInterval);
      cur.essential ||= n.essential;
      use.set(n.ticker, cur);
    }
  return [...use]
    .map(([ticker, u]) => {
      const stock = base.stocks[ticker] || 0;
      return { ticker, stock, perInterval: u.perInterval, batch: u.batch, essential: u.essential, autonomyDays: stock / u.perInterval, runsOut: since + Math.floor(stock / u.batch) * WORKER_INTERVAL_MS };
    })
    .sort((a, b) => a.runsOut - b.runsOut);
}

/** Satisfaction and stock risk are independent; stock projection uses a pessimistic regular-cycle scenario. */
export function workforceNeedStatus(need, supply, now) {
  const s = need.satisfaction;
  const observed = s?.status === "valido" && Number.isFinite(s.value) && s.value >= 0 && s.value <= 1
    ? s.value < 1 ? "unmet" : "full" : "unknown";
  const entry = supply?.find(x => x.ticker === need.ticker);
  const risk = !Number.isFinite(now) || !supply || !Number.isFinite(need.perInterval) || need.perInterval < 0 ||
    (need.perInterval > 0 && (!entry || !Number.isFinite(entry.runsOut))) ? "unknown" :
    entry && entry.runsOut <= now + 2 * WORKER_INTERVAL_MS ? "risk" : "clear";
  return { observed, risk, entry };
}

