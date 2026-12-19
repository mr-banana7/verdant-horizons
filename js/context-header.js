// M88: project the existing market and company controllers into one contextual header.
import { on } from "./state.js";
import { db, activeProfile, setActiveProfile } from "./store.js";
import { currentView } from "./nav.js";
import { disconnectFio } from "./fio.js";
import { fillProfileForm } from "./profile-form.js";
import { refreshMarket } from "./markets.js";
import { refreshFromFio } from "./queues.js";
import { $, fillSelect } from "./util.js";

const modes = {
  dashboardView: ["company", "homeFioRefresh"],
  plannerView: ["company", "fioQueuesRefresh"],
  warehousesView: ["company", "warehouseRefresh", true],
  shipsView: ["company", "shipsFioRefresh"],
  marketsView: ["market", "update", true],
  materialView: ["market", "update", true],
  productionView: ["both", "contextBothRefresh", true],
  bilancioView: ["both", "contextBothRefresh", true],
  structuresView: ["both", "contextBothRefresh", true],
};
const buttonIds = ["update","homeFioRefresh","fioQueuesRefresh","warehouseRefresh","shipsFioRefresh","contextBothRefresh"];
let companyBusy = false, bothBusy = false;
let last = null;

function renderCompany() {
  const p = activeProfile(), select = $("headerCompany");
  fillSelect(select, db.profiles.map(x=>[x.name,x.name]), db.activeProfile);
  select.disabled = companyBusy || !db.profiles.length;
  const stamp = p?.fioSnapshot?.syncedAt || p?.fioSyncedAt;
  const date = stamp && Number.isFinite(Date.parse(stamp)) ? new Date(stamp).toLocaleString("it-IT") : null;
  const collections=p?.fioSnapshot?.collections;
  const failed = (last && last.user === p?.fioUser && last.done === false)||Object.values(collections||{}).some(c=>c.result==="failed"||c.result==="partial");
  const format=t=>Number.isFinite(t)?new Date(t).toLocaleString("it-IT"):"N/D";
  const detail=collections?Object.entries({production:"Code",storage:"Magazzini",workforce:"Lavoratori"}).map(([k,label])=>{const c=collections[k]||{};return `${label}: rilevazione ${format(c.observedAt)}, import riuscito ${format(c.importedAt)}, tentativo ${format(c.attemptedAt)} (${({received:"riuscito",empty:"vuoto valido",partial:"parziale",failed:"fallito",unknown:"ignoto"})[c.result]||"ignoto"}${c.retained?", dato precedente conservato":""})`;}).join(" · "):null;
  $("companyFreshness").textContent = companyBusy ? "Azienda · richiesta FIO in corso…" :
    "Azienda · " + (failed ? "aggiornamento non riuscito; " : "") +
    (detail || (date ? "ultimo import FIO " + date + " · dettaglio per raccolta non disponibile" : "nessun import FIO")) + ".";
  $("companyFreshness").classList.toggle("error", !!failed && !companyBusy);
  for (const id of buttonIds.filter(x=>x!=="update")) {
    const busy = companyBusy || (id==="contextBothRefresh" && bothBusy);
    $(id).disabled = busy;
    $(id).classList.toggle("busy", busy);
    $(id).setAttribute("aria-busy", String(busy));
  }
}
function renderView(view = currentView()) {
  const [mode, button, exchange] = modes[view] || [];
  const company = mode==="company" || mode==="both";
  $("exchange").hidden = !exchange;
  $("freshness").hidden = mode!=="market" && mode!=="both";
  $("companyFreshness").hidden = !company;
  $("headerCompanyRow").hidden = !company;
  for (const id of buttonIds) $(id).hidden = id!==button;
  renderCompany();
}
export function initContextHeader() {
  $("headerCompany").addEventListener("change", async () => {
    const p = db.profiles.find(x=>x.name===$("headerCompany").value);
    if (!p || companyBusy || p===activeProfile()) return renderCompany();
    await disconnectFio();
    fillProfileForm(p);
    setActiveProfile(p.name);
  });
  $("contextBothRefresh").addEventListener("click", async () => {
    if (bothBusy || companyBusy) return;
    bothBusy = true; renderCompany();
    try { await Promise.allSettled([refreshMarket(),refreshFromFio()]); }
    finally { bothBusy=false; renderCompany(); }
  });
  on("view",renderView);
  on("profiles",renderCompany);
  on("company-refresh", result=>{companyBusy=result.busy;if(!result.busy)last=result;renderCompany();});
  renderView();
}
