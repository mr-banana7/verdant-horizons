import { code } from "./data-values.js";
import { isTicker } from "./ticker.js";
import { db, setActiveProfile } from "./store.js";
import { buildSnapshot, retainCollections } from "./fio-snapshot.js";
import { buildShips } from "./fio-ships.js";

function companyName(data) {
  const candidates = [data?.CompanyName, data?.companyName, data?.Company?.CompanyName, data?.Company?.Name, data?.Company?.name, data?.Data?.CompanyName, data?.User?.CompanyName, data?.UserData?.CompanyName];
  return candidates.find((x) => typeof x === "string" && x.trim() && x.length <= 60)?.trim() || "";
}

function readBuildings(raw) {
  const count = new Map();
  const add = (ticker, n) => {
    const name = String(ticker || "").trim().toUpperCase();
    const amount = Number(n);
    if (/^[A-Z0-9]{2,12}$/.test(name) && Number.isFinite(amount) && amount > 0 && amount <= 9999) count.set(name, (count.get(name) || 0) + amount);
  };
  if (Array.isArray(raw)) {
    for (const b of raw) {
      if (typeof b === "string") add(b, 1);
      else if (b && typeof b === "object")
        add(b.BuildingTicker || b.Ticker || b.BuildingType || b.Type?.Ticker || b.Type || b.ticker, b.Count ?? b.BuildingCount ?? b.Quantity ?? b.Amount ?? 1);
    }
  } else if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === "number") add(key, value);
      else if (Array.isArray(value)) add(key, value.length);
    }
  }
  return [...count].sort((a, b) => a[0].localeCompare(b[0])).map(([ticker, amount]) => ({ ticker, amount }));
}

/**
 * M27: the state of each building from /sites (fields checked on a real response, 9 Dec 2026):
 * BuildingTicker, BuildingName, BuildingCreated (ms), Condition (0 to 1), RepairMaterials (ticker
 * and amount). A field that is missing or out of range is dropped, never guessed: the view then
 * says "dato non disponibile".
 */
const unit = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1 ? Number(v) : null);
const repairAmount=v=>typeof v==="number"||typeof v==="string"&&v.trim()!==""?Number(v):NaN;
const readRepair = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, 20)
    .map((x) => ({ ticker: code(x?.MaterialTicker ?? x?.Ticker), amount: repairAmount(x?.MaterialAmount ?? x?.Amount) }))
    .filter((p) => isTicker(p.ticker) && Number.isFinite(p.amount) && p.amount >= 0);
function readStructures(raw) {
  const now = Date.now();
  return (Array.isArray(raw) ? raw : [])
    .filter((b) => b && typeof b === "object")
    .slice(0, 300)
    .map((b) => {
      const created = Number(b.BuildingCreated);
      return {
        ticker: code(b.BuildingTicker).slice(0, 12),
        name: String(b.BuildingName || "").slice(0, 60),
        condition: unit(b.Condition),
        created: Number.isFinite(created) && created > 0 && created <= now + 864e5 ? created : null,
        repair: readRepair(b.RepairMaterials),
        // M27: why the list may be empty. missing = FIO sent no RepairMaterials field; empty = FIO sent an empty list;
        // unreadable = FIO sent n entries and the app read none of them; ok = at least one read.
        repairState: !Array.isArray(b.RepairMaterials) ? "missing" : !b.RepairMaterials.length ? "empty" : readRepair(b.RepairMaterials).length ? "ok" : "unreadable",
        repairSent: Array.isArray(b.RepairMaterials) ? b.RepairMaterials.length : 0,
      };
    })
    .filter((b) => b.ticker);
}

const readSites = (data) =>
  (Array.isArray(data) ? data : [])
    .filter((x) => x && typeof x === "object")
    .slice(0, 30)
    .map((s) => ({
      planet: String(s.PlanetName || s.PlanetIdentifier || s.PlanetNaturalId || "").slice(0, 80),
      siteId: String(s.SiteId || "").slice(0, 90),
      buildings: readBuildings(s.Buildings),
      structures: readStructures(s.Buildings),
    }));

function buildingsText(sites) {
  const counts = new Map();
  for (const site of sites) for (const b of site.buildings) counts.set(b.ticker, (counts.get(b.ticker) || 0) + b.amount);
  return [...counts].sort((a, b) => a[0].localeCompare(b[0])).map(([t, n]) => t + " x" + n).join(", ");
}

export function saveImportedCompany(username, auth, results) {
  const get = label => results.find(x => x.label === label);
  const sitesResult = get("Basi ed edifici");
  const sites = readSites(sitesResult.data);
  const guessed = companyName(get("Profilo utente").data) || companyName(auth.data);
  const lower = username.toLowerCase();
  const existing = db.profiles.find((p) => String(p.fioUser || "").toLowerCase() === lower);
  let name = existing?.name || guessed || username;
  if (!existing && db.profiles.some((p) => p.name.toLowerCase() === name.toLowerCase() && String(p.fioUser || "").toLowerCase() !== lower))
    name = (name + " · " + username).slice(0, 60);
  const buildings = buildingsText(sites);
  const planet = sites.map((s) => s.planet).find(Boolean) || "";
  const p = existing || { name, planet: "", buildings: "", fioUser: username, watch: [] };
  p.fioUser = username;
  // Manual values are kept when FIO has nothing; FIO-sourced values refresh on re-import.
  if (planet && (!p.planet || p.fioSyncedAt)) p.planet = planet;
  if (buildings && (!p.buildings || p.fioSyncedAt)) p.buildings = buildings;
  p.fioSites = sites;
  p.fioSnapshot = retainCollections(buildSnapshot(sites, get("Magazzini"), get("Produzioni e code"), get("Lavoratori")), p.fioSnapshot);
  p.fioSyncedAt = p.fioSnapshot.syncedAt;
  p.inventoryRevision=(Number.isSafeInteger(p.inventoryRevision)&&p.inventoryRevision>=0?p.inventoryRevision:0)+1;
  p.fioShips = buildShips(get("Navi"), get("Voli"), get("Magazzini")); // M28: not required for the import, a failing route only says so in the view
  if (!Array.isArray(p.watch)) p.watch = [];
  if (!existing) db.profiles.push(p);
  setActiveProfile(p.name);
  return { p, existing, guessed, sites, buildings };
}
