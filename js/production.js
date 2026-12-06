// PROD · Ricette: FIO recipes and per-recipe margin simulator.
// Never fabricates missing prices or durations: incomplete data shows "—".
import { getArray } from "./api.js";
import { market, recipes, price, emit, on } from "./state.js";
import { KEYS } from "./store.js";
import { showView } from "./nav.js";
import { $, code, dateValue, escapeHTML, fillSelect, money, readJSON, validNum, writeJSON } from "./util.js";

const MAX_PER_SECTION = 120;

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
  renderProduction();
  emit("recipes");
}

const cleanPart = (p) => p && typeof p.ticker === "string" && Number.isFinite(p.amount);

/** Recipes saved by the last successful download. */
export function restoreRecipes() {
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
function calcRecipe(r, settings) {
  const costParts = r.inputs.map((x) => ({ ...x, price: price(x.ticker, "ask") }));
  const revParts = r.outputs.map((x) => ({ ...x, price: price(x.ticker, "bid") }));
  const complete = costParts.every((x) => x.price !== null) && revParts.length > 0 && revParts.every((x) => x.price !== null);
  const sum = (parts) => parts.reduce((s, x) => s + (x.price ?? 0) * x.amount, 0);
  const margin = complete ? sum(revParts) - sum(costParts) - settings.fee : null;
  const hours = r.hours ? r.hours / settings.efficiency : null;
  return {
    ...r,
    costParts,
    revParts,
    cost: complete ? sum(costParts) : null,
    margin,
    perHour: margin !== null && hours ? margin / hours : null,
    total: margin !== null ? margin * settings.count * settings.cycles : null,
    complete,
  };
}

function readSettings() {
  return {
    fee: Math.max(0, Number($("prodFee").value) || 0),
    count: Math.max(1, Math.floor(Number($("prodCount").value) || 1)),
    cycles: Math.max(1, Math.floor(Number($("prodCycles").value) || 1)),
    efficiency: Math.max(1, Number($("prodEfficiency").value) || 100) / 100,
  };
}

const fmt = (x) => (x === null ? "—" : money(x));

function partLine(x) {
  const name = market.materials.get(x.ticker) || "";
  return `<li><button type="button" class="tk" data-material="${escapeHTML(x.ticker)}">${escapeHTML(x.ticker)}</button> ${escapeHTML(name)} × ${escapeHTML(String(x.amount))} <span class="mini">(${fmt(x.price)} /unità)</span></li>`;
}

const list = (parts) => parts.map((p) => p.amount + " " + p.ticker).join(" + ");

function card(r, s, sort) {
  const value = sort === "margin" ? r.margin : r.perHour;
  const cls = value === null ? "" : value >= 0 ? "pos" : "neg";
  const unit = sort === "margin" ? "/ciclo" : "/h";
  return `<details class="recipe-row"><summary><span class="rr-name"><b>${escapeHTML(r.building)}</b> ${escapeHTML(list(r.outputs) || r.name)} ← ${escapeHTML(list(r.inputs) || "—")}</span><b class="rr-value ${cls}">${value === null ? "—" : money(value) + unit}</b></summary>
<div class="recipe-card"><div class="muted">${escapeHTML(r.name)} · Durata base: ${r.hours ? money(r.hours) + " h" : "non disponibile"}</div>
<div class="stats"><span>Margine/ciclo<br><strong>${fmt(r.margin)}</strong></span><span>Margine/ora/edificio<br><strong>${fmt(r.perHour)}</strong></span><span>Costo input/ciclo<br><strong>${fmt(r.cost)}</strong></span><span>Margine simulato<br><strong>${fmt(r.total)}</strong></span></div>
${r.complete ? "" : '<div class="incomplete">Prezzi incompleti: margine non calcolabile.</div>'}
<div class="row"><div><b>Input (Ask)</b><ul>${r.costParts.map(partLine).join("") || "<li>Nessuno</li>"}</ul></div><div><b>Output (Bid)</b><ul>${r.revParts.map(partLine).join("")}</ul></div></div>
<div class="micro-note">${s.count} edifici × ${s.cycles} cicli; efficienza applicata solo alla durata. Commissione manuale: ${fmt(s.fee)} per ciclo. Nessuna conversione valutaria.</div></div></details>`;
}

function section(heading, subtitle, rows, s, sort) {
  const body = rows.length
    ? rows.slice(0, MAX_PER_SECTION).map((r) => card(r, s, sort)).join("") +
      (rows.length > MAX_PER_SECTION ? `<p class="micro-note">Mostrate le prime ${MAX_PER_SECTION} ricette di questa sezione.</p>` : "")
    : '<div class="recipe-empty">Nessuna ricetta trovata.</div>';
  return `<section class="recipe-section"><h3>${heading} (${rows.length})</h3><p class="micro-note">${subtitle}</p>${body}</section>`;
}

export function renderProduction() {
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
  const consumers = build((r) => !search || uses(r));
  const other = search ? build((r) => text(r).includes(search) && !makes(r) && !uses(r)) : [];

  const unique = new Map([...producers, ...consumers, ...other].map((x) => [x.id, x]));
  const complete = [...unique.values()].filter((x) => x.complete).length;
  status.textContent = `${recipes.list.length} ricette FIO caricate · ${unique.size} corrispondenti · ${complete} con prezzi completi su ${market.loadedMarket || "Exchange non caricato"}.`;
  summary.innerHTML =
    `<div class="quote"><div class="mini">Ricette che producono</div><strong>${producers.length}</strong></div>` +
    `<div class="quote"><div class="mini">Ricette che consumano</div><strong>${consumers.length}</strong></div>`;
  const what = search ? " " + escapeHTML(search.toUpperCase()) : " materiali";
  target.innerHTML =
    section("Ricette per produrre" + what, "Il materiale cercato compare tra i prodotti finali.", producers, s, sort) +
    section("Ricette che utilizzano" + what, "Il materiale cercato compare tra gli ingredienti.", consumers, s, sort) +
    (other.length ? section("Altre ricette corrispondenti", "Corrispondenze nel nome della ricetta o dell’edificio.", other, s, sort) : "");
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
    const b = e.target.closest("[data-prod-search]");
    if (!b) return;
    $("prodSearch").value = b.dataset.prodSearch;
    showView("productionView");
  });
  for (const id of ["prodBuilding", "prodSearch", "prodCount", "prodEfficiency", "prodCycles", "prodFee", "prodSort"])
    $(id).addEventListener("input", renderProduction);
  on("market", renderProduction);
  on("view", (name) => {
    if (name === "productionView") renderProduction();
  });
}
