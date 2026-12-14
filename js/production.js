// PROD · Ricette: FIO recipes and per-recipe margin simulator.
// Never fabricates missing prices or durations: incomplete data shows "—".
import { getArray } from "./api.js";
import { market, recipes, price, emit, on } from "./state.js";
import { KEYS, activeProfile } from "./store.js";
import { WORKER_INTERVAL_MS, needsComplete, workforceObservationHtml, demandComplete } from "./queues.js";
import { estimateWorkerType, combineWorkerCosts } from "./ledger.js";
import { showView } from "./nav.js";
import { $, code, dateValue, escapeHTML, fillSelect, money, readJSON, validNum, writeJSON } from "./util.js";

const MAX_PER_SECTION = 120;

// M26: the recipe list is not shown by itself. A search text or a chosen building shows it as before;
// the "Mostra elenco completo" button shows all of it (until "Nascondi elenco").
let showAll = false;

function firstValue(o, keys) {
  for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k];
  return null;
}

function recipeParts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const ticker = code(firstValue(x, ["Ticker", "MaterialTicker", "Material", "CommodityTicker", "ItemTicker", "MaterialCode"]));
      const amount = validNum(firstValue(x, ["Amount", "Quantity", "Count", "Units", "InputAmount", "OutputAmount"]));
      return ticker && amount !== null && amount >= 0 ? { ticker, amount } : null;
    })
    .filter(Boolean);
}

/** FIO recipe -> {id, building, name, inputs, outputs, hours|null, valid}. */
function normalizeRecipe(x, index) {
  if (!x || typeof x !== "object") return null;
  const building = code(firstValue(x, ["BuildingTicker", "Building", "BuildingCode", "Ticker"]));
  const inputs = recipeParts(firstValue(x, ["Inputs", "Input", "MaterialsIn", "InputMaterials"]));
  const outputs = recipeParts(firstValue(x, ["Outputs", "Output", "MaterialsOut", "OutputMaterials"]));
  const ms = firstValue(x, ["TimeMs", "DurationMs", "DurationMilliseconds", "RecipeDurationMs"]);
  const seconds = validNum(firstValue(x, ["TimeSeconds", "DurationSeconds", "Duration", "Time"]));
  let hours = ms !== null ? Number(ms) / 3600000 : seconds !== null ? seconds / 3600 : null;
  if (!Number.isFinite(hours) || hours <= 0) hours = null;
  const name = firstValue(x, ["RecipeName", "Name", "RecipeId", "RecipeTicker"]) || outputs.map((p) => p.ticker).join("+") || "Ricetta " + (index + 1);
  return { id: index, building, name: String(name), inputs, outputs, hours, valid: !!building && outputs.length > 0 };
}

/** "FRM · 12 BEA ← 4 H2O" */
export function recipeLabel(r) {
  const list = (parts) => parts.map((p) => p.amount + " " + p.ticker).join(" + ");
  return r.building + " · " + (list(r.outputs) || r.name) + " ← " + list(r.inputs);
}

export const findRecipe = (id) => recipes.list.find((r) => String(r.id) === String(id));

function fillBuildings() {
  const buildings = [...new Set(recipes.list.map((r) => r.building).filter(Boolean))].sort();
  fillSelect($("prodBuilding"), [["", "Tutti gli edifici"], ...buildings.map((t) => [t, t])]);
}

export async function loadRecipes() {
  $("prodStatus").textContent = "Caricamento ricette FIO…";
  const previous = recipes.list;
  try {
    const list = (await getArray("/recipes/allrecipes", { timeout: 45000 })).map(normalizeRecipe).filter(Boolean);
    if (!list.length) throw Error("nessuna ricetta restituita");
    recipes.list = list;
    recipes.error = "";
    fillBuildings();
    writeJSON(KEYS.recipeCache, { savedAt: new Date().toISOString(), list });
  } catch (e) {
    // Saved recipes stay usable: recipes change only with game updates.
    recipes.list = previous;
    recipes.error = e.message;
  }
  await loadBuildings();
  renderProduction();
  emit("recipes");
}

// ---- Workers per building (FIO /building/allbuildings, public) ----
// Real fields (checked on a response of 7 Dec 2026): Ticker, Pioneers, Settlers, Technicians,
// Engineers, Scientists. Read as the workers of each type the building employs; a missing or
// non-numeric field leaves that building without a net margin, never a guessed number.

const STAFF_FIELDS = { PIONEER: "Pioneers", SETTLER: "Settlers", TECHNICIAN: "Technicians", ENGINEER: "Engineers", SCIENTIST: "Scientists" };
const staffOf = new Map(); // building ticker -> {PIONEER: n, ...}

function readStaff(list) {
  const out = new Map();
  for (const b of Array.isArray(list) ? list : []) {
    const ticker = code(b?.Ticker);
    if (!ticker) continue;
    const staff = {};
    for (const [type, field] of Object.entries(STAFF_FIELDS)) {
      const n = validNum(b[field]);
      if (n === null || n < 0) {
        staff[type] = null;
        break;
      }
      staff[type] = n;
    }
    if (Object.values(staff).every((n) => n !== null) && Object.keys(staff).length === 5) out.set(ticker, staff);
  }
  return out;
}

async function loadBuildings() {
  try {
    const raw = await getArray("/building/allbuildings", { timeout: 45000 });
    const read = readStaff(raw);
    if (!read.size) return;
    staffOf.clear();
    read.forEach((v, k) => staffOf.set(k, v));
    writeJSON(KEYS.buildingCache, { savedAt: new Date().toISOString(), list: [...read] });
  } catch {
    // Saved data stays usable: the staff of a building changes only with game updates.
  }
}

function restoreBuildings() {
  const c = readJSON(KEYS.buildingCache, null);
  if (!c || !Array.isArray(c.list) || !dateValue(c.savedAt)) return;
  for (const e of c.list)
    if (Array.isArray(e) && typeof e[0] === "string" && e[1] && Object.keys(STAFF_FIELDS).every((t) => Number.isFinite(e[1][t]) && e[1][t] >= 0)) staffOf.set(e[0], e[1]);
}

/**
 * M25: which worker needs the Net counts. FIO says per need whether it is essential; the user can
 * override it per material with the checkboxes (saved in the preferences, KEYS.prefs). With no
 * choice made, only the essential ones count (N11).
 */
const needChoice = () => {
  const c = readJSON(KEYS.prefs).simulationWorkerNeeds;
  return c && typeof c === "object" && !Array.isArray(c) ? c : {};
};
/** The automatic balance uses theoretical full demand, never simulation preferences. */
export const countsNeed = () => true;
const counts = (need, choice = needChoice()) => (typeof choice[need.ticker] === "boolean" ? choice[need.ticker] : need.essential);

const WORKER_NAMES = { PIONEER: "Pionieri", SETTLER: "Coloni", TECHNICIAN: "Tecnici", ENGINEER: "Ingegneri", SCIENTIST: "Scienziati" };
const workerName = (type) => Object.hasOwn(WORKER_NAMES, type) ? WORKER_NAMES[type] : type;
const workerClass = (type) => Object.hasOwn(WORKER_NAMES, type) ? type.toLowerCase() : "unknown";

function workerDot(type) {
  return `<span class="worker-dot worker-dot-${workerClass(type)}" aria-hidden="true"></span>`;
}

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
function recipeChoice(staff, needs) {
  const defaults = {};
  for (const [type,list] of Object.entries(needs || {})) if (staff?.[type] > 0)
    for (const n of list) defaults[n.ticker] = !!(defaults[n.ticker] || n.essential);
  return {...defaults, ...needChoice()};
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
function needControls(needs) {
  const byTicker = new Map();
  for (const [type, list] of Object.entries(needs)) for (const n of list) {
    const previous = byTicker.get(n.ticker);
    const types = previous?.types || new Set();
    types.add(type);
    byTicker.set(n.ticker, { ...n, types, essential: !!(n.essential || previous?.essential) });
  }
  const choice = needChoice();
  const order = Object.keys(WORKER_NAMES);
  const sortTypes = (types) => [...types].sort((a, b) => (order.includes(a) ? order.indexOf(a) : order.length) - (order.includes(b) ? order.indexOf(b) : order.length) || a.localeCompare(b));
  const controls = [...byTicker.values()]
    .sort((a, b) => Number(b.essential) - Number(a.essential) || a.ticker.localeCompare(b.ticker))
    .map((n) => {
      const types = sortTypes(n.types);
      const names = types.map(workerName).join(", ");
      return `<label class="check-row need-option"><input type="checkbox" data-need="${escapeHTML(n.ticker)}" data-essential="${n.essential ? "true" : "false"}"${counts(n, choice) ? " checked" : ""} /> <span class="need-option-content"><span>${escapeHTML(n.ticker)}${n.essential ? "" : " · lusso"}</span><span class="worker-dots" role="img" aria-label="${escapeHTML(names)}" title="${escapeHTML(names)}">${types.map(workerDot).join("")}</span></span></label>`;
    })
    .join("");
  if (!controls) return "";
  const legendTypes = sortTypes(new Set([...Object.keys(WORKER_NAMES), ...[...byTicker.values()].flatMap((n) => [...n.types])]));
  const legend = legendTypes.map((type) => `<span>${workerDot(type)} ${escapeHTML(workerName(type))}</span>`).join("");
  return `<div class="worker-legend" aria-label="Legenda tipi di lavoratori">${legend}</div><div class="need-grid">${controls}</div>`;
}

function recipeNeedControls(building, simulated) {
  const staff = staffOf.get(building);
  const needs = workerNeeds();
  if (!simulated) {
    const bases = activeProfile()?.fioSnapshot?.bases || [];
    const matching = bases.filter(b => b.lines?.some(l => l.building === building));
    return '<div class="micro-note">Situazione FIO: stima dei costi secondo soddisfazione rilevata (100% = ipotesi di fabbisogno pieno), non consumo effettivo; passa a Simulazione per selezionare i bisogni.</div>' +
      (!staff || !matching.length ? '<div class="mini">Contesto FIO dell’edificio ignoto; aggiorna e reimporta FIO.</div>' :
        matching.map(b => workforceObservationHtml(b, staff, Date.now(), Date.parse(activeProfile()?.fioSnapshot?.syncedAt))).join(""));
  }
  if (!staff || !needs) return '<div class="micro-note">Spunte della simulazione non disponibili: mancano i dati FIO dell’edificio o dei lavoratori. Aggiorna i dati in Produzione e reimporta l’azienda in Profili.</div>';
  const relevant = Object.fromEntries(Object.entries(needs).filter(([type]) => staff[type] > 0));
  const controls = needControls(relevant);
  return controls ? `<div class="micro-note">Simulazione · seleziona o deseleziona ciascun bisogno. Scelta salvata separatamente, comune alle ricette; non modifica FIO o Bilancio. Di partenza contano solo gli essenziali.</div><div class="micro-note">Pallini: tipi richiesti da questo edificio che usano il bene secondo FIO.</div>${controls}` : '<div class="micro-note">Nessun bisogno pertinente disponibile; verificare i dati dei lavoratori FIO.</div>';
}

/** Merge per-100 demand by type/ticker, never populations or per-base totals.
 * Conflicting or incomplete definitions are exposed instead of picking an arbitrary base.
 * Context: all company bases (same context as the building efficiency aggregate).
 */
function workerNeeds() {
  const bases = activeProfile()?.fioSnapshot?.bases || [];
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
function workerCost(building, simulated = false) {
  const staff = staffOf.get(building);
  if (!staff) return { why: "numero di lavoratori dell'edificio non disponibile da FIO" };
  const needs = workerNeeds();
  if (!needs) return { why: "servono i dati dei lavoratori: importa l'azienda da FIO" };
  const choice = recipeChoice(staff, needs);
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
function fioWorkerCost(building) {
  const staff = staffOf.get(building);
  if (!staff) return {why:"numero di lavoratori dell'edificio non disponibile da FIO"};
  const relevant = Object.entries(staff).filter(([,n])=>n>0);
  const bases = (activeProfile()?.fioSnapshot?.bases || []).filter(b=>b.lines?.some(l=>l.building===building));
  if (!relevant.length) return {perHour:0, theoreticalDay:0, subtotalDay:0, details:[], counted:[]};
  if (!bases.length) {
    const theoretical=workerCost(building,false);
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
function fioEfficiency(building) {
  const lines = (activeProfile()?.fioSnapshot?.bases || []).flatMap(b => b.lines || []).filter(l => l.building === building);
  if (!lines.length || lines.some(l => !Number.isFinite(l.efficiency) || l.efficiency < 0 || l.capacityKnown !== true || !Number.isFinite(l.capacity) || l.capacity <= 0)) return null;
  return lines.reduce((sum,l) => sum + l.efficiency * l.capacity,0) / lines.reduce((sum,l) => sum + l.capacity,0);
}

const cleanPart = (p) => p && typeof p.ticker === "string" && Number.isFinite(p.amount);

/** Recipes saved by the last successful download. */
export function restoreRecipes() {
  restoreBuildings();
  const c = readJSON(KEYS.recipeCache, null);
  if (!c || !Array.isArray(c.list) || !dateValue(c.savedAt)) return;
  recipes.list = c.list.filter(
    (r) => r && Number.isInteger(r.id) && typeof r.building === "string" && typeof r.name === "string" &&
      Array.isArray(r.inputs) && Array.isArray(r.outputs) && r.inputs.every(cleanPart) && r.outputs.every(cleanPart) &&
      (r.hours === null || Number(r.hours) > 0),
  );
  if (!recipes.list.length) return;
  fillBuildings();
  renderProduction();
  emit("recipes");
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

function calcRecipe(r, settings) {
  const costParts = r.inputs.map((x) => ({ ...x, price: price(x.ticker, "ask") }));
  const revParts = r.outputs.map((x) => ({ ...x, price: price(x.ticker, "bid") }));
  const validPrice = x => Number.isFinite(x.price) && x.price >= 0;
  const complete = costParts.every(validPrice) && revParts.length > 0 && revParts.every(validPrice);
  const sum = (parts) => parts.reduce((s, x) => s + (x.price ?? 0) * x.amount, 0);
  const margin = complete ? sum(revParts) - sum(costParts) - settings.fee : null;
  // FIO already includes its own factors. Simulate only with a separate hypothetical multiplier.
  const fioEffValue = fioEfficiency(r.building);
  const simulated = settings.mode === "simulation";
  const sim = simulated ? simulationFactor(staffOf.get(r.building), workerNeeds(), recipeChoice(staffOf.get(r.building), workerNeeds())) : null;
  const fullMultiplier = settings.efficiency ?? 1;
  const eff = simulated ? fullMultiplier === 0 ? 0 : sim.factor === null ? null : sim.factor * fullMultiplier : fioEffValue;
  const effSource = simulated ? "simulazione, pieno organico e fattori esterni ipotetici" : eff === null ? "FIO non la dà" : "FIO";
  const hours = r.hours && eff !== null && eff > 0 ? r.hours / eff : null;
  // Net of the workers (M6): they use goods for as long as the cycle lasts.
  const w = simulated ? workerCost(r.building, true) : fioWorkerCost(r.building);
  const perHour = eff === 0 ? 0 : margin !== null && hours ? margin / hours : null;
  return {
    ...r,
    eff,
    effSource,
    simulated,
    sim,
    fullMultiplier,
    basesMissingWorkers: (activeProfile()?.fioSnapshot?.bases || []).filter(b => !b.workers).map(b => b.planet || "Base"),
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

function readSettings() {
  return {
    mode: $("prodMode").value,
    fee: Math.max(0, Number($("prodFee").value) || 0),
    count: Math.max(1, Math.floor(Number($("prodCount").value) || 1)),
    cycles: (()=>{const n=Number($("prodCycles").value);return Number.isSafeInteger(n)&&n>=1&&n<=999?n:null;})(),
    efficiency: (() => {
      const raw = $("prodEfficiency").value.trim();
      return raw !== "" && Number.isFinite(Number(raw)) && Number(raw) >= 0 ? Math.min(500, Number(raw)) / 100 : null; // empty = hypothetical 100% in simulation only
    })(),
  };
}

const fmt = (x) => Number.isFinite(x) ? money(x) : "—";

function partLine(x) {
  const name = market.materials.get(x.ticker) || "";
  const total = Number.isFinite(x.price) && x.price >= 0 && Number.isFinite(x.price*x.amount) ? x.price*x.amount : null;
  return `<li><div><button type="button" class="tk" data-material="${escapeHTML(x.ticker)}">${escapeHTML(x.ticker)}</button> ${escapeHTML(name)}</div><div class="mini">${escapeHTML(String(x.amount))} × ${fmt(x.price)} /unità <strong class="prod-part-total">= ${fmt(total)}</strong></div></li>`;
}

const partTotal = parts => parts.every(p=>Number.isFinite(p.price)&&p.price>=0&&Number.isFinite(p.price*p.amount)) ? parts.reduce((sum,p)=>sum+p.price*p.amount,0) : null;

const list = (parts) => parts.map((p) => p.amount + " " + p.ticker).join(" + ");

/** Where the efficiency applied to a recipe comes from (M39). FIO gives a fraction: 1.588 = 158.8%. */
function fioEff(r) {
  const e = fioEfficiency(r.building);
  const pct = (x) => Number.isFinite(x) ? escapeHTML(money(x * 100).replace(/,00$/, "") + "%") : "—";
  return ` Efficienza applicata: ${pct(r.eff)} (${escapeHTML(r.effSource)}).${e !== null ? ` FIO riporta ${escapeHTML(String(Math.round(e * 1000) / 1000))} per le tue linee ${escapeHTML(r.building)} (media ponderata per edifici di tutte le basi).` : ""}`;
}

function marginTable(r,o) {
  const labels = ["Ciclo","Ora / edificio","Giorno a regime",...(o.single===null?[]:["Unità"])];
  const cells = (values,attrs) => values.map((value,i)=>`<span class="prod-margin-cell" data-margin-row="${i+2}"><strong ${attrs[i]||""}>${fmt(value)}</strong></span>`).join("");
  const note = r.workerWhy ? "Netto non disponibile: "+r.workerWhy : r.eff===0 ? "Produzione ferma: nessun ciclo futuro; i lavoratori mantengono i bisogni." : r.eff===null?"Efficienza non disponibile.":"";
  return `<div class="prod-margin-table"><div class="prod-margin-labels"><b>Margine</b>${labels.map((v,i)=>`<span class="prod-margin-cell" data-margin-row="${i+2}">${v}</span>`).join("")}</div><div data-worker-gross><b>Lordo</b>${cells([r.margin,r.perHour,o.grossDay,...(o.single===null?[]:[o.grossUnit])],["","","data-gross-day","data-gross-unit"])}</div><div data-worker-net><b>Netto stimato</b>${cells([r.net,r.netPerHour,o.netDay,...(o.single===null?[]:[o.netUnit])],["","","data-net-day","data-net-unit"])}${note?`<span class="prod-margin-note mini">${escapeHTML(note)}</span>`:""}</div></div><div class="mini">Giorno a regime = 24 × margine orario, non previsione del Bilancio.${o.single===null?" Margine per unità non attribuibile: più prodotti o quantità non valida.":""}</div>`;
}

function simulationHtml(r) {
  const duration = r.workerCycleHours === null ? "—" : money(r.workerCycleHours) + " h";
  const eff = r.eff === null ? "—" : money(r.eff * 100) + "%";
  const status = r.eff === 0 ? "Produzione ferma" : r.eff === null ? "Efficienza non determinabile" : "Durata stimata " + duration;
  const types = r.sim?.types.map(t => `<div class="mini">${escapeHTML(workerName(t.type))}: ${t.value === null ? "soddisfazione non determinabile" : "soddisfazione stimata " + money(t.value*100) + "%"}${t.omitted.length ? " · essenziali esclusi: " + escapeHTML(t.omitted.join(", ")) : ""}${t.value === 0 ? " · categoria ferma" : ""}</div>`).join("") || "";
  return `<div class="micro-note">${r.simulated ? "Simulazione (stime comunitarie PCT, pieno organico, media per addetti nelle categorie miste (approssimazione, FAQ documenta la disponibilità, non soddisfazioni diverse), fattori esterni ipotetici: " + money(r.fullMultiplier * 100) + "% a piena soddisfazione; nessun bonus FIO)." : "Situazione FIO (efficienza rilevata, nessun bonus riapplicato; aggregazione per edificio tra le basi)."} Efficienza: ${eff}. ${status}.</div>${types}${r.basesMissingWorkers.length ? '<div class="mini">Dati lavoratori mancanti nelle basi: ' + escapeHTML(r.basesMissingWorkers.join(", ")) + '. Definizioni teoriche dalle altre basi.</div>' : ""}<div class="micro-note">Costo lavoratori stimato al giorno/edificio: ${fmt(r.workerHour === null ? null : r.workerHour * 24)}</div>${r.simulated ? "" : `<div class="micro-note">Riferimento teorico completo al giorno/edificio: ${fmt(r.workerTheoreticalDay)}.${r.workerWhy ? " Subtotale parziale dei bisogni al 100% (stima): " + fmt(r.workerSubtotalDay) + ". Netto non determinabile; nessun costo zero dedotto dalla soddisfazione." : ""}</div>${r.workerBaseEstimates.map(b=>`<div class="mini">${escapeHTML(b.base)} · stima/edificio: ${fmt(b.cost)}${b.cost===null?" · subtotale parziale "+fmt(b.subtotal):""} · teorico completo ${fmt(b.theoretical)}</div>`).join("")}`}`;
}
function countedHtml(r) {
  const notCounted = [...new Set(r.workerDetails.filter((d) => d.relevant && d.chosen && d.cost === null).map((d) => d.ticker))].sort();
  return `Contati ora: ${r.workerCounted.join(", ") || "nessuno"}.${notCounted.length ? ` Selezionati ma non calcolabili: ${notCounted.join(", ")}.` : ""}`;
}

const needQuantity = (v) => Number.isFinite(v) ? v.toLocaleString("it-IT", { maximumFractionDigits: 4, minimumFractionDigits: 0 }) : "—";

function workerDetailHtml(r) {
  const groups = new Map();
  for (const d of r.workerDetails) {
    if (!groups.has(d.ticker)) groups.set(d.ticker, []);
    groups.get(d.ticker).push(d);
  }
  if (!groups.size) return '<div class="mini">Dettaglio bisogni non disponibile.</div>';
  const factor = r.workerCycleHours === null ? null : r.workerCycleHours * 3600e3 / WORKER_INTERVAL_MS;
  const lines = [...groups].sort(([a],[b]) => a.localeCompare(b)).map(([ticker, rows]) => {
    const body = rows.map((d) => {
      const type = escapeHTML((d.base ? d.base + " · " : "") + workerName(d.type));
      if (!d.relevant) return `<div class="mini">${type}: non consumato dai lavoratori della ricetta</div>`;
      const periodFactor = factor ?? 1;
      const amount = d.amount !== null ? d.amount * periodFactor : null;
      const cost = d.cost !== null ? d.cost * periodFactor : null;
      const status = d.reason || (!d.chosen ? "escluso dalla selezione" : factor === null ? "durata non disponibile" : "conteggiato");
      const applied = !d.chosen ? 0 : cost;
      return `<div class="worker-detail-row"><span>${type} · ${needQuantity(amount)} unità/${factor === null ? "giorno" : "ciclo"}</span><strong>${fmt(applied)}</strong></div><div class="mini">${escapeHTML(status)}${!r.simulated && d.theoretical !== null && d.theoretical !== undefined ? " · teorico " + fmt(d.theoretical * periodFactor) : ""}${!d.chosen && cost !== null ? " · costo se selezionato: " + fmt(cost) : ""}</div>`;
    }).join("");
    return `<div class="worker-detail-item"><b>${escapeHTML(ticker)}</b>${body}</div>`;
  }).join("");
  return `<div class="micro-note">Stima per ${factor === null ? "giorno (ciclo non determinabile)" : "ciclo"}, per edificio · ${r.simulated ? "costo imputato al Netto" : "fabbisogno teorico e stima per base, solo bisogni al 100% conteggiati; se parziale il Netto resta ignoto"} (Ask, valuta Exchange). Fabbisogni teorici su 24 h per risorsa; costo medio ripartito sul ciclo, non prelievo effettivo. Prelievi interi arrotondati per eccesso, con intervallo regolare prolungabile; fase e ritardo esatto ignoti.</div>${lines}${r.workerMissingTypes.length ? '<div class="mini">Dati mancanti per altri tipi di lavoratori: il dettaglio può essere incompleto.</div>' : ""}`;
}

// Recompute the complete filtered ranking, including recipes outside the visible limit.
function refreshWorkerMargins() {
  renderProduction(true);
}
function orderHtml(o) {
  const items=parts=>parts.map(p=>`${needQuantity(p.amount)} ${escapeHTML(p.ticker)}`).join(" + ")||"nessuno";
  return `<details class="info" data-order-economics><summary>Ordine ipotetico · ${o.cycles===null?"moltiplicatore non valido":o.cycles+" cicli per edificio"}</summary>
  <label>Moltiplicatore (cicli per edificio)<input data-order-cycles type="number" min="1" max="999" step="1" value="${escapeHTML($("prodCycles").value)}"></label>
  ${o.cycles===null?'<div class="incomplete">Inserisci un intero da 1 a 999.</div>':`<div class="mini">Output: <span data-order-output>${items(o.quantity)}</span> · Input: ${items(o.inputs)}</div>
  <div class="mini">Durata stimata: <strong data-order-hours>${fmt(o.duration)}</strong> h · Lavoratori: <strong data-order-workers>${fmt(o.workers)}</strong></div>
  <div class="margins"><div><span>Lordo/ordine <strong data-order-gross>${fmt(o.gross)}</strong></span></div><div><span>Netto/ordine <strong data-order-net>${fmt(o.net)}</strong></span></div></div>`}
  <div class="mini">Solo calcolo: nessun ordine aggiunto alle code reali. Quantità per singolo edificio; commissione per ciclo.</div></details>`;
}

function card(r, s, sort) {
  const value = sort === "margin" ? r.margin : r.perHour;
  const cls = value === null ? "" : value >= 0 ? "pos" : "neg";
  const unit = sort === "margin" ? "/ciclo" : "/h";
  const o=orderEconomics(r,s.cycles);
  return `<details class="recipe-row" data-recipe-id="${r.id}"><summary><span class="rr-name"><b>${escapeHTML(r.building)}</b> ${escapeHTML(list(r.outputs) || r.name)} ← ${escapeHTML(list(r.inputs) || "—")}</span><b class="rr-value ${cls}">${value === null ? "—" : money(value) + unit}</b></summary>
<div class="recipe-card"><div class="muted">${escapeHTML(r.name)} · Durata base: ${r.hours ? money(r.hours) + " h" : "non disponibile"}</div>
<div class="mini">Efficienza: ${r.eff===null?"—":money(r.eff*100)+"%"} (${escapeHTML(r.effSource)}) · ${r.eff===0?"Produzione ferma":r.workerCycleHours===null?"Durata non determinabile":"Durata stimata "+money(r.workerCycleHours)+" h"}</div>
${marginTable(r,o)}
${r.complete ? "" : '<div class="incomplete">Prezzi incompleti: margine non calcolabile.</div>'}
<div class="prod-parts"><div><b>Input (Ask)</b><ul>${r.costParts.map(partLine).join("") || "<li>Nessuno</li>"}</ul><div class="mini">Totale input/ciclo: <strong>${fmt(partTotal(r.costParts))}</strong></div></div><div><b>Output (Bid)</b><ul>${r.revParts.map(partLine).join("")}</ul><div class="mini">Totale output/ciclo: <strong>${fmt(r.revParts.length?partTotal(r.revParts):null)}</strong></div></div></div>
<div class="mini">Costo lavoratori/ciclo (stima): <strong>${fmt(r.workerHour===null||r.workerCycleHours===null?null:r.workerHour*r.workerCycleHours)}</strong></div>
${orderHtml(o)}
<div class="recipe-needs">${recipeNeedControls(r.building, r.simulated)}<div class="micro-note" data-worker-counted>${escapeHTML(countedHtml(r))}</div><details class="info"><summary>Dettaglio bisogni per lavoratore</summary><div data-worker-detail>${workerDetailHtml(r)}</div></details></div>
<details class="info" data-prod-assumptions><summary>Soddisfazione e ipotesi</summary><div data-worker-sim>${simulationHtml(r)}</div>
<div class="micro-note">Netto = lordo meno il costo medio stimato dei beni durante il ciclo (Ask). Esclusi carburante, viaggi e riparazioni. È una stima: fabbisogni teorici FIO su 24 h anche a linee ferme (prelievi interi, intervallo prolungabile; fase e ritardo esatto ignoti) e organico previsto dall'elenco edifici FIO.${fioEff(r)}</div></details>
<div class="micro-note">Costi lavoratori stimati, non prelievi effettivi. ${s.count} edifici × ${s.cycles ?? "?"} cicli; commissione manuale: ${fmt(s.fee)} per ciclo. Nessuna conversione valutaria. Margine scenario (lordo): <strong data-worker-total>${fmt(r.total)}</strong>.</div></div></details>`;
}

function section(heading, subtitle, rows, s, sort, openIds = new Set()) {
  const visible = rows.filter((r,i) => i < MAX_PER_SECTION || openIds.has(String(r.id)));
  const body = rows.length
    ? visible.map((r) => card(r, s, sort)).join("") +
      (rows.length > MAX_PER_SECTION ? `<p class="micro-note">Mostrate le prime ${MAX_PER_SECTION} ricette di questa sezione, più quelle già aperte.</p>` : "")
    : '<div class="recipe-empty">Nessuna ricetta trovata.</div>';
  return `<section class="recipe-section"><h3>${heading} (${rows.length})</h3>${subtitle?`<p class="micro-note">${subtitle}</p>`:""}${body}</section>`;
}

export function renderProduction(preserveOpen = false) {
  const open = preserveOpen === true ? [...$("prodResults").querySelectorAll(".recipe-row[open]")].map(el=>({section:[...$("prodResults").querySelectorAll(".recipe-section")].indexOf(el.closest(".recipe-section")), id:el.dataset.recipeId, detail:!!el.querySelector(".recipe-needs details[open]"), order:!!el.querySelector("[data-order-economics][open]"), assumptions:!!el.querySelector("[data-prod-assumptions][open]")})) : [];
  const openIds = i => new Set(open.filter(o=>o.section===i).map(o=>o.id));
  const focused = document.activeElement?.matches("[data-need]") ? {id:document.activeElement.closest(".recipe-row")?.dataset.recipeId, ticker:document.activeElement.dataset.need, section:[...$("prodResults").querySelectorAll(".recipe-section")].indexOf(document.activeElement.closest(".recipe-section"))} : null;
  const summary = $("prodSummary");
  const target = $("prodResults");
  const status = $("prodStatus");
  if (!recipes.list.length) {
    status.textContent = recipes.error ? "Ricette FIO non disponibili: " + recipes.error : "Premi Aggiorna per caricare le ricette.";
    target.innerHTML = "";
    summary.innerHTML = "";
    return;
  }
  const s = readSettings();
  const search = $("prodSearch").value.toLowerCase().trim();
  const building = $("prodBuilding").value;
  const sort = $("prodSort").value;
  if (!search && !building && !showAll) {
    status.textContent = `${recipes.list.length} ricette FIO caricate. Cerca un materiale o una ricetta, oppure scegli un edificio.`;
    summary.innerHTML = "";
    target.innerHTML = '<div class="muted-box">L\'elenco completo è nascosto.<br><button type="button" class="secondary" data-prod-toggle="show">Mostra elenco completo</button></div>';
    return;
  }
  const base = recipes.list.filter((r) => !building || r.building === building);
  const label = (t) => (t + " " + String(market.materials.get(t) || "")).toLowerCase();

  // Material search: an exact ticker (or "TICKER Name") wins, otherwise partial matches.
  // A recipe may appear in both groups if it produces and consumes the material.
  const codes = [...new Set([...market.materials.keys(), ...recipes.list.flatMap((r) => [...r.inputs, ...r.outputs].map((p) => p.ticker))])];
  let tickers = [];
  if (search) {
    const exact = codes.find((t) => t.toLowerCase() === search);
    tickers = exact ? [exact] : codes.filter((t) => label(t) === search);
    if (!tickers.length) tickers = codes.filter((t) => label(t).includes(search));
  }
  const makes = (r) => r.outputs.some((p) => tickers.includes(p.ticker));
  const uses = (r) => r.inputs.some((p) => tickers.includes(p.ticker));
  const text = (r) =>
    [r.building, r.name, ...[...r.inputs, ...r.outputs].map((x) => x.ticker + " " + (market.materials.get(x.ticker) || ""))]
      .join(" ")
      .toLowerCase();

  const metric = (r) => (sort === "margin" ? r.margin : r.perHour) ?? -Infinity;
  const sorter = (a, b) => (sort === "name" ? a.name.localeCompare(b.name) : metric(b) - metric(a));
  const build = (filter) => base.filter(filter).map((r) => calcRecipe(r, s)).sort(sorter);
  const producers = build((r) => !search || makes(r));
  const consumers = search ? build((r) => uses(r)) : [];
  const other = search ? build((r) => text(r).includes(search) && !makes(r) && !uses(r)) : [];

  const unique = new Map([...producers, ...consumers, ...other].map((x) => [x.id, x]));
  const complete = [...unique.values()].filter((x) => x.complete).length;
  status.textContent = search ? `${recipes.list.length} ricette FIO caricate · ${unique.size} corrispondenti · ${complete} con prezzi completi su ${market.loadedMarket || "Exchange non caricato"}.` : `Prezzi completi per ${complete} ricette su ${market.loadedMarket || "Exchange non caricato"}.`;
  summary.innerHTML = search ? `<div class="quote"><div class="mini">Ricette che producono</div><strong>${producers.length}</strong></div><div class="quote"><div class="mini">Ricette che consumano</div><strong>${consumers.length}</strong></div>` : "";
  const what = search ? " " + escapeHTML(search.toUpperCase()) : " materiali";
  const hideButton = !search && !building ? '<button type="button" class="secondary" data-prod-toggle="hide">Nascondi elenco</button>' : "";
  target.innerHTML =
    hideButton +
    section(search?"Ricette per produrre" + what:"Ricette", search?"Il materiale cercato compare tra i prodotti finali.":"", producers, s, sort, openIds(0)) +
    (search?section("Ricette che utilizzano" + what, "Il materiale cercato compare tra gli ingredienti.", consumers, s, sort, openIds(1)):"") +
    (other.length ? section("Altre ricette corrispondenti", "Corrispondenze nel nome della ricetta o dell’edificio.", other, s, sort, openIds(2)) : "");
  const findRow=(section,id)=>[...(target.querySelectorAll(".recipe-section")[section]?.querySelectorAll(".recipe-row")||[])].find(el=>el.dataset.recipeId===id);
  for (const entry of open) {
    const row=findRow(entry.section,entry.id);
    if(row){row.open=true;if(entry.detail)row.querySelector(".recipe-needs details").open=true;if(entry.order)row.querySelector("[data-order-economics]").open=true;if(entry.assumptions)row.querySelector("[data-prod-assumptions]").open=true;}
  }
  if(focused) [...(findRow(focused.section,focused.id)?.querySelectorAll("[data-need]")||[])].find(el=>el.dataset.need===focused.ticker)?.focus({preventScroll:true});
}

/** Recipes that make / use a material, best margin per hour first (for the material sheet). */
export function recipesFor(ticker) {
  const s = readSettings();
  const byHour = (a, b) => (b.perHour ?? -Infinity) - (a.perHour ?? -Infinity);
  const calc = (filter) => recipes.list.filter((r) => r.valid && filter(r)).map((r) => calcRecipe(r, s)).sort(byHour);
  return {
    producers: calc((r) => r.outputs.some((p) => p.ticker === ticker)),
    consumers: calc((r) => r.inputs.some((p) => p.ticker === ticker)),
  };
}

export function initProduction() {
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-prod-toggle]");
    if (t) {
      showAll = t.dataset.prodToggle === "show";
      renderProduction();
      return;
    }
    const b = e.target.closest("[data-prod-search]");
    if (!b) return;
    $("prodSearch").value = b.dataset.prodSearch;
    showView("productionView");
  });
  $("productionView").addEventListener("change", (e) => {
    const order = e.target.closest("[data-order-cycles]");
    if(order){$("prodCycles").value=order.value;renderProduction(true);return;}
    const t = e.target.closest("[data-need]");
    if (!t) return;
    const saved = writeJSON(KEYS.prefs, { ...readJSON(KEYS.prefs), simulationWorkerNeeds: { ...needChoice(), [t.dataset.need]: t.checked } });
    refreshWorkerMargins();
    if (!saved) $("prodStatus").textContent = "Scelta non salvata: la memoria del dispositivo non risponde. Il Netto usa l'ultima scelta salvata.";
  });
  // Old workerNeeds selected costs, not actual supplies: retain it untouched, start new simulation defaults.
  $("prodMode").value = readJSON(KEYS.prefs).productionMode === "simulation" ? "simulation" : "fio";
  const savedEfficiency = readJSON(KEYS.prefs).simulationEfficiency;
  $("prodEfficiency").value = Number.isFinite(savedEfficiency) && savedEfficiency >= 0 ? String(savedEfficiency * 100) : "";
  $("prodEfficiency").disabled = $("prodMode").value !== "simulation";
  $("prodEfficiency").addEventListener("input", () => writeJSON(KEYS.prefs, {...readJSON(KEYS.prefs), simulationEfficiency: readSettings().efficiency}));
  $("prodMode").addEventListener("change", () => {
    writeJSON(KEYS.prefs, { ...readJSON(KEYS.prefs), productionMode: $("prodMode").value });
    $("prodEfficiency").disabled = $("prodMode").value !== "simulation";
    renderProduction(true);
  });
  for (const id of ["prodBuilding", "prodSearch", "prodCount", "prodEfficiency", "prodCycles", "prodFee", "prodSort"])
    $(id).addEventListener("input", () => renderProduction(id === "prodCycles"));
  on("market", renderProduction);
  on("view", (name) => {
    if (name === "productionView") renderProduction();
  });
}
