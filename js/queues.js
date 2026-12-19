// Code reali da FIO: production queues and base stocks read from FIO, with real end times.
// FIO fields (GET /production/{user}, /storage/{user}): lines with Orders[] holding
// StandardRecipeName, Inputs/Outputs[{MaterialTicker, MaterialAmount}], DurationMs,
// StartedEpochMs, CompletionEpochMs, Recurring, IsHalted; stores with Type "STORE" and
// StorageItems[{MaterialTicker, MaterialAmount}].
import { on, emit } from "./state.js";
import { activeProfile } from "./store.js";
import { showView } from "./nav.js";
import { hasCompanySession, importCompany } from "./fio.js";
import { $, fillSelect, escapeHTML } from "./util.js";
import { OLD_SNAPSHOT_MS } from "./stock-forecast.js";
import { operationalModel } from "./operational-model.js";
import { homeWarnings } from "./operational-view.js";
import { allLines, oldestSeen } from "./queue-model.js";
import { ago } from "./queue-format.js";
import { lineCard, lineDiagnostics } from "./queue-cards.js";
import { syncNotifications } from "./queue-notifications.js";
export { leadText } from "./queue-format.js";
export { deadlineText } from "./queue-cards.js";
export { workforceObservationHtml, satisfactionLabel } from "./workforce-view.js";
export { queueNotificationKeys } from "./queue-notifications.js";

// Compatibility exports for existing consumers and browser checks.
export { WORKER_INTERVAL_MS, needsComplete, demandComplete } from "./workforce-domain.js";
export { productionEvents, scheduleLine, simulateLine, lineDeadlines } from "./production-events.js";
export { forecastBase, stockWarnings, workerSupply, workforceNeedStatus } from "./stock-forecast.js";

export { buildSnapshot, fioTime, readSatisfaction } from "./fio-snapshot.js";

const snapshot = () => activeProfile()?.fioSnapshot;

export { applyBackgroundProduction } from "./company-background.js";

export function renderQueues() {
  const now = Date.now();
  const snap = snapshot();
  const meta = $("fioQueuesMeta");
  const list = $("fioQueues");
  const openDetails=new Set([...list.querySelectorAll("details[data-queue-detail][open]")].map(d=>d.dataset.queueDetail));

  const preferences=activeProfile()?.homePreferences;
  const model=operationalModel(snap,preferences,now);
  const lines = allLines(snap, now, preferences, model).sort((a, b) => a.state.sortKey - b.state.sortKey);
  const baseSelect=$("queueBase");
  const bases=snap?.bases||[];
  fillSelect(baseSelect,[["","Tutte le basi"],...bases.map((b,i)=>[String(b.siteId||i),b.planet||"Base "+(i+1)])]);
  baseSelect.disabled=!bases.length;
  const shown=baseSelect.value?lines.filter(l=>String(l.base.siteId||bases.indexOf(l.base))===baseSelect.value):lines;
  if (!snap) {
    meta.textContent = "Importa l'azienda da FIO in Profili per vedere code e scorte reali.";
    list.innerHTML = "";
  } else {
    const old = now - new Date(snap.syncedAt).getTime() > OLD_SNAPSHOT_MS;
    const missing =
      snap.productionStatus === 204 ? " FIO non ha ancora le tue code: apri PROD in APEX con FIO Client attivo." :
      snap.productionStatus !== 200 ? " Code non disponibili da FIO (HTTP " + snap.productionStatus + ")." : "";
    meta.textContent =
      `Import FIO: ${Number.isFinite(Date.parse(snap.syncedAt))?ago(snap.syncedAt, now):"non disponibile"}. ` +
      (oldestSeen(snap) ? `Rilevazione di gioco meno recente: ${ago(oldestSeen(snap), now)}. ` : "Rilevazione di gioco non disponibile. ") +
      (old ? "Dati vecchi: ordini successivi non visibili. " : "") +
      missing + " Orari e carenze previste sono stime." +
      (model.bases.some(b=>b.forecast.issues.includes("carenza possibile precedente alla previsione corrente")) ?
        " Carenze stimate precedenti: esito e ripresa effettivi non verificabili." : "");
    meta.className = old ? "hint warning" : "hint";
    const partialBases=baseSelect.value?bases.filter((b,i)=>String(b.siteId||i)===baseSelect.value):bases;
    const partial=partialBases.filter(b=>b.partialLines?.length).map(b=>`<div class="queue-line"><strong>${escapeHTML(b.planet||"Base")} · ultimo tentativo parziale (escluso dalle proiezioni)</strong>${b.partialLines.map((l,i)=>`<div>${escapeHTML(l.building)}${lineDiagnostics(l,new Set(),b.partialLineSources?.[i])}</div>`).join("")}</div>`).join("");
    const diagnostics=snap.productionDiagnostics;
    const summary=diagnostics?`<div class="mini">Fonte ultimo tentativo: linee ricevute ${diagnostics.receivedLines??"N/D"} · importate ${diagnostics.interpretedLines} · escluse ${diagnostics.receivedLines===null?"N/D":Math.max(0,diagnostics.receivedLines-diagnostics.interpretedLines)} (limite ${diagnostics.limit}). Linee visualizzate nel filtro: ${shown.length}.</div>`:"";
    list.innerHTML = summary+partial+((shown.length ? '<div class="queue-legend">▸ barra piena: dato FIO · ▹ barra a righe e corsivo: stima dell\'app</div>' : "") + shown.map((l) => lineCard({...l,openDetails}, now)).join("") || (missing||snap.productionComplete!==true ? '<div class="hint">Perimetro delle code non verificabile.</div>' : '<div class="hint">Nessuna linea di produzione in FIO.</div>'));
  }

  syncNotifications();

  // M69: only operational warnings, from the exact same projection as Code.
  $("homeQueues").innerHTML=homeWarnings(model,snap,now);
}

export async function refreshFromFio(meta = $("fioQueuesMeta"), render = renderQueues) {
  if (!activeProfile()?.fioUser) {
    showView("profilesView");
    $("profileFioUser").focus();
    return;
  }
  if (!hasCompanySession(activeProfile()?.fioUser)) {
    // The key is never stored: ask for it where it is entered.
    showView("profilesView");
    $("profileFioUser").value = activeProfile()?.fioUser || "";
    $("fioSessionKey").focus();
    $("fioConnectionStatus").textContent = "Incolla la chiave API e premi «Importa azienda da FIO» per aggiornare code e scorte.";
    return;
  }
  meta.textContent = "Aggiornamento da FIO…";
  const user = activeProfile()?.fioUser;
  emit("company-refresh", {busy:true,user});
  let done = false;
  try { done = await importCompany({username:user,contextual:true}); return done; }
  finally { render(); emit("company-refresh", {busy:false,user,done}); }
}

export function initQueues() {
  $("queueBase").addEventListener("change",renderQueues);
  $("fioQueuesRefresh").addEventListener("click", () => refreshFromFio());
  $("homeFioRefresh").addEventListener("click", () => refreshFromFio());
  on("profiles", renderQueues);
  on("notify", () => syncNotifications(true));
  on("view", (name) => {
    if (name === "plannerView" || name === "dashboardView") renderQueues();
  });
  setInterval(renderQueues, 60000);
  renderQueues();
}
