import { code } from "./data-values.js";
import { isTicker } from "./ticker.js";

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

// FIO satisfaction is a fraction, not a quantity consumed. Preserve provenance for old snapshots.
export function readSatisfaction(raw) {
  if (raw === undefined || raw === null) return { value: null, status: "assente" };
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1
    ? { value: raw, status: "valido" } : { value: null, status: "invalido" };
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
    for (const [sourceIndex, line] of production.data.slice(0, 200).entries()) {
      if (!line || typeof line !== "object" || Array.isArray(line)) continue;
      const raw = Array.isArray(line.Orders) ? line.Orders : [];
      const parsed = raw.slice(0, 200).map((order,index)=>({order,index,parsed:readOrder(order)}));
      const orders = parsed.map(x=>x.parsed).filter(Boolean);
      const incompleteOrders = parsed.filter(x=>!x.parsed).map(({order,index})=>({index,recipe:String(order?.StandardRecipeName||"").slice(0,80),inputs:parts(order?.Inputs),outputs:parts(order?.Outputs),started:num(order?.StartedEpochMs),completion:num(order?.CompletionEpochMs),durationMs:num(order?.DurationMs),recurring:typeof order?.Recurring==="boolean"?order.Recurring:null,halted:!!order?.IsHalted,reason:parts(order?.Outputs).length?"Durata non determinabile":"Prodotti non leggibili"}));
      const base=baseFor(line.SiteId, line.PlanetName, line.PlanetNaturalId, line.PlanetIdentifier);
      (base.lineSources??=[]).push(sourceIndex);
      base.lines.push({
        building: buildingOf(line, orders),
        capacity: Math.max(1, Math.min(200, Math.floor(num(line.Capacity) || 1))),
        capacityKnown: Number.isInteger(num(line.Capacity)) && num(line.Capacity) > 0 && num(line.Capacity) <= 200,
        efficiency: num(line.Efficiency),
        seenAt: fioTime(line.Timestamp), // when FIO last saw this line in the game
        observedAt, // local receipt; fallback only, never presented as FIO Timestamp
        ordersKnown: Array.isArray(line.Orders),
        fioOrders: Array.isArray(line.Orders) ? raw.length : null, // absent Orders is not a known empty queue
        orders,
        ...(incompleteOrders.length?{incompleteOrders}:{}),
      });
    }

  const unassignedStores=[];
  if (storage.status === 200 && Array.isArray(storage.data)) {
    const stores = storage.data.filter((s) => s && typeof s === "object" && String(s.Type || "").toUpperCase() === "STORE");
    const seenStores=new Set();
    for (const s of stores) {
      // Never use a store from a different explicit SiteId, even if the planet name matches.
      const candidates = bases.filter(x => (!s.AddressableId || !x.siteId) && sameText(x.planet, s.Name));
      const only = stores.length === 1 && bases.length === 1 && (!s.AddressableId || !bases[0].siteId) ? bases[0] : null;
      const b = bases.find(x => x.siteId && x.siteId === s.AddressableId) ||
        (candidates.length === 1 ? candidates[0] : null) || only;
      // An unmatched STORE is not evidence of a base or of a rental contract.
      // Keep it for consultation only; do not attach it to the production ledger.
      // M38: these identifiers, loads, capacities and unit dimensions were verified on /storage.
      if(b)b.stores ??= [];
      const nonnegative=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
      const id=typeof s.StorageId==="string"&&s.StorageId?s.StorageId:null;
      if(id&&seenStores.has(id)){if(b)b.stocksObservationComplete=false;for(const x of bases)if(x.stores?.some(v=>v.id===id)){x.stocksObservationComplete=false;for(const old of x.stores.filter(v=>v.id===id)){old.complete=false;old.siteVerified=false;}}for(const x of unassignedStores)if(x.id===id)x.complete=false;continue;}
      if(id)seenStores.add(id);
      const rawItems = Array.isArray(s.StorageItems) ? s.StorageItems : [];
      const isShipment = i => String(i?.Type || "").toUpperCase() === "SHIPMENT";
      const materialItems = rawItems.filter(i => !isShipment(i));
      const shipments = rawItems.filter(isShipment).map(i => ({weight:nonnegative(i.TotalWeight),volume:nonnegative(i.TotalVolume)}));
      const items = parts(materialItems);
      const materialsComplete = Array.isArray(s.StorageItems) && items.length === materialItems.length;
      const normalized={id,siteVerified:!!b?.siteId&&s.AddressableId===b.siteId,name:String(s.Name||"Magazzino").slice(0,80),seenAt:fioTime(s.Timestamp),items,...(shipments.length?{shipments}:{}),complete:materialsComplete,weight:nonnegative(s.WeightLoad),weightCapacity:nonnegative(s.WeightCapacity),
        volume:nonnegative(s.VolumeLoad),volumeCapacity:nonnegative(s.VolumeCapacity),
        units:materialItems.filter(i=>isTicker(code(i?.MaterialTicker))).map(i=>({ticker:code(i.MaterialTicker),weight:nonnegative(i.MaterialWeight),volume:nonnegative(i.MaterialVolume)}))};
      if(!b){unassignedStores.push({...normalized,address:typeof s.AddressableId==="string"?s.AddressableId:null});continue;}
      b.stores.push(normalized);
      b.stocksKnown = true;
      b.stocksObservationComplete = b.stocksObservationComplete !== false &&
        materialsComplete;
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
    collections: Object.fromEntries([["production",production],["storage",storage],["workforce",workforce]].map(([key,response])=>{
      const valid=response.status===200&&Array.isArray(response.data);
      const complete=valid&&(key==="production"?productionComplete&&bases.every(b=>b.lines.every(l=>l.ordersKnown&&l.fioOrders===l.orders.length&&!l.orders.some(o=>o.partsIncomplete))):key==="storage"?response.data.every(s=>s&&typeof s==="object"&&!Array.isArray(s))&&bases.every(b=>!b.stocksKnown||b.stocksObservationComplete===true):response.data.length<=30&&response.data.every(w=>w&&typeof w==="object"&&!Array.isArray(w)&&Array.isArray(w.Workforces)));
      const timestamps=key==="production"?bases.flatMap(b=>b.lines.map(l=>l.seenAt)):key==="storage"?[...bases.flatMap(b=>b.stores||[]),...unassignedStores].map(s=>s.seenAt):bases.map(b=>b.workers?.seenAt);
      const known=timestamps.filter(Number.isFinite);
      return [key,{attemptedAt:observedAt,importedAt:complete?observedAt:null,observedAt:known.length?Math.max(...known):null,result:!valid?"failed":complete?(response.data.length?"received":"empty"):"partial",status:response.status}];
    })),
    productionStatus: production.status,
    productionComplete: productionComplete&&bases.every(b=>b.lines.every(l=>l.ordersKnown&&l.fioOrders===l.orders.length&&!l.orders.some(o=>o.partsIncomplete))),
    productionDiagnostics: {receivedLines: Array.isArray(production.data)&&production.status===200?production.data.length:null, interpretedLines:bases.reduce((n,b)=>n+b.lines.length,0), limit:200},
    storageStatus: storage.status,
    workforceStatus: workforce.status,
    bases: anyData ? bases : [],
    ...(unassignedStores.length?{unassignedStores}:{}),
  };
}

// A failed collection must not erase the previous observation. A partial response
// remains inspectable; do not infer missing orders or availability from it.
export function retainCollections(next, previous, {background=false}={}) {
  if(next.collections.production.result==="partial"){
    next.productionComplete=false;
    for(const b of next.bases)for(const l of b.lines)l.stale=true;
  }
  if(!previous)return next;
  const keys=["production","storage","workforce"];
  const matches=(a,b)=>a.siteId&&b.siteId?a.siteId===b.siteId:!!a.planet&&a.planet===b.planet;
  for(const key of keys){
    const current=next.collections[key], old=previous.collections?.[key];
    const untouched=background&&key!=="production";
    if(!untouched&&current.result!=="failed"&&current.result!=="partial")continue;
    if(untouched){next.collections[key]=old||{attemptedAt:null,importedAt:null,observedAt:null,result:"unknown",status:previous[key+"Status"]};next[key+"Status"]=previous[key+"Status"];}
    else next.collections[key]={...current,importedAt:old?.importedAt??null,observedAt:old?.observedAt??current.observedAt,retained:true};
    for(const prior of previous.bases||[]){
      let b=next.bases.find(x=>matches(x,prior));
      if(!b){b={planet:prior.planet,siteId:prior.siteId,lines:[],stocks:{},stocksKnown:false,workers:null};next.bases.push(b);}
      if(key==="production"){
        if(current.result==="partial"&&b.lines.length){b.partialLines=b.lines;b.partialLineSources=b.lineSources;}
        b.lines=(prior.lines||[]).map(l=>({...l,stale:true}));
        b.lineSources=prior.lineSources;
      }else if(key==="storage"){
        if(untouched||prior.stocksKnown){Object.assign(b,{stocks:prior.stocks,stocksKnown:prior.stocksKnown,stocksObservationComplete:untouched?prior.stocksObservationComplete:false,stores:(prior.stores||[]).map(s=>untouched?s:{...s,stale:true,complete:false})});}
      }else if(prior.workers){b.workers=untouched?prior.workers:{...prior.workers,stale:true,incomplete:true};}
    }
    if(key==="production")next.productionComplete=false;
    if(key==="storage"&&previous.unassignedStores)next.unassignedStores=previous.unassignedStores;
  }
  return next;
}
