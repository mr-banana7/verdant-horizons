// Code reali da FIO: production queues and base stocks read from FIO, with real end times.
// FIO fields (GET /production/{user}, /storage/{user}): lines with Orders[] holding
// StandardRecipeName, Inputs/Outputs[{MaterialTicker, MaterialAmount}], DurationMs,
// StartedEpochMs, CompletionEpochMs, Recurring, IsHalted; stores with Type "STORE" and
// StorageItems[{MaterialTicker, MaterialAmount}].
import { emit, on } from "./state.js";
import { activeProfile, commitProfiles } from "./store.js";
import { showView } from "./nav.js";
import { hasFioSession, importCompany } from "./fio.js";
import { GROUP, scheduleGroup, settings } from "./notify.js";
import { $, code, escapeHTML, fillSelect, isTicker, money } from "./util.js";

const SOON_MS = 2 * 3600e3; // a line free within 2 h is highlighted
const OLD_SNAPSHOT_MS = 6 * 3600e3;

// ---- Parsing FIO data into a compact snapshot ----

const num = (v) => ((typeof v === "number" || typeof v === "string" && v.trim() !== "") && Number.isFinite(Number(v)) ? Number(v) : null);

const parts = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .map((x) => ({ ticker: code(x?.MaterialTicker ?? x?.Ticker), amount: num(x?.MaterialAmount ?? x?.Amount) }))
    .filter((p) => isTicker(p.ticker) && p.amount !== null && p.amount >= 0);

function readOrder(o) {
  const started = num(o?.StartedEpochMs), completion = num(o?.CompletionEpochMs);
  const durationMs = num(o?.DurationMs) || (started && completion > started ? completion - started : null);
  const outputs = parts(o?.Outputs);
  if (!durationMs || durationMs <= 0 || !outputs.length) return null;
  return {
    recipe: String(o.StandardRecipeName || "").slice(0, 80),
    inputs: parts(o.Inputs),
    outputs,
    partsIncomplete: !Array.isArray(o.Inputs) || !Array.isArray(o.Outputs) || parts(o.Inputs).length !== o.Inputs.length || outputs.length !== o.Outputs.length,
    durationMs,
    started: num(o.StartedEpochMs),
    completion: num(o.CompletionEpochMs),
    recurring: typeof o.Recurring === "boolean" ? o.Recurring : null,
    recurringKnown: typeof o.Recurring === "boolean",
    halted: !!o.IsHalted,
  };
}

/**
 * Workers of one site from FIO /workforce (fields checked on a real response, 7 Dec 2026):
 * Workforces[] {WorkforceTypeName, Population, WorkforceNeeds[] {MaterialTicker, Essential,
 * UnitsPerInterval, UnitsPerOneHundred}}. UnitsPerInterval is what the whole population uses per
 * interval (population / 100 x UnitsPerOneHundred): theoretical demand, not measured withdrawals.
 * M61: developer molp (2024-05-06, official forum topic 6376): integer withdrawals rounded up,
 * next regular event delayed accordingly. Minimum regular interval 24 h; exceptional events possible.
 * The exact phase/grouping/delay is not known. Use a pessimistic regular-cycle scenario for stock
 * risk (ceil per category every 24 h), never for theoretical daily cost.
 * A field that is missing or not a number is dropped, never replaced by a guess.
 */
export const WORKER_INTERVAL_MS = 86400e3;

// Expected material sets from the verified v56 workforce model; no new coefficients.
const EXPECTED_NEEDS = {
  PIONEER:["DW","RAT","OVE","PWO","COF"],
  SETTLER:["DW","RAT","EXO","PT","REP","KOM"],
  TECHNICIAN:["DW","RAT","MED","HMS","SCN","ALE","SC"],
  ENGINEER:["DW","FIM","MED","HSS","PDA","GIN","VG"],
  SCIENTIST:["DW","MEA","MED","LC","WS","WIN","NST"],
};
export function needsComplete(type, needs) {
  const expected=Object.hasOwn(EXPECTED_NEEDS,type)?EXPECTED_NEEDS[type]:null;
  if(!expected||!Array.isArray(needs)||needs.length!==expected.length)return false;
  const keys=new Set(needs.map(n=>n.ticker));
  return expected.every(t=>keys.has(t))&&needs.every(n=>Number.isFinite(n.per100)&&n.per100>=0&&typeof n.essential==="boolean"&&n.essentialKnown!==false);
}
export function demandComplete(t) {
  if(!Number.isFinite(t.population)||t.population<0)return false;
  if(t.population===0)return true;
  return !t.needsIncomplete&&needsComplete(t.type,t.needs)&&t.needs.every(n=>Number.isFinite(n.perInterval)&&n.perInterval>=0&&!(n.perInterval===0&&n.per100>0));
}

// FIO satisfaction is a fraction, not a quantity consumed. Preserve provenance for old snapshots.
export function readSatisfaction(raw) {
  if (raw === undefined || raw === null) return { value: null, status: "assente" };
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1
    ? { value: raw, status: "valido" } : { value: null, status: "invalido" };
}

export function satisfactionLabel(s) {
  return s?.status === "valido" && Number.isFinite(s.value) && s.value >= 0 && s.value <= 1
    ? money(s.value * 100) + "%" : s?.status === "invalido" ? "ignota (dato invalido)" : "ignota (dato assente; reimporta FIO)";
}

function readWorkers(site) {
  const types = (Array.isArray(site?.Workforces) ? site.Workforces : [])
    .slice(0, 10)
    .map((w) => ({
      type: String(w?.WorkforceTypeName || "").slice(0, 20),
      population: num(w?.Population),
      required: num(w?.Required),
      satisfaction: readSatisfaction(w?.Satisfaction),
      needsIncomplete: !Array.isArray(w?.WorkforceNeeds) || w.WorkforceNeeds.length > 40 || w.WorkforceNeeds.some((n) => !isTicker(code(n?.MaterialTicker)) || typeof n?.Essential !== "boolean") || new Set(w.WorkforceNeeds.map(n => code(n?.MaterialTicker))).size !== w.WorkforceNeeds.length,
      needs: (Array.isArray(w?.WorkforceNeeds) ? w.WorkforceNeeds : [])
        .slice(0, 40)
        .map((n) => ({ ticker: code(n?.MaterialTicker), perInterval: num(n?.UnitsPerInterval), per100: num(n?.UnitsPerOneHundred), essential: !!n?.Essential, essentialKnown: typeof n?.Essential === "boolean", satisfaction: readSatisfaction(n?.Satisfaction) }))
        .filter((n) => isTicker(n.ticker)),
    }))
    .filter((t) => t.type && t.population !== null && t.population >= 0);
  // A workforce category is unique within a site. Do not double its population if FIO repeats it.
  const unique = [...new Map(types.map(t => [t.type,t])).values()];
  return unique.length ? { seenAt: fioTime(site?.Timestamp), types: unique, incomplete: unique.length !== site.Workforces.length } : null;
}

/** FIO "Timestamp" of a line (ISO, usually UTC without "Z") in ms, or null. */
export function fioTime(v) {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? v : null;
  const t = String(v ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) return null;
  const ms = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(t) ? t : t + "Z");
  return Number.isFinite(ms) ? ms : null;
}

/** Building ticker of a line: its Type when it looks like a ticker, else the recipe prefix ("FRM:…"). */
function buildingOf(line, orders) {
  const type = code(line?.Type);
  if (/^[A-Z0-9]{2,3}$/.test(type)) return type; // building tickers: FRM, RIG, FP, PP1…
  const prefix = orders.map((o) => o.recipe.match(/^([A-Z0-9]{2,4})[:@]/)?.[1]).find(Boolean);
  return prefix || type.slice(0, 12) || "LINEA";
}

const sameText = (a, b) => !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase();

/**
 * Bases with stocks and production lines from the raw FIO responses.
 * `sites` are the already-parsed /sites entries ({planet, siteId}).
 */
export function buildSnapshot(sites, storage, production, workforce = { status: 0 }) {
  const observedAt=Date.now();
  const bases = sites.map((s) => ({ planet: s.planet, siteId: s.siteId, stocks: {}, stocksKnown: false, workers: null, lines: [] }));
  const baseFor = (siteId, ...names) => {
    let b = bases.find((x) => x.siteId && x.siteId === siteId) || bases.find((x) => (!siteId || !x.siteId) && names.some((n) => sameText(x.planet, n)));
    if (!b) bases.push((b = { planet: String(names.find(Boolean) || "Base").slice(0, 80), siteId: String(siteId || ""), stocks: {}, stocksKnown: false, workers: null, lines: [] }));
    if (siteId && !b.siteId) b.siteId = String(siteId);
    return b;
  };

  const anyData = storage.status === 200 || production.status === 200 || workforce.status === 200;
  const productionComplete = production.status===200 && Array.isArray(production.data) && production.data.length<=200 &&
    production.data.every(line=>line&&typeof line==="object"&&!Array.isArray(line)&&(line.SiteId||line.PlanetName||line.PlanetNaturalId||line.PlanetIdentifier));
  if (production.status === 200 && Array.isArray(production.data))
    for (const line of production.data.slice(0, 200)) {
      if (!line || typeof line !== "object" || Array.isArray(line)) continue;
      const raw = Array.isArray(line.Orders) ? line.Orders : [];
      const orders = raw.slice(0, 200).map(readOrder).filter(Boolean);
      baseFor(line.SiteId, line.PlanetName, line.PlanetNaturalId, line.PlanetIdentifier).lines.push({
        building: buildingOf(line, orders),
        capacity: Math.max(1, Math.min(200, Math.floor(num(line.Capacity) || 1))),
        capacityKnown: Number.isInteger(num(line.Capacity)) && num(line.Capacity) > 0 && num(line.Capacity) <= 200,
        efficiency: num(line.Efficiency),
        seenAt: fioTime(line.Timestamp), // when FIO last saw this line in the game
        observedAt, // local receipt; fallback only, never presented as FIO Timestamp
        ordersKnown: Array.isArray(line.Orders),
        fioOrders: Array.isArray(line.Orders) ? raw.length : null, // absent Orders is not a known empty queue
        orders,
      });
    }

  if (storage.status === 200 && Array.isArray(storage.data)) {
    const stores = storage.data.filter((s) => s && typeof s === "object" && String(s.Type || "").toUpperCase() === "STORE");
    const seenStores=new Set();
    for (const s of stores) {
      // Never use a store from a different explicit SiteId, even if the planet name matches.
      const candidates = bases.filter(x => (!s.AddressableId || !x.siteId) && sameText(x.planet, s.Name));
      const only = stores.length === 1 && bases.length === 1 && (!s.AddressableId || !bases[0].siteId) ? bases[0] : null;
      const b = bases.find(x => x.siteId && x.siteId === s.AddressableId) ||
        (candidates.length === 1 ? candidates[0] : null) || only ||
        (s.AddressableId ? baseFor(s.AddressableId, s.Name) : null);
      if (!b) continue;
      // M38: these identifiers, loads, capacities and unit dimensions were verified on /storage.
      b.stores ??= [];
      const nonnegative=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
      const id=typeof s.StorageId==="string"&&s.StorageId?s.StorageId:null;
      if(id&&seenStores.has(id)){b.stocksObservationComplete=false;for(const x of bases)if(x.stores?.some(v=>v.id===id))x.stocksObservationComplete=false;continue;}
      if(id)seenStores.add(id);
      const items = parts(s.StorageItems);
      b.stores.push({id,siteVerified:!!b.siteId&&s.AddressableId===b.siteId,name:String(s.Name||"Magazzino").slice(0,80),seenAt:fioTime(s.Timestamp),items,complete:Array.isArray(s.StorageItems)&&items.length===s.StorageItems.length,weight:nonnegative(s.WeightLoad),weightCapacity:nonnegative(s.WeightCapacity),
        volume:nonnegative(s.VolumeLoad),volumeCapacity:nonnegative(s.VolumeCapacity),
        units:(Array.isArray(s.StorageItems)?s.StorageItems:[]).filter(i=>isTicker(code(i?.MaterialTicker))).map(i=>({ticker:code(i.MaterialTicker),weight:nonnegative(i.MaterialWeight),volume:nonnegative(i.MaterialVolume)}))});
      b.stocksKnown = true;
      b.stocksObservationComplete = b.stocksObservationComplete !== false &&
        Array.isArray(s.StorageItems) && items.length === s.StorageItems.length;
      for (const p of items) b.stocks[p.ticker] = (b.stocks[p.ticker] || 0) + p.amount;
    }
  }

  // Workers only enrich bases already known: an unmatched site is ignored, not turned into a base.
  if (workforce.status === 200 && Array.isArray(workforce.data))
    for (const w of workforce.data.slice(0, 30)) {
      if (!w || typeof w !== "object") continue;
      // An explicit SiteId must match; never merge different bases sharing a planet name.
      const matches = w.SiteId ? bases.filter(x => x.siteId === w.SiteId) :
        bases.filter(x => sameText(x.planet,w.PlanetName) || sameText(x.planet,w.PlanetNaturalId));
      const b = matches.length === 1 ? matches[0] : null;
      if (b) b.workers = b.workers ? { ...b.workers, incomplete: true } : readWorkers(w);
      else if (w.SiteId && matches.length === 0) bases.push({planet:String(w.PlanetName || "Base").slice(0,80),siteId:w.SiteId,stocks:{},stocksKnown:false,workers:readWorkers(w),lines:[]});
    }

  return {
    syncedAt: new Date(observedAt).toISOString(),
    productionStatus: production.status,
    productionComplete,
    storageStatus: storage.status,
    workforceStatus: workforce.status,
    bases: anyData ? bases : [],
  };
}

// ---- Scheduling ----

/** Shared production events: same observation, slots and chronology in all views.
 * Durations already include FIO efficiency. No material-availability simulation.
 * For an observed running recurrence its next copy may already be visible.
 * recurrenceIdentity is an internal, VERIFIED linkage only, never inferred from
 * matching recipes or raw unverified FIO fields. With no link and pending
 * recurring orders, keep every visible order, do not add a speculative copy;
 * mark the forecast uncertain (one conservative scenario, not an identity claim).
 */
export function productionEvents(line, now, horizon = now + 14 * WORKER_INTERVAL_MS, observedAt = null) {
  const active = line.orders.filter(o => !o.halted);
  const rec = o => o.recurringKnown === true && o.recurring === true;
  const flags = { yes:active.filter(rec).length, no:active.filter(o=>o.recurringKnown===true&&o.recurring===false).length, unknown:active.filter(o=>o.recurringKnown!==true).length };
  const recurring = flags.yes > 0;
  const anchor = [line.seenAt,line.observedAt,observedAt].find(t=>Number.isFinite(t)&&t<=now) ?? now;
  const running=active.filter(o=>o.started), pending=active.filter(o=>!o.started);
  const queue=pending.map(order=>({order,again:false}));
  const slots=Math.max(line.capacity||1,running.length,1);
  const busy=Array(slots).fill(null), idle=Array(slots).fill(anchor), items=[];
  let ambiguous=false,truncated=false, uncertainActive=false;
  const stopped=line.efficiency===0;
  for(let i=0;i<running.length;i++){
    const order=running[i],end=order.completion??order.started+order.durationMs;
    const it={order,slot:i,start:order.started,end,fio:true,again:false,uncertain:stopped};
    items.push(it);busy[i]=it;
    if(it.uncertain) uncertainActive=true;
    if(!stopped&&rec(order)){
      const key=order.recurrenceIdentity;
      const candidates=pending.filter(rec);
      const linked=key!=null&&candidates.some(o=>o.recurrenceIdentity===key);
      const unknown=candidates.some(o=>key==null||o.recurrenceIdentity==null);
      if(!linked&&unknown) ambiguous=true;
      else if(!linked) { queue.push({order,again:true}); if(key==null) ambiguous=true; }
    }
  }
  function start(slot,t){
    if(stopped||!queue.length||t>horizon){busy[slot]=null;idle[slot]=t;return;}
    const {order,again}=queue.shift();
    const it={order,slot,start:t,end:t+order.durationMs,fio:false,again};
    items.push(it);busy[slot]=it;
    if(rec(order)) queue.push({order,again:true});
  }
  for(let i=running.length;i<slots;i++) start(i,anchor);
  let steps=0;
  while(true){
    let i=-1;
    for(let k=0;k<slots;k++) if(busy[k]&&!busy[k].uncertain&&(i<0||busy[k].end<busy[i].end)) i=k;
    if(i<0||busy[i].end>horizon)break;
    if(++steps>10000){truncated=true;break;}
    start(i,Math.max(anchor,busy[i].end));
  }
  return {items:items.sort((a,b)=>a.end-b.end||a.start-b.start||a.slot-b.slot),flags,recurring,slots,idle,ambiguous,truncated,uncertainActive,stopped,running:running.length,queued:pending.length,halted:line.orders.length-active.length};
}

/** Scheduling summary for notifications, based on the same production events. */
export function scheduleLine(line, now, observedAt = null) {
  const p=productionEvents(line,now,line.orders.some(o=>!o.halted&&o.recurringKnown===true&&o.recurring===true)?now+14*WORKER_INTERVAL_MS:Infinity,observedAt);
  const future=p.items.filter(it=>!it.uncertain&&it.end>now);
  const firstIdle=p.stopped?now:p.recurring?Infinity:Math.min(...p.idle);
  const lastEnd=future.length?Math.max(...future.map(it=>it.end)):now;
  return {...p,plan:p.items,firstIdle,lastEnd,recurring:p.recurring&&!p.stopped};
}
export function simulateLine(line, now, observedAt = null) {return productionEvents(line,now,now+14*WORKER_INTERVAL_MS,observedAt).items; }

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
export function forecastBase(base, now, since, {horizon=now+14*WORKER_INTERVAL_MS, constrained=false, withWorkers=true, transfers=[], threshold=null}={}) {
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
  const shortage=(ticker,amount,at,line=null,order=null,worker=false)=>{
    if(at<now)issues.add("carenza possibile precedente alla previsione corrente");
    if(at>=now&&!warned.has(ticker+":"+worker)){
      warned.add(ticker+":"+worker);
      warnings.push({ticker,at,line,order,missing:amount,worker,classification:"condizionale"});
    }
  };
  if(!Number.isFinite(anchor)||anchor>now||!Number.isFinite(horizon)||horizon<now)return {stocks,load,capacity,issues:["orizzonte o rilevazione non determinabili"],warnings,limits,completed,started,events,blocked:[],partial:true};
  checkCapacity(anchor);
  for(const line of base.lines){
    const p=productionEvents(line,now,horizon,since);
    if(p.ambiguous||p.uncertainActive||p.truncated||p.flags.unknown||line.ordersKnown!==true||line.fioOrders!==line.orders.length||line.capacityKnown!==true||!Number.isFinite(line.efficiency))issues.add("eventi produttivi incompleti o incerti");
    for(const it of p.items){
      if(it.uncertain||it.order.partsIncomplete){issues.add("ordine non determinabile");continue;}
      if(it.end>anchor&&it.end<=horizon)events.push({t:it.end,kind:0,it,line});
      if(!it.fio&&it.start>=anchor&&it.start<=horizon)events.push({t:it.start,kind:2,it,line});
      if(!it.fio&&it.start<anchor&&it.end>anchor){
        issues.add("avvio stimato precedente alla rilevazione scorte");
        if(constrained){skipped.add(it);blocked.add(line);}
      }
    }
  }
  const drain=new Map();
  if(withWorkers){
    if(!base.workers||base.workers.incomplete||base.workers.types?.some(t=>!demandComplete(t)))issues.add("fabbisogni lavoratori incompleti");
    for(const t of base.workers?.types||[])for(const n of t.population===0?[]:t.needs||[])if(Number.isFinite(n.perInterval)&&n.perInterval>0)drain.set(n.ticker,(drain.get(n.ticker)||0)+Math.ceil(n.perInterval));
    if(drain.size)issues.add("prelievi a lotti prudenziali, fase e consumi effettivi ignoti");
    if(drain.size){let n=0;for(let t=anchor;t<=horizon;t+=WORKER_INTERVAL_MS){if(++n>10000){issues.add("limite prelievi raggiunto: dati incompleti");break;}events.push({t,kind:1});}}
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
      if(have+1e-8<amount)shortage(ticker,amount-have,at,null,null,true);
      timeline.push({at,ticker,delta:-amount,kind:"workers"});change(ticker,-Math.min(have,amount));
    }
    const starts=group.filter(e=>e.kind===2);
    // Shared inputs for simultaneous starts: don't select an arbitrary winner.
    const eligible=starts.filter(e=>!constrained||!blocked.has(e.line));
    const total=need(eligible.flatMap(e=>e.it.order.inputs));
    const insufficient=new Set([...total].filter(([ticker,amount])=>known&&(stocks[ticker]||0)+1e-8<amount).map(([ticker])=>ticker));
    for(const e of eligible){
      for(const [ticker,amount] of need(e.it.order.inputs))if(insufficient.has(ticker))shortage(ticker,Math.max(0,total.get(ticker)-(stocks[ticker]||0)),at,e.line,e.it.order);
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

const WORKER_LABELS = {PIONEER:"Pionieri", SETTLER:"Coloni", TECHNICIAN:"Tecnici", ENGINEER:"Ingegneri", SCIENTIST:"Scienziati"};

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

/** Observations only. Never infer satisfaction from storage or from another site. */
export function workforceObservationHtml(base, staff = null, now = Date.now(), since = null) {
  const w = base.workers;
  const types = (w?.types || []).filter(t => !staff || staff[t.type] > 0);
  const seen = w?.seenAt;
  const timestamp = Number.isFinite(seen) && seen > 0
    ? new Date(seen).toLocaleString("it-IT") + (now - seen > OLD_SNAPSHOT_MS ? " (dato vecchio)" : "")
    : "ignoto; reimporta FIO";
  const label = type => escapeHTML(WORKER_LABELS[type] || type);
  const supply = Number.isFinite(since) && base.stocksObservationComplete === true ? workerSupply(base, since) : null;
  const rows = types.map(t => {
    const required = t.required > 0 || staff?.[t.type] > 0;
    if (t.population === 0) return required ? `<div class="mini">${label(t.type)}: popolazione 0, personale richiesto assente.</div>` : "";
    const needs = (t.needs || []).map(n => {
      const status = workforceNeedStatus(n, supply, now);
      const observedClass = status.observed === "unmet" ? "neg" : status.observed === "full" && status.risk === "clear" ? "pos" : "";
      const riskText = status.risk === "unknown" ? "rischio scorte ignoto" : status.risk === "risk" ?
        (status.entry.runsOut <= now ? "scorte insufficienti o carenza possibile" : "carenza possibile entro 2 giorni") + " (stima)" :
        "nessun rischio noto entro 2 giorni (stima)";
      return `<div class="mini"><b>${escapeHTML(n.ticker)}</b> · <span class="${observedClass}">soddisfazione FIO: ${escapeHTML(satisfactionLabel(n.satisfaction))}${status.observed === "unmet" ? " · non pienamente soddisfatto" : ""}</span> · <span class="${status.risk === "risk" ? "worker-risk" : ""}">${escapeHTML(riskText)}${status.entry ? " · scorte locali FIO: " + escapeHTML(money(status.entry.stock)) : ""}</span></div>`;
    }).join("");
    return `<div class="mini"><b>${label(t.type)}</b> · soddisfazione FIO: ${escapeHTML(satisfactionLabel(t.satisfaction))}</div>${needs || '<div class="mini">Bisogni ignoti; reimporta FIO.</div>'}`;
  });
  for (const [type,n] of Object.entries(staff || {}))
    if (n > 0 && !types.some(t => t.type === type)) rows.push(`<div class="mini">${label(type)}: personale richiesto, dato FIO ignoto.</div>`);
  return `<div class="micro-note"><b>${escapeHTML(base.planet || "Base")}</b> · rilevazione FIO: ${escapeHTML(timestamp)} (non ora del prelievo)</div>${rows.join("") || '<div class="mini">Nessun bisogno attivo noto.</div>'}${!w || w.incomplete ? '<div class="mini">Dati lavoratori incompleti; reimporta FIO.</div>' : ""}`;
}

// Compact Home summary; the full per-category observations remain accessible below it.
function workforceSummary(base, since, now) {
  if (!base.workers?.types?.length) return "Dati lavoratori ignoti";
  const supply = base.stocksObservationComplete === true ? workerSupply(base,since) : null;
  let unmet=0,risk=0,unknown=0,active=0;
  for (const t of base.workers.types) {
    if (t.population===0) { if(t.required>0) unmet++; continue; }
    for (const n of t.needs || []) {
      active++;
      const s=workforceNeedStatus(n,supply,now);
      if(s.observed==="unmet")unmet++;
      if(s.risk==="risk")risk++;
      if(s.observed==="unknown"||s.risk==="unknown")unknown++;
    }
  }
  if(base.workers.incomplete||base.workers.types.some(t=>!demandComplete(t)))unknown++;
  return [unmet?`<span class="neg">${unmet} carenze FIO / organico</span>`:"",
    risk?`<span class="worker-risk">${risk} rischi scorte (stima)</span>`:"",
    unknown?`${unknown} dati ignoti`:""].filter(Boolean).join(" · ") ||
    (active?'<span class="pos">Nessun rischio noto entro 2 giorni (stima)</span>':"Nessun bisogno attivo noto");
}

// ---- Formatting ----

function span(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return min + " min";
  const h = Math.floor(min / 60);
  if (h < 48) return h + " h " + String(min % 60).padStart(2, "0") + " min";
  return Math.floor(h / 24) + " g " + (h % 24) + " h";
}

// M36: a weekday alone is read as "the next one": 8 days ahead "gio 03:44" looked like tomorrow. From
// 5 days ahead (or back) the date is added too.
function clock(t, now) {
  const d = new Date(t);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const far = Math.abs(t - now) >= 5 * 86400e3;
  return d.toLocaleString("it-IT", sameDay ? { hour: "2-digit", minute: "2-digit" } : far ? { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

const productText = (o) =>
  o.outputs.map((p) => `${money(p.amount).replace(/,00$/, "")} <button type="button" class="tk" data-material="${escapeHTML(p.ticker)}">${escapeHTML(p.ticker)}</button>`).join(" + ");

/** Status of a line for colours and sorting. */
/** M56: two distinct dates from the shared event engine; never change notification timing.
 * Recurring lines can have spare capacity, but their final completion is not finite.
 */
export function lineDeadlines(line, s, now) {
  const unknown = {first:null,last:null,recurring:false};
  if (line.ordersKnown !== true || (Number.isFinite(line.fioOrders) && line.fioOrders !== line.orders.length) ||
      line.capacityKnown !== true || !Number.isInteger(line.capacity) || line.capacity <= 0 ||
      s.truncated || s.uncertainActive) return {...unknown,recurring:s.recurring};
  if (s.halted || s.flags.unknown || (line.orders.length && !Number.isFinite(line.efficiency))) return {...unknown,recurring:s.recurring};
  if (s.stopped && s.queued) return unknown;
  const ends = Array(s.slots).fill(now);
  for (const event of s.items) {
    if (!Number.isFinite(event.end) || event.uncertain) return unknown;
    ends[event.slot] = Math.max(ends[event.slot],event.end);
  }
  if (!s.recurring) return {first:Math.min(...ends),last:Math.max(...ends),recurring:false};
  // Every slot that still runs beyond the engine horizon has no proven idle date.
  const horizon = now + 14 * WORKER_INTERVAL_MS;
  const finite = ends.filter(end=>end<=horizon);
  // A genuinely unused slot can be reported even when recurring identity is uncertain.
  const first = finite.length ? Math.min(...finite) : null;
  return {first:s.ambiguous && first!==null && first>now?null:first,last:null,recurring:true};
}
export function deadlineText(d, now) {
  const date = t => t===null ? "ignota" : t<=now ? "già libero (stima FIO)" : clock(t,now)+" (fra "+span(t-now)+"; stima)";
  if (d.first!==null && d.last!==null && (d.first===d.last || (d.first>now&&d.last>now&&Math.floor(d.first/60000)===Math.floor(d.last/60000)))) return d.first<=now ?
    "Disponibilità e completamento: già libero (stima FIO)" : "Disponibilità e completamento: "+clock(d.first,now)+" (libera fra "+span(d.first-now)+"; stima)";
  return "Disponibilità: "+date(d.first)+" · Completamento: "+(d.recurring?"ricorrente, non determinabile":d.last!==null&&d.last<=now?"già finita":date(d.last));
}

function lineState(s, now) {
  if (s.uncertainActive) return {kind:"idle",label:"attivo FIO a 0%: esito incerto",sortKey:Infinity};
  if (s.recurring) return { kind: "", label: "↻ ricorrente", sortKey: Infinity };
  if (s.lastEnd <= now) return { kind: "idle", label: "ferma", sortKey: s.firstIdle };
  if (s.firstIdle <= now) return { kind: "idle", label: "edificio senza ordini", sortKey: s.firstIdle };
  const left = s.firstIdle - now;
  return { kind: left <= SOON_MS ? "soon" : "", label: "libera fra " + span(left), sortKey: s.firstIdle };
}

// ---- Rendering ----

const oldestSeen = (snap) => {
  const t = snap.bases.flatMap((b) => b.lines.map((l) => l.seenAt)).filter(Boolean);
  return t.length ? Math.min(...t) : null;
};

const snapshot = () => activeProfile()?.fioSnapshot;

function allLines(now) {
  const snap = snapshot();
  if (!snap) return [];
  const since = new Date(snap.syncedAt).getTime();
  return snap.bases.flatMap((b) => {
    const warnings = stockWarnings(b, now, since);
    return b.lines.map((line) => {
      const s = scheduleLine(line, now, since);
      return { base: b, line, s, deadlines: lineDeadlines(line,s,now), state: line.ordersKnown!==true ? {kind:"idle",label:"ordini non disponibili",sortKey:Infinity} : lineState(s, now), title: line.building + (b.planet ? " · " + b.planet : ""), warnings: warnings.filter((w) => w.line === line), hasWorkers: !!b.workers && !b.workers.incomplete && !!b.workers.types?.length && b.workers.types.every(demandComplete) };
    });
  });
}

// M73: presentation only; the engine, sorting and notification deadlines stay unchanged.
function queueCountdown(ms) {
  if(ms>0&&ms<60000)return "< 1 min";
  const min=Math.max(0,Math.floor(ms/60000)),d=Math.floor(min/1440),h=Math.floor((min%1440)/60),m=min%60;
  return `${d?d+" g ":""}${h} h ${String(m).padStart(2,"0")} min`;
}

function deadlineCards(d,now) {
  const same=d.first!==null && d.last!==null && (d.first===d.last || (d.first>now&&d.last>now&&Math.floor(d.first/60000)===Math.floor(d.last/60000)));
  const card=(label,t,kind)=> {
    const recurring=kind==="last"&&d.recurring;
    const value=recurring?"Ricorrente":t===null?"Ignota":t<=now?(kind==="last"?"Già finita":"Già libero"):queueCountdown(t-now);
    const date=recurring?"Fine non determinabile":t===null?"Dato non determinabile":t<=now?"Stima da FIO":new Date(t).toLocaleString("it-IT",{weekday:"short",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})+" · stima";
    return `<div class="queue-deadline"><span>${label}</span><strong>${escapeHTML(value)}</strong><small class="mini">${escapeHTML(date)}</small></div>`;
  };
  return `<div class="queue-deadlines${same?" single":""}" data-deadline>${same?card("Disponibilità e completamento",d.first,"both"):card("Disponibilità",d.first,"first")+card("Completamento",d.last,"last")}</div>`;
}

function lineCard({ line, s, state, title, warnings, hasWorkers, deadlines }, now) {
  // Reality (FIO) vs estimate (the app moves the queue on from the FIO data).
  const sim = s.items;
  const done = sim.filter((p) => !p.uncertain && p.end <= now);
  const current = sim.filter((p) => p.uncertain || p.start <= now && p.end > now);
  // Future repeats of recurring orders are not listed: the ↻ on the order says it.
  const waiting = sim.filter((p) => p.start > now && !p.again).sort((a, b) => a.start - b.start);
  // «finisce» riguarda solo gli ordini in coda: quelli già in corso non contano (M1).
  const lastEnd = waiting.length ? Math.max(...waiting.map((p) => p.end)) : null;
  const bar = (p) => {
    const pct = Math.max(0, Math.min(100, ((now - p.start) / (p.end - p.start)) * 100));
    return `<div class="queue-bar${p.fio ? "" : " sim"}"><div style="width:${pct.toFixed(1)}%"></div></div>`;
  };
  const doneHtml = done.length
    ? `<div class="queue-order done">✓ Finiti (stima): ${done
        .slice(-6)
        .map((p) => `${productText(p.order)} alle ${escapeHTML(clock(p.end, now))}`)
        .join(", ")}${done.length > 6 ? ` e altri ${done.length - 6}` : ""}</div>`
    : "";
  const currentHtml = current
    .map((p) =>
      p.fio
        ? p.uncertain ? `<div class="queue-order queue-warn">▸ ${productText(p.order)} · attivo FIO, efficienza 0%: completamento non verificabile</div>` : `<div class="queue-order">▸ ${productText(p.order)} · ${Number.isFinite(p.start)?"iniziato "+escapeHTML(clock(p.start,now))+" · ":""}fine ${escapeHTML(clock(p.end, now))} (fra ${queueCountdown(p.end - now)})${bar(p)}</div>`
        : `<div class="queue-order sim">▹ ${productText(p.order)}${p.order.recurring ? " · ↻" : ""} · iniziato ${escapeHTML(clock(p.start, now))} (stima), fine ${escapeHTML(clock(p.end, now))} (fra ${queueCountdown(p.end - now)})${bar(p)}</div>`,
    )
    .join("");
  const SHOWN = 8;
  const queuedHtml =
    waiting
      .slice(0, SHOWN)
      .map(
        (p) =>
          `<div class="queue-order queued">⋯ ${productText(p.order)}${p.order.recurring ? " · ↻" : ""} · parte ${escapeHTML(clock(p.start, now))}, fine ${escapeHTML(clock(p.end, now))}</div>`,
      )
      .join("") + (waiting.length > SHOWN ? `<div class="queue-order queued">… e altri ${waiting.length - SHOWN}</div>` : "");
  const warnHtml = (warnings || [])
    .map(
      (w) =>
        `<div class="queue-order queue-warn">⚠ <button type="button" class="tk" data-material="${escapeHTML(w.ticker)}">${escapeHTML(w.ticker)}</button> finisce ${escapeHTML(clock(w.at, now))} (fra ${span(w.at - now)}): l'ordine di ${productText(w.order)} si ferma · stima${!hasWorkers ? ", con dati dei lavoratori assenti o incompleti" : !w.workerNeed ? "" : (w.byWorkers ? ", per colpa del consumo dei lavoratori" : ", con il consumo dei lavoratori") + " (lotti interi per categoria ogni 24 h: scenario prudenziale; ritardi ed eventi eccezionali ignoti)"}</div>`,
    )
    .join("");
  const orders = doneHtml + currentHtml;
  const idleSlots = s.slots - s.running;
  const more = [
    line.ordersKnown!==true ? "Coda FIO non disponibile" : waiting.length ? `In coda: ${waiting.length === 1 ? "1 ordine, finisce" : waiting.length + " ordini, l'ultimo finisce"} ${clock(lastEnd, now)}` : "Nessun ordine in coda",
    idleSlots > 0 && !s.queued ? `${idleSlots} di ${s.slots} edifici senza ordini` : "",
    s.ambiguous ? "⚠ Identità ricorrenze incerta: proiezione prudenziale" : "",
    s.stopped ? "Efficienza 0%: nessun nuovo avvio previsto" : "",
    s.truncated ? "Limite della proiezione raggiunto" : "",
    s.halted ? `⚠ ${s.halted === 1 ? "1 ordine sospeso" : s.halted + " ordini sospesi"}` : "",
    line.ordersKnown !== true ? "⚠ Lista ordini FIO non disponibile: reimporta" : "",
    line.fioOrders - line.orders.length === 1 ? "⚠ 1 ordine di FIO non leggibile" : line.fioOrders > line.orders.length ? `⚠ ${line.fioOrders - line.orders.length} ordini di FIO non leggibili` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const capacity=line.capacityKnown===true&&Number.isInteger(line.capacity)&&line.capacity>0?line.capacity+" "+(line.capacity===1?"edificio":"edifici"):"Numero edifici non disponibile";
  return `<div class="queue-line ${state.kind}"><div class="queue-head"><strong>${escapeHTML(title)}</strong><span class="mini">${capacity}</span></div>${deadlineCards(deadlines,now)}${orders}${queuedHtml}${warnHtml}<div class="queue-more">${escapeHTML(more)}</div>${seenText(line, now)}</div>`;
}

/** When FIO saw the line: anything changed in the game after that is not here. */
function seenText(line, now) {
  if (!line.seenAt) return "";
  const old = now - line.seenAt > OLD_SNAPSHOT_MS;
  return (
    `<div class="queue-seen${old ? " old" : ""}">FIO ha visto questa linea ${escapeHTML(clock(line.seenAt, now))} (${escapeHTML(ago(line.seenAt, now))}) con ${line.fioOrders ?? line.orders.length} ordini` +
    (old ? ". Gli ordini aggiunti dopo non compaiono: apri PROD nel gioco con FIO Client attivo." : "") +
    "</div>"
  );
}

function ago(iso, now) {
  const ms = now - (typeof iso === "number" ? iso : new Date(iso).getTime());
  return ms < 60000 ? "adesso" : span(ms) + " fa";
}

let notifiedFor = "";
let scheduledKeys = [];

/** Schedule "a line is about to run out of work" notifications from the FIO snapshot. */
function syncNotifications(force = false) {
  const snap = snapshot();
  const prefs = settings();
  const signature = [activeProfile()?.name, snap?.syncedAt, prefs.queues, prefs.leads.join(",")].join("|");
  if (!force && signature === notifiedFor) return;
  notifiedFor = signature;
  const now = Date.now();
  const events = !snap || !prefs.queues ? [] : allLines(now)
    .filter((l) => l.state.sortKey !== Infinity && l.s.firstIdle > now)
    .flatMap((l) =>
      prefs.leads.map((lead) => ({
        // Same key as QueueLogic.java: the background check skips what is scheduled here.
        key: `${l.line.building}|${lead}|${Math.floor(l.s.firstIdle / 60000)}`,
        at: l.s.firstIdle - lead * 60000,
        title: `Coda in scadenza: ${l.title}`,
        body: `${l.s.lastEnd > l.s.firstIdle ? "Un edificio resta" : "La linea resta"} senza lavoro ${leadText(lead)}alle ${clock(l.s.firstIdle, l.s.firstIdle - lead * 60000)}.`,
      })),
    );
  scheduledKeys = events.filter((e) => e.at > now + 5000).map((e) => e.key);
  scheduleGroup(GROUP.queues, events);
  emit("queue-notifications");
}

export const leadText = (lead) =>
  lead <= 0 ? "" :
  lead % 1440 === 0 ? `fra ${lead === 1440 ? "1 giorno" : lead / 1440 + " giorni"}, ` :
  lead % 60 === 0 ? `fra ${lead / 60} h, ` :
  lead > 60 ? `fra ${Math.floor(lead / 60)} h ${lead % 60} min, ` : `fra ${lead} min, `;

/** Keys of the queue warnings scheduled by the open app (for the background check). */
export const queueNotificationKeys = () => scheduledKeys;

/**
 * Production read by the background check while the app was closed: rebuild the snapshot with it,
 * keeping bases and stocks from the last import.
 */
export function applyBackgroundProduction(raw, at) {
  const p = activeProfile();
  const snap = p?.fioSnapshot;
  if (!snap || !Array.isArray(raw) || !(at > new Date(snap.syncedAt).getTime())) return false;
  const next = buildSnapshot(p.fioSites || [], { status: 0 }, { status: 200, data: raw });
  for(const b of next.bases) for(const line of b.lines) line.observedAt=at;
  for (const b of next.bases) {
    const old = snap.bases.find(x=>b.siteId&&x.siteId?x.siteId===b.siteId:!!b.planet&&x.planet===b.planet);
    if (old) Object.assign(b, { stocks: old.stocks, stocksKnown: old.stocksKnown, stocksObservationComplete:old.stocksObservationComplete, stores:old.stores, workers: old.workers ?? null });
  }
  next.bases.push(...snap.bases.filter((o) => o.stocksKnown && !next.bases.some(b=>b.siteId&&o.siteId?b.siteId===o.siteId:b.planet===o.planet)));
  p.fioSnapshot = { ...next, syncedAt: new Date(at).toISOString(), storageStatus: snap.storageStatus, workforceStatus: snap.workforceStatus };
  commitProfiles();
  return true;
}

export function renderQueues() {
  const now = Date.now();
  const snap = snapshot();
  const meta = $("fioQueuesMeta");
  const list = $("fioQueues");

  const lines = allLines(now).sort((a, b) => a.state.sortKey - b.state.sortKey);
  const baseSelect=$("queueBase");
  const bases=snap?.bases||[];
  fillSelect(baseSelect,[["","Tutte le basi"],...bases.map((b,i)=>[String(b.siteId||i),b.planet||"Base "+(i+1)])]);
  baseSelect.disabled=!bases.length;
  const shown=baseSelect.value?lines.filter(l=>String(l.base.siteId||bases.indexOf(l.base))===baseSelect.value):lines;
  if (!snap) {
    meta.textContent = "Importa l'azienda da FIO in Profili per vedere code e scorte reali.";
    list.innerHTML = "";
  } else {
    const old = now - new Date(snap.syncedAt).getTime() > OLD_SNAPSHOT_MS;
    const missing =
      snap.productionStatus === 204 ? " FIO non ha ancora le tue code: apri PROD in APEX con FIO Client attivo." :
      snap.productionStatus !== 200 ? " Code non disponibili da FIO (HTTP " + snap.productionStatus + ")." : "";
    meta.textContent =
      `Dati FIO aggiornati ${ago(snap.syncedAt, now)}.` +
      (oldestSeen(snap) ? ` FIO li ha raccolti dal gioco ${ago(oldestSeen(snap), now)} (la linea meno recente): se dopo hai cambiato le code, qui non si vede.` : "") +
      (old ? " Sono vecchi: gli ordini messi in coda dopo non compaiono." : "") +
      missing +
      " Gli orari tengono conto della durata reale; gli avvisi sui materiali sono stime dalle scorte FIO.";
    meta.className = old ? "hint warning" : "hint";
    list.innerHTML = (shown.length ? '<div class="queue-legend">▸ barra piena: dato FIO · ▹ barra a righe e corsivo: stima dell\'app</div>' : "") + shown.map((l) => lineCard(l, now)).join("") || (missing ? "" : '<div class="hint">Nessuna linea di produzione in FIO.</div>');
  }

  syncNotifications();

  // Home: one block per base, with the next lines to run out of work and the workers' supplies.
  const home = $("homeQueues");
  if (!snap) home.textContent = "Importa l'azienda da FIO per vedere le code.";
  else {
    const since = new Date(snap.syncedAt).getTime();
    const openWorkforce = new Set([...home.querySelectorAll("details[data-workforce-site][open]")].map(d=>d.dataset.workforceSite));
    const blocks = snap.bases.map((b) => {
      const rows = lines.filter(l=>l.base===b).sort((a,b)=>(a.deadlines.first??Infinity)-(b.deadlines.first??Infinity)).slice(0,3);
      const queueHtml = rows.length
        ? rows.map((l) => `<div class="home-queue ${l.state.kind}"><span>${escapeHTML(l.line.building)}</span><span class="home-queue-when" data-deadline>${escapeHTML(deadlineText(l.deadlines,now))}</span></div>`).join("")
        : '<div class="hint">Nessuna linea nota in FIO.</div>';
      const forecast=forecastBase(b,now,since,{horizon:now+WORKER_INTERVAL_MS});
      const risk=forecast.warnings[0];
      const riskHtml=risk?`<div class="mini">Rischio scorte previsto (scenario prudenziale): ${escapeHTML(risk.ticker)} · ${escapeHTML(clock(risk.at,now))}</div>`:"";
      return `<div class="home-base"><b>${escapeHTML(b.planet || "Base")}</b>${queueHtml}${riskHtml}${supplyHtml(b, snap, since, now)}<details class="info" data-workforce-site="${escapeHTML(b.siteId || b.planet || "Base")}"${openWorkforce.has(b.siteId || b.planet || "Base") ? " open" : ""}><summary>Soddisfazione lavoratori e rischi scorte · ${workforceSummary(b,since,now)}</summary>${workforceObservationHtml(b, null, now, since)}</details></div>`;
    });
    home.innerHTML = (blocks.length ? blocks.join("") : "Nessuna coda in FIO.") + `<div class="mini">Dati FIO di ${escapeHTML(ago(snap.syncedAt, now))}. Scorte e fabbisogni teorici FIO anche a linee ferme. Prelievi arrotondati per eccesso; intervallo regolare minimo 24 h, prolungabile. Carenze: scenario prudenziale per categoria ogni 24 h; fase, ritardi ed eventi eccezionali ignoti.</div>`;
  }
}

/** Workers' supplies of a base for the Home: FIO figures plus the estimated end, or why there is no figure. */
function supplyHtml(b, snap, since, now) {
  const note = (t) => `<div class="hint home-supply">${t}</div>`;
  if (!b.workers) {
    const st = snap.workforceStatus;
    return note(
      st === 204 ? "Lavoratori: FIO non ha ancora i dati (apri la schermata nel gioco con FIO Client attivo)." :
      st === 200 ? "Lavoratori: FIO non ha dati per questa base." :
      st > 0 ? `Lavoratori: dato non disponibile (HTTP ${st}).` : "Lavoratori: dato non disponibile, aggiorna da FIO.",
    );
  }
  if (!b.stocksKnown) return note("Lavoratori: le scorte della base non sono disponibili da FIO.");
  const supply = workerSupply(b, since);
  if (supply === null) return note("Lavoratori: consumo non disponibile o incompleto; autonomia non calcolabile. Reimporta FIO.");
  if (!supply.length) return note(b.workers.types.every(t=>t.population===0)?"Lavoratori: popolazione 0 verificata.":"Lavoratori: fabbisogno zero noto.");
  const row = (s) => {
    const left = s.runsOut - now;
    return `<div class="home-queue home-supply${left <= 0 ? " idle" : left <= 2 * 86400e3 ? " soon" : ""}"><span><button type="button" class="tk" data-material="${escapeHTML(s.ticker)}">${escapeHTML(s.ticker)}</button> ${escapeHTML(money(s.stock).replace(/,00$/, ""))}${s.essential ? "" : " · lusso"} · ${money(s.autonomyDays)} g</span><span class="home-queue-when">${left <= 0 ? "carenza possibile (stima)" : escapeHTML("carenza da " + clock(s.runsOut, now) + " (fra " + span(left) + ") · stima")}</span></div>`;
  };
  return `<div class="mini home-supply">Scorte per i lavoratori (prime carenze possibili; autonomia teorica)</div>${supply.slice(0, 3).map(row).join("")}`;
}

export async function refreshFromFio(meta = $("fioQueuesMeta"), render = renderQueues) {
  if (!activeProfile()?.fioUser) {
    showView("profilesView");
    $("profileFioUser").focus();
    return;
  }
  if (!hasFioSession()) {
    // The key is never stored: ask for it where it is entered.
    showView("profilesView");
    $("fioSessionKey").focus();
    $("fioConnectionStatus").textContent = "Incolla la chiave API e premi «Importa azienda da FIO» per aggiornare code e scorte.";
    return;
  }
  meta.textContent = "Aggiornamento da FIO…";
  await importCompany();
  render();
}

export function initQueues() {
  $("queueBase").addEventListener("change",renderQueues);
  $("fioQueuesRefresh").addEventListener("click", () => refreshFromFio());
  $("homeFioRefresh").addEventListener("click", () => refreshFromFio());
  on("profiles", renderQueues);
  on("notify", () => syncNotifications(true));
  on("view", (name) => {
    if (name === "plannerView" || name === "dashboardView") renderQueues();
  });
  setInterval(renderQueues, 60000);
  renderQueues();
}
