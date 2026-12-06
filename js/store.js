// Local persistence: company profiles and per-company planner data.
// Storage keys and formats are unchanged from v21–v36, so existing data keeps working.
import { emit } from "./state.js";
import { isPlainObject, isTicker, readJSON, writeJSON } from "./util.js";

export const KEYS = {
  planner: "verdant-horizons-planner-v21", // profiles + active profile + stocks/jobs of the loaded company
  companies: "verdant-horizons-company-data-v29", // { profileName | "__unassigned": {stocks, jobs} }
  dashboard: "verdant-horizons-dashboard-v22",
  prefs: "verdant-horizons-pref-v20",
  marketCache: "verdant-horizons-market-cache-v38", // last downloaded prices (public data)
  recipeCache: "verdant-horizons-recipe-cache-v38",
  fx: "verdant-horizons-fx-v39", // manual exchange rates to a reference currency
  notify: "verdant-horizons-notify-v40",
  alerts: "verdant-horizons-alerts-v40",
  updates: "verdant-horizons-updates-v42",
};
export const NO_PROFILE = "__unassigned";

/** Live data. `stocks` and `jobs` always belong to the active company. */
export const db = { stocks: {}, jobs: [], profiles: [], activeProfile: "" };
let companies = {};
let loadedKey = NO_PROFILE;

const companyKey = () => db.activeProfile || NO_PROFILE;
const clone = (v) => structuredClone(v);
const validCompany = (v) => isPlainObject(v) && isPlainObject(v.stocks) && Array.isArray(v.jobs);

export const activeProfile = () => db.profiles.find((p) => p.name === db.activeProfile);
export const companyData = (name) => companies[name];

function persist() {
  const ok = writeJSON(KEYS.planner, db);
  companies[loadedKey] = { stocks: clone(db.stocks), jobs: clone(db.jobs) };
  writeJSON(KEYS.companies, companies);
  return ok;
}

export function loadStore() {
  const saved = readJSON(KEYS.planner);
  db.stocks = isPlainObject(saved.stocks) ? saved.stocks : {};
  db.jobs = Array.isArray(saved.jobs) ? saved.jobs : [];
  db.profiles = Array.isArray(saved.profiles) ? saved.profiles : [];
  db.activeProfile = String(saved.activeProfile || "");
  const stored = readJSON(KEYS.companies);
  companies = isPlainObject(stored) ? stored : {};
  loadedKey = companyKey();
  // First run after v29: the global stocks/jobs become the active company's data.
  if (validCompany(companies[loadedKey])) {
    db.stocks = clone(companies[loadedKey].stocks);
    db.jobs = clone(companies[loadedKey].jobs);
  }
  persist();
}

/** Save planner changes of the active company. */
export function commitPlanner() {
  const ok = persist();
  emit("company");
  return ok;
}

/** Profiles changed without changing the active company (e.g. edits). */
export function commitProfiles() {
  persist();
  emit("profiles");
}

/** Make `name` the active profile, swapping in its own stocks and jobs. */
export function setActiveProfile(name) {
  persist(); // keep the outgoing company's data
  db.activeProfile = name;
  const key = companyKey();
  const switched = key !== loadedKey;
  if (switched) {
    const st = companies[key];
    db.stocks = validCompany(st) ? clone(st.stocks) : {};
    db.jobs = validCompany(st) ? clone(st.jobs) : [];
    loadedKey = key;
  }
  persist();
  emit("profiles");
  emit("company", { switched });
}

/** Rename a profile; its planner data follows it. Returns false if the name is taken. */
export function renameProfile(oldName, newName) {
  const p = db.profiles.find((x) => x.name === oldName);
  if (!p || db.profiles.some((x) => x !== p && x.name.toLowerCase() === newName.toLowerCase())) return false;
  persist();
  p.name = newName;
  if (companies[oldName]) {
    companies[newName] = companies[oldName];
    delete companies[oldName];
  }
  if (db.activeProfile === oldName) db.activeProfile = newName;
  if (loadedKey === oldName) loadedKey = newName;
  persist();
  emit("renamed", oldName, newName);
  emit("profiles");
  return true;
}

// ---- Backup ----

const cleanStocks = (raw) =>
  Object.fromEntries(Object.entries(isPlainObject(raw) ? raw : {}).filter(([k, v]) => isTicker(k) && Number.isFinite(v) && v >= 0));

const cleanParts = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .filter((p) => p && isTicker(String(p.ticker)) && Number.isFinite(p.amount) && p.amount >= 0)
    .map((p) => ({ ticker: p.ticker, amount: p.amount }));

function cleanJobs(raw) {
  return (Array.isArray(raw) ? raw : [])
    .slice(0, 2000)
    .filter(
      (j) =>
        j && typeof j.line === "string" && ["queued", "active"].includes(j.state) &&
        Number.isFinite(j.duration) && j.duration > 0 && Number.isFinite(j.at) && j.at >= 0 &&
        Number.isInteger(j.repeat) && j.repeat >= 1 && j.repeat <= 30,
    )
    .map((j) => ({
      line: j.line.slice(0, 80),
      state: j.state,
      at: j.at,
      duration: j.duration,
      repeat: j.repeat,
      label: String(j.label ?? "").slice(0, 300),
      inputs: cleanParts(j.inputs),
      outputs: cleanParts(j.outputs),
    }))
    .filter((j) => j.outputs.length);
}

function cleanProfile(p) {
  return {
    name: p.name,
    planet: String(p.planet || "").slice(0, 60),
    buildings: String(p.buildings || "").slice(0, 500),
    fioUser: String(p.fioUser || "").slice(0, 80),
    watch: Array.isArray(p.watch) ? p.watch.filter((x) => typeof x === "string" && isTicker(x)).slice(0, 60) : [],
    fioSites: Array.isArray(p.fioSites) ? p.fioSites.slice(0, 30) : [],
    fioSyncedAt: String(p.fioSyncedAt || "").slice(0, 40),
    // fioSnapshot (queues/stocks) is not restored from files: re-sync from FIO instead.
  };
}

export function backupData(dashboard) {
  persist();
  return {
    format: "verdant-horizons-backup",
    version: 37,
    exportedAt: new Date().toISOString(),
    profiles: db.profiles,
    activeProfile: db.activeProfile,
    stocks: db.stocks,
    jobs: db.jobs,
    companyData: companies,
    dashboard,
  };
}

/** Validate a parsed backup (v28 or later). Throws on unknown formats. */
export function parseBackup(b) {
  if (
    b?.format !== "verdant-horizons-backup" ||
    !Array.isArray(b.profiles) || b.profiles.length > 100 ||
    !Array.isArray(b.jobs) || b.jobs.length > 2000 ||
    !isPlainObject(b.dashboard) || !isPlainObject(b.stocks)
  )
    throw Error("Formato backup non valido");
  const profiles = b.profiles.filter((p) => p && typeof p.name === "string" && p.name.length <= 60).map(cleanProfile);
  const activeProfile = profiles.some((p) => p.name === b.activeProfile) ? b.activeProfile : "";
  const companiesIn = {};
  if (isPlainObject(b.companyData))
    for (const [key, entry] of Object.entries(b.companyData))
      if ((key.length <= 80 || key === NO_PROFILE) && validCompany(entry))
        companiesIn[key] = { stocks: cleanStocks(entry.stocks), jobs: cleanJobs(entry.jobs) };
  return { profiles, activeProfile, stocks: cleanStocks(b.stocks), jobs: cleanJobs(b.jobs), companies: companiesIn, dashboard: b.dashboard };
}

/** Replace all local data with a parsed backup. */
export function applyBackup(data) {
  db.profiles = data.profiles;
  db.activeProfile = data.activeProfile;
  db.stocks = data.stocks;
  db.jobs = data.jobs;
  companies = data.companies;
  loadedKey = companyKey();
  // Older backups have no per-company data: the active company gets the top-level stocks/jobs.
  if (validCompany(companies[loadedKey])) {
    db.stocks = clone(companies[loadedKey].stocks);
    db.jobs = clone(companies[loadedKey].jobs);
  }
  persist();
  emit("profiles");
  emit("company");
}
