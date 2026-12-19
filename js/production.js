// PROD · Ricette: FIO recipes and per-recipe margin simulator.
// Never fabricates missing prices or durations: incomplete data shows "—".
import { fetchRecipes, cacheRecipes, staffOf, loadBuildings, restoreRecipeCache } from "./recipe-data.js";
import { market, recipes, price, emit, on } from "./state.js";
import { KEYS, activeProfile } from "./store.js";
import { workerNeeds as calculateWorkerNeeds, fioEfficiency as calculateFioEfficiency, calcRecipe as calculateRecipe } from "./recipe-economics.js";
import { section } from "./production-cards.js";
import { rankRecipes, recipesForMaterial } from "./recipe-ranking.js";
export { orderEconomics } from "./recipe-economics.js";
import { showView } from "./nav.js";
import { $, escapeHTML, fillSelect, money, readJSON, validNum, writeJSON } from "./util.js";

// M26: the recipe list is not shown by itself. A search text or a chosen building shows it as before;
// the "Mostra elenco completo" button shows all of it (until "Nascondi elenco").
let showAll = false;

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
    const list = await fetchRecipes();
    recipes.list = list;
    recipes.error = "";
    fillBuildings();
    cacheRecipes(list);
  } catch (e) {
    // Saved recipes stay usable: recipes change only with game updates.
    recipes.list = previous;
    recipes.error = e.message;
  }
  await loadBuildings();
  renderProduction();
  emit("recipes");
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


// Read current data at the UI boundary; the economic engine receives explicit inputs.
const companyBases = () => activeProfile()?.fioSnapshot?.bases || [];
const workerNeeds = () => calculateWorkerNeeds(companyBases());
const fioEfficiency = building => calculateFioEfficiency(building, companyBases());
const calcRecipe = (r, settings) => calculateRecipe(r, settings, {
  bases: companyBases(), staff: staffOf.get(r.building), choices: needChoice(), price,
});

export function restoreRecipes() {
  if (!restoreRecipeCache()) return;
  fillBuildings();
  renderProduction();
  emit("recipes");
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

// Recompute the complete filtered ranking, including recipes outside the visible limit.
function refreshWorkerMargins() {
  renderProduction(true);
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
  const { producers, consumers, other, unique, complete } = rankRecipes(recipes.list, market.materials, search, building, sort, r => calcRecipe(r, s));
  status.textContent = search ? `${recipes.list.length} ricette FIO caricate · ${unique.size} corrispondenti · ${complete} con prezzi completi su ${market.loadedMarket || "Exchange non caricato"}.` : `Prezzi completi per ${complete} ricette su ${market.loadedMarket || "Exchange non caricato"}.`;
  summary.innerHTML = search ? `<div class="quote"><div class="mini">Ricette che producono</div><strong>${producers.length}</strong></div><div class="quote"><div class="mini">Ricette che consumano</div><strong>${consumers.length}</strong></div>` : "";
  const what = search ? " " + escapeHTML(search.toUpperCase()) : " materiali";
  const hideButton = !search && !building ? '<button type="button" class="secondary" data-prod-toggle="hide">Nascondi elenco</button>' : "";
  const context = { materials: market.materials, staffOf, needs: workerNeeds(), bases: companyBases(),
    now: Date.now(), since: Date.parse(activeProfile()?.fioSnapshot?.syncedAt), choices: needChoice(),
    cyclesValue: $("prodCycles").value, fioEfficiency };
  target.innerHTML =
    hideButton +
    section(search?"Ricette per produrre" + what:"Ricette", search?"Il materiale cercato compare tra i prodotti finali.":"", producers, s, sort, openIds(0), context) +
    (search?section("Ricette che utilizzano" + what, "Il materiale cercato compare tra gli ingredienti.", consumers, s, sort, openIds(1), context):"") +
    (other.length ? section("Altre ricette corrispondenti", "Corrispondenze nel nome della ricetta o dell’edificio.", other, s, sort, openIds(2), context) : "");
  const findRow=(section,id)=>[...(target.querySelectorAll(".recipe-section")[section]?.querySelectorAll(".recipe-row")||[])].find(el=>el.dataset.recipeId===id);
  for (const entry of open) {
    const row=findRow(entry.section,entry.id);
    if(row){row.open=true;for(const [keep,selector] of [[entry.detail,".recipe-needs details"],[entry.order,"[data-order-economics]"],[entry.assumptions,"[data-prod-assumptions]"]]){const detail=row.querySelector(selector);if(keep&&detail)detail.open=true;}}
  }
  if(focused) [...(findRow(focused.section,focused.id)?.querySelectorAll("[data-need]")||[])].find(el=>el.dataset.need===focused.ticker)?.focus({preventScroll:true});
}

/** Recipes that make / use a material, best margin per hour first. */
export function recipesFor(ticker) {
  const s = readSettings();
  return recipesForMaterial(ticker, recipes.list, r => calcRecipe(r, s));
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
  on("market", () => renderProduction(true));
  on("profiles", () => renderProduction(true));
  on("view", (name) => {
    if (name === "productionView") renderProduction();
  });
}
