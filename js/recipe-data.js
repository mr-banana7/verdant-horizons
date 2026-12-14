import { getArray } from "./api.js";
import { recipes } from "./state.js";
import { KEYS } from "./storage-keys.js";
import { code, dateValue, validNum } from "./data-values.js";
import { readJSON, writeJSON } from "./storage-json.js";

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

// ---- Workers per building (FIO /building/allbuildings, public) ----
// Real fields (checked on a response of 7 Dec 2026): Ticker, Pioneers, Settlers, Technicians,
// Engineers, Scientists. Read as the workers of each type the building employs; a missing or
// non-numeric field leaves that building without a net margin, never a guessed number.

const STAFF_FIELDS = { PIONEER: "Pioneers", SETTLER: "Settlers", TECHNICIAN: "Technicians", ENGINEER: "Engineers", SCIENTIST: "Scientists" };
export const staffOf = new Map(); // building ticker -> {PIONEER: n, ...}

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

export async function loadBuildings() {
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

const cleanPart = (p) => p && typeof p.ticker === "string" && Number.isFinite(p.amount);

/** Recipes saved by the last successful download. */
export function restoreRecipeCache() {
  restoreBuildings();
  const c = readJSON(KEYS.recipeCache, null);
  if (!c || !Array.isArray(c.list) || !dateValue(c.savedAt)) return;
  recipes.list = c.list.filter(
    (r) => r && Number.isInteger(r.id) && typeof r.building === "string" && typeof r.name === "string" &&
      Array.isArray(r.inputs) && Array.isArray(r.outputs) && r.inputs.every(cleanPart) && r.outputs.every(cleanPart) &&
      (r.hours === null || Number(r.hours) > 0),
  );
  return recipes.list.length > 0;
}

export async function fetchRecipes() {
  const list = (await getArray("/recipes/allrecipes", { timeout: 45000 })).map(normalizeRecipe).filter(Boolean);
  if (!list.length) throw Error("nessuna ricetta restituita");
  return list;
}
export function cacheRecipes(list) {
  writeJSON(KEYS.recipeCache, { savedAt: new Date().toISOString(), list });
}
