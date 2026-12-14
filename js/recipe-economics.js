import { WORKER_INTERVAL_MS, needsComplete, demandComplete } from "./workforce-domain.js";
import { estimateWorkerType, combineWorkerCosts } from "./ledger.js";

export const counts = (need, choice) => (typeof choice[need.ticker] === "boolean" ? choice[need.ticker] : need.essential);

// Community estimates, not official coefficients: https://pct.fnar.net/workforce/
const SATISFACTION = {
  PIONEER: { DW: 10/3, RAT: 4, OVE: 5/6, PWO: 1/11, COF: 2/13 },
  SETTLER: { DW: 10/3, RAT: 4, EXO: 1, PT: 5/6, REP: 1/11, KOM: 2/13 },
  TECHNICIAN: { DW: 10/3, RAT: 4, MED: 5/6, HMS: 1, SCN: 1, ALE: 2/13, SC: 1/11 },
  ENGINEER: { DW: 10/3, FIM: 4, MED: 5/6, HSS: 1, PDA: 1, GIN: 2/13, VG: 1/11 },
  // Scientist intermediate coefficients are explicitly not fully verified by PCT.
};
const SCIENTIST_NEEDS = ["DW","MEA","MED","LC","WS","WIN","NST"];
function satisfaction(type, needs, choice) {
  if (!needs?.length || needs.some(n => !Number.isFinite(n.per100) || n.per100 < 0)) return null;
  const required = new Set(needs.filter(n => n.per100 > 0).map(n => n.ticker));
  const coefficients = SATISFACTION[type];
  const expected = type === "SCIENTIST" ? SCIENTIST_NEEDS : coefficients ? Object.keys(coefficients) : [];
  // Do not infer either endpoint from an incomplete list.
  if (!expected.length || required.size !== expected.length || expected.some(t => !required.has(t))) return null;
  const essential = needs.filter(n => n.essential && n.per100 > 0);
  if (!essential.length || needs.some(n => n.essentialKnown === false)) return null;
  if (!essential.some(n => counts(n, choice))) return 0;
  const provided = new Set(needs.filter(n => n.per100 > 0 && counts(n, choice)).map(n => n.ticker));
  if (provided.size === required.size) return 1;
  if (!coefficients) return null;
  return Object.entries(coefficients).reduce((s,[ticker,c]) => s * (provided.has(ticker) ? 1 : 1 / (1 + c)), 1);
}
function recipeChoice(staff, needs, choices) {
  const defaults = {};
  for (const [type,list] of Object.entries(needs || {})) if (staff?.[type] > 0)
    for (const n of list) defaults[n.ticker] = !!(defaults[n.ticker] || n.essential);
  return {...defaults, ...choices};
}
function simulationFactor(staff, needs, choice) {
  if (!staff) return { factor: null, types: [] };
  const types = Object.entries(staff).filter(([,n]) => n > 0).map(([type,n]) => ({
    type, n, value: satisfaction(type, needs?.[type], choice),
    omitted: (needs?.[type] || []).filter(x => x.essential && x.per100 > 0 && !counts(x,choice)).map(x => x.ticker)
  }));
  const total = types.reduce((a,t) => a + t.n,0);
  // Hypothetical full staffing, other factors 1 unless a separate full-satisfaction multiplier is set.
  // A nonworking tier contributes zero; mixed satisfaction weighting is an explicit estimate.
  return { factor: types.some(t => t.value === null) ? null : total ? types.reduce((a,t) => a+t.n*t.value,0)/total : 1, types };
}
/** Merge per-100 demand by type/ticker, never populations or per-base totals.
 * Conflicting or incomplete definitions are exposed instead of picking an arbitrary base.
 * Context: all company bases (same context as the building efficiency aggregate).
 */
export function workerNeeds(bases) {
  const byType = new Map(), conflicts = new Set(), incomplete = new Set(), sets = new Map();
  for (const base of bases) {
    for (const t of base.workers?.types || []) {
      if (!byType.has(t.type)) byType.set(t.type, new Map());
      const map = byType.get(t.type);
      const keys = new Set((t.needs || []).map(n => n.ticker));
      if (sets.has(t.type) && (sets.get(t.type).size !== keys.size || [...keys].some(k => !sets.get(t.type).has(k)))) incomplete.add(t.type);
      if (!sets.has(t.type)) sets.set(t.type, keys);
      if (keys.size !== (t.needs || []).length) incomplete.add(t.type);
      if (base.workers.incomplete || t.needsIncomplete || !t.needs?.length) incomplete.add(t.type);
      for (const n of t.needs || []) {
        const previous = map.get(n.ticker);
        if (previous && (previous.per100 !== n.per100 || previous.essential !== n.essential || n.essentialKnown === false)) conflicts.add(t.type + ":" + n.ticker);
        else if (!previous) map.set(n.ticker, { ...n, perInterval: null });
      }
    }
  }
  if (!byType.size) return null;
  const needs = Object.fromEntries([...byType].map(([type, map]) => [type, [...map.values()].map(n => conflicts.has(type + ":" + n.ticker) || incomplete.has(type) || n.essentialKnown === false ? { ...n, per100: null } : n)]));
  return needs;
}

/**
 * What the workers of one building use per hour, at the Ask prices: workers of each type (from the
 * building) x the needs the user chose to count (default: the essential ones; M25) per worker
 * (UnitsPerOneHundred / 100 per interval). Average accrual over documented 24 h batches; not actual withdrawal times.
 * {perHour} or {why: reason it cannot be computed}.
 */
function workerCost(staff, needs, choices, price, simulated = false) {
  if (!staff) return { why: "numero di lavoratori dell'edificio non disponibile da FIO" };
  if (!needs) return { why: "servono i dati dei lavoratori: importa l'azienda da FIO" };
  const choice = recipeChoice(staff, needs, choices);
  const chosenNeed = n => !simulated || counts(n, choice);
  let perInterval = 0;
  const counted = new Set(), selected = new Set(), missing = new Set(), invalid = new Set(), missingTypes = [];
  const details = [];
  for (const [type, list] of Object.entries(needs)) {
    const n = staff[type];
    if (!(n > 0)) continue;
    for (const need of list) {
      const relevant = Number.isFinite(n) && n > 0;
      const chosen = chosenNeed(need);
      const amount = relevant && Number.isFinite(need.per100) && need.per100 >= 0 ? n * need.per100 / 100 : null;
      const ask = price(need.ticker, "ask");
      const cost = amount === null ? null : amount === 0 ? 0 : Number.isFinite(ask) && ask >= 0 ? amount * ask : null;
      details.push({ ticker: need.ticker, type, relevant, chosen, amount, cost,
        reason: !relevant ? "non consumato dai lavoratori della ricetta" : amount === null ? "consumo FIO mancante" : amount === 0 ? "consumo zero" : cost === null ? "prezzo Ask mancante" : "" });
    }
  }
  for (const [type, n] of Object.entries(staff)) {
    if (!(n > 0)) continue;
    if (!needsComplete(type, needs[type])) missingTypes.push(type.toLowerCase());
    if (!needs[type]?.length) continue;
    for (const need of needs[type].filter(chosenNeed)) {
      selected.add(need.ticker);
      if (!Number.isFinite(need.per100) || need.per100 < 0) {
        invalid.add(need.ticker);
        continue;
      }
      if (need.per100 === 0) continue;
      const p = price(need.ticker, "ask");
      if (!Number.isFinite(p) || p < 0) {
        missing.add(need.ticker);
        continue;
      }
      perInterval += n * (need.per100 / 100) * p;
      counted.add(need.ticker);
    }
  }
  const problems = [];
  if (missingTypes.length) problems.push("FIO non ha un elenco completo o valido dei bisogni dei " + missingTypes.join(", "));
  if (invalid.size) problems.push("consumo FIO non disponibile per " + [...invalid].sort().join(", "));
  if (missing.size) problems.push("manca il prezzo di " + [...missing].sort().join(", "));
  const result = { counted: [...counted].sort(), selected: [...selected].sort(), details, missingTypes };
  return problems.length ? { ...result, why: problems.join("; ") } : { ...result, perHour: perInterval / (WORKER_INTERVAL_MS / 3600e3) };
}

/** Same M59 assumption as the balance, but theoretical quantity per building and
 * the same capacity-weighted base context as FIO efficiency. Manual simulation is separate.
 */
function fioWorkerCost(building, staff, allBases, needs, choices, price) {
  if (!staff) return {why:"numero di lavoratori dell'edificio non disponibile da FIO"};
  const relevant = Object.entries(staff).filter(([,n])=>n>0);
  const bases = allBases.filter(b=>b.lines?.some(l=>l.building===building));
  if (!relevant.length) return {perHour:0, theoreticalDay:0, subtotalDay:0, details:[], counted:[]};
  if (!bases.length) {
    const theoretical=workerCost(staff,needs,choices,price,false);
    return {why:"contesto FIO dell'edificio non disponibile",theoreticalDay:theoretical.perHour===undefined?null:theoretical.perHour*24};
  }
  const estimates=bases.map(b=>{
    const lines=b.lines.filter(l=>l.building===building);
    const weight=lines.every(l=>l.capacityKnown===true&&Number.isFinite(l.capacity)&&l.capacity>0)
      ? lines.reduce((s,l)=>s+l.capacity,0):null;
    const parts=relevant.map(([type,n])=>{
      const t=b.workers?.types?.find(t=>t.type===type);
      const full=!!t&&!t.needsIncomplete&&needsComplete(type,t.needs);
      return estimateWorkerType(t||{type,needs:[]},need=>Number.isFinite(need.per100)&&need.per100>=0?n*need.per100/100:null,price,
        {complete:full,eligible:!!t&&t.population>0,observationComplete:!!t&&demandComplete(t)});
    });
    const combined=combineWorkerCosts(parts,!!b.workers?.incomplete);
    return {...combined,weight,base:b.planet||"Base",details:combined.details.map(d=>({...d,base:b.planet||"Base"}))};
  });
  const totalWeight=estimates.every(e=>Number.isFinite(e.weight)&&e.weight>0)?estimates.reduce((s,e)=>s+e.weight,0):null;
  const mean=key=>totalWeight===null||estimates.some(e=>e[key]===null)?null:estimates.reduce((s,e)=>s+e[key]*e.weight,0)/totalWeight;
  const all=key=>[...new Set(estimates.flatMap(e=>e[key]||[]))].sort();
  const day=mean("cost"), theoreticalDay=mean("theoretical");
  // A partial subtotal uses the whole building denominator, not only the known bases.
  const subtotalDay=totalWeight===null||estimates.every(e=>e.subtotal===null)?null:
    estimates.reduce((s,e)=>s+(e.subtotal??0)*e.weight,0)/totalWeight;
  const problems=[];
  if(totalWeight===null)problems.push("capacità delle linee FIO ignota");
  if(estimates.some(e=>e.incomplete))problems.push("dati dei lavoratori incompleti o personale richiesto assente");
  if(all("missing").length)problems.push("manca il prezzo di "+all("missing").join(", "));
  if(all("invalid").length)problems.push("fabbisogno FIO non disponibile per "+all("invalid").join(", "));
  if(all("uncertain").length)problems.push("soddisfazione non piena o ignota per "+all("uncertain").join(", "));
  return {perHour:day===null?undefined:day/(WORKER_INTERVAL_MS/3600e3),
    why:day===null?problems.join("; ")||"stima parziale: reimporta FIO":"",
    theoreticalDay,subtotalDay,details:estimates.flatMap(e=>e.details),counted:all("counted"),
    selected:[...new Set(estimates.flatMap(e=>e.details.map(d=>d.ticker)))].sort(),
    baseEstimates:estimates.map(({base,cost,theoretical,subtotal})=>({base,cost,theoretical,subtotal}))};
}

/** Capacity-weighted FIO efficiency across all matching building lines. */
export function fioEfficiency(building, bases) {
  const lines = bases.flatMap(b => b.lines || []).filter(l => l.building === building);
  if (!lines.length || lines.some(l => !Number.isFinite(l.efficiency) || l.efficiency < 0 || l.capacityKnown !== true || !Number.isFinite(l.capacity) || l.capacity <= 0)) return null;
  return lines.reduce((sum,l) => sum + l.efficiency * l.capacity,0) / lines.reduce((sum,l) => sum + l.capacity,0);
}

/** Margins of one recipe at the selected Exchange: inputs at Ask, outputs at Bid. */
/** M60: rate is a steady-state estimate, order is a positive integer recipe multiple.
 * Unknown durations or prices propagate independently to monetary values.
 */
export function orderEconomics(r, cycles) {
  const scale=(value,n)=>Number.isFinite(value)&&Number.isFinite(value*n)?value*n:null;
  const single=r.outputs.length===1&&Number.isFinite(r.outputs[0].amount)&&r.outputs[0].amount>0?r.outputs[0].amount:null;
  const n=Number.isSafeInteger(cycles)&&cycles>0?cycles:null;
  return {grossDay:scale(r.perHour,24),netDay:scale(r.netPerHour,24),
    grossUnit:single===null?null:scale(r.margin,1/single),netUnit:single===null?null:scale(r.net,1/single),single,
    cycles:n,quantity:n===null?[]:r.outputs.map(p=>({ticker:p.ticker,amount:scale(p.amount,n)})),
    inputs:n===null?[]:r.inputs.map(p=>({ticker:p.ticker,amount:scale(p.amount,n)})),
    duration:n===null?null:scale(r.workerCycleHours,n),gross:n===null?null:scale(r.margin,n),
    net:n===null||r.workerCycleHours===null?null:scale(r.net,n),
    workers:n===null||r.workerCycleHours===null?null:scale(r.workerHour,r.workerCycleHours*n)};
}

export function calcRecipe(r, settings, {bases, staff, choices, price}) {
  const needs = workerNeeds(bases);
  const costParts = r.inputs.map((x) => ({ ...x, price: price(x.ticker, "ask") }));
  const revParts = r.outputs.map((x) => ({ ...x, price: price(x.ticker, "bid") }));
  const validPrice = x => Number.isFinite(x.price) && x.price >= 0;
  const complete = costParts.every(validPrice) && revParts.length > 0 && revParts.every(validPrice);
  const sum = (parts) => parts.reduce((s, x) => s + (x.price ?? 0) * x.amount, 0);
  const margin = complete ? sum(revParts) - sum(costParts) - settings.fee : null;
  // FIO already includes its own factors. Simulate only with a separate hypothetical multiplier.
  const fioEffValue = fioEfficiency(r.building, bases);
  const simulated = settings.mode === "simulation";
  const sim = simulated ? simulationFactor(staff, needs, recipeChoice(staff, needs, choices)) : null;
  const fullMultiplier = settings.efficiency ?? 1;
  const eff = simulated ? fullMultiplier === 0 ? 0 : sim.factor === null ? null : sim.factor * fullMultiplier : fioEffValue;
  const effSource = simulated ? "simulazione, pieno organico e fattori esterni ipotetici" : eff === null ? "FIO non la dà" : "FIO";
  const hours = r.hours && eff !== null && eff > 0 ? r.hours / eff : null;
  // Net of the workers (M6): they use goods for as long as the cycle lasts.
  const w = simulated ? workerCost(staff, needs, choices, price, true) : fioWorkerCost(r.building, staff, bases, needs, choices, price);
  const perHour = eff === 0 ? 0 : margin !== null && hours ? margin / hours : null;
  return {
    ...r,
    eff,
    effSource,
    simulated,
    sim,
    fullMultiplier,
    basesMissingWorkers: bases.filter(b => !b.workers).map(b => b.planet || "Base"),
    workerHour: w.perHour ?? null,
    workerTheoreticalDay: w.theoreticalDay ?? null,
    workerSubtotalDay: w.subtotalDay ?? null,
    workerBaseEstimates: w.baseEstimates || [],
    workerCounted: w.counted || [],
    workerSelected: w.selected || [],
    workerDetails: w.details || [],
    workerMissingTypes: w.missingTypes || [],
    workerCycleHours: hours,
    workerWhy: w.why || "",
    net: margin !== null && hours && w.perHour !== undefined ? margin - w.perHour * hours : null,
    netPerHour: perHour !== null && w.perHour !== undefined ? perHour - w.perHour : null,
    costParts,
    revParts,
    cost: complete ? sum(costParts) : null,
    margin: eff === 0 ? null : margin,
    perHour,
    total: settings.cycles === null ? null : eff === 0 ? 0 : hours !== null && margin !== null ? margin * settings.count * settings.cycles : null,
    complete,
  };
}

export const partTotal = parts => parts.every(p=>Number.isFinite(p.price)&&p.price>=0&&Number.isFinite(p.price*p.amount)) ? parts.reduce((sum,p)=>sum+p.price*p.amount,0) : null;

