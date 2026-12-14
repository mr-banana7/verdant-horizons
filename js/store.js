// Local persistence: company profiles and the active profile.
// Storage keys and formats are unchanged from v21–v36, so existing data keeps working.
// (Stocks and manual orders of the old Planner are no longer read or written: old keys are left untouched.)
import { emit } from "./state.js";
import { isPlainObject, isTicker, readJSON, writeJSON } from "./util.js";

export const KEYS = {
  planner: "verdant-horizons-planner-v21", // profiles + active profile
  dashboard: "verdant-horizons-dashboard-v22",
  prefs: "verdant-horizons-pref-v20",
  marketCache: "verdant-horizons-market-cache-v38", // last downloaded prices (public data)
  recipeCache: "verdant-horizons-recipe-cache-v38",
  buildingCache: "verdant-horizons-building-cache-v48", // workers each building needs (public FIO data)
  fx: "verdant-horizons-fx-v39", // manual exchange rates to a reference currency
  notify: "verdant-horizons-notify-v40",
  alerts: "verdant-horizons-alerts-v40",
  updates: "verdant-horizons-updates-v42",
};

/** Live data. */
export const db = { profiles: [], activeProfile: "" };

export const activeProfile = () => db.profiles.find((p) => p.name === db.activeProfile);
const validProfile = name => db.profiles.some(p=>p.name===name) ? name : db.profiles[0]?.name || "";

function persist() {
  return writeJSON(KEYS.planner, db);
}

export function loadStore() {
  const saved = readJSON(KEYS.planner);
  db.profiles = Array.isArray(saved.profiles) ? saved.profiles : [];
  db.activeProfile = validProfile(String(saved.activeProfile || ""));
  persist();
}

/** Profiles changed without changing the active company (e.g. edits). */
export function commitProfiles() {
  persist();
  emit("profiles");
}

/** Make `name` the active profile. */
export function setActiveProfile(name) {
  db.activeProfile = validProfile(name);
  persist();
  emit("profiles");
  emit("company");
}

/** Rename a profile. Returns false if the name is taken. */
export function renameProfile(oldName, newName) {
  const p = db.profiles.find((x) => x.name === oldName);
  if (!p || db.profiles.some((x) => x !== p && x.name.toLowerCase() === newName.toLowerCase())) return false;
  p.name = newName;
  if (db.activeProfile === oldName) db.activeProfile = newName;
  persist();
  emit("renamed", oldName, newName);
  emit("profiles");
  return true;
}

// M78/M80: local hypothetical plans and reserves belong to their company.
// Restored plans never become active until manually revalidated on a fresh snapshot.
export function cleanInventory(raw) {
  const id=v=>typeof v==="string"&&v.length>0&&v.length<=120?v:null;
  const amount=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1e12;
  const reserves=(Array.isArray(raw?.reserves)?raw.reserves:[]).slice(0,1000).filter(x=>x&&typeof x.ticker==="string"&&isTicker(x.ticker)&&amount(x.amount)&&(x.siteId===""||id(x.siteId))).map(x=>({siteId:x.siteId,ticker:x.ticker,amount:x.amount}));
  const plans=(Array.isArray(raw?.plans)?raw.plans:[]).slice(0,100).filter(x=>x&&id(x.id)&&id(x.siteId)&&id(x.storeId)&&id(x.shipId)&&["load","unload"].includes(x.direction)&&typeof x.ticker==="string"&&isTicker(x.ticker)&&amount(x.amount)&&x.amount>0&&Number.isFinite(x.at)&&x.at>0&&x.at<=8640000000000000).map(x=>({id:x.id,siteId:x.siteId,storeId:x.storeId,shipId:x.shipId,direction:x.direction,ticker:x.ticker,amount:x.amount,at:x.at,snapshot:id(x.snapshot)||null}));
  return {reserves:[...new Map(reserves.map(x=>[JSON.stringify([x.siteId,x.ticker]),x])).values()],plans:[...new Map(plans.map(x=>[x.id,x])).values()]};
}

// ---- Backup ----

function cleanProfile(p) {
  return {
    name: p.name,
    planet: String(p.planet || "").slice(0, 60),
    buildings: String(p.buildings || "").slice(0, 500),
    fioUser: String(p.fioUser || "").slice(0, 80),
    watch: Array.isArray(p.watch) ? p.watch.filter((x) => typeof x === "string" && isTicker(x)).slice(0, 60) : [],
    fioSites: Array.isArray(p.fioSites) ? p.fioSites.slice(0, 30) : [],
    fioSyncedAt: String(p.fioSyncedAt || "").slice(0, 40),
    inventory: {...cleanInventory(p.inventory),plans:cleanInventory(p.inventory).plans.map(x=>({...x,snapshot:null}))},
    // fioSnapshot (queues/stocks) is not restored from files: re-sync from FIO instead.
  };
}

export function backupData(dashboard) {
  persist();
  return {
    format: "verdant-horizons-backup",
    version: 38,
    exportedAt: new Date().toISOString(),
    profiles: db.profiles,
    activeProfile: db.activeProfile,
    dashboard,
  };
}

/** Validate a parsed backup (v28 or later). Throws on unknown formats. Stocks and orders of old backups are ignored. */
export function parseBackup(b) {
  if (b?.format !== "verdant-horizons-backup" || !Array.isArray(b.profiles) || b.profiles.length > 100 || !isPlainObject(b.dashboard))
    throw Error("Formato backup non valido");
  const profiles = b.profiles.filter((p) => p && typeof p.name === "string" && p.name.length <= 60).map(cleanProfile);
  const activeProfile = profiles.some((p) => p.name === b.activeProfile) ? b.activeProfile : "";
  return { profiles, activeProfile, dashboard: b.dashboard };
}

/** Replace all local data with a parsed backup. */
export function applyBackup(data) {
  db.profiles = data.profiles;
  db.activeProfile = validProfile(data.activeProfile);
  persist();
  emit("profiles");
  emit("company");
}
