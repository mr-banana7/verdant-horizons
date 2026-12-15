// Code reali da FIO: production queues and base stocks read from FIO, with real end times.
// FIO fields (GET /production/{user}, /storage/{user}): lines with Orders[] holding
// StandardRecipeName, Inputs/Outputs[{MaterialTicker, MaterialAmount}], DurationMs,
// StartedEpochMs, CompletionEpochMs, Recurring, IsHalted; stores with Type "STORE" and
// StorageItems[{MaterialTicker, MaterialAmount}].
import { on, emit } from "./state.js";
import { activeProfile } from "./store.js";
import { showView } from "./nav.js";
import { hasCompanySession, importCompany } from "./fio.js";
import { $, escapeHTML, fillSelect } from "./util.js";
import { WORKER_INTERVAL_MS } from "./workforce-domain.js";
import { OLD_SNAPSHOT_MS, forecastBase } from "./stock-forecast.js";
import { allLines, oldestSeen } from "./queue-model.js";
import { clock, ago } from "./queue-format.js";
import { lineCard, deadlineText, supplyHtml } from "./queue-cards.js";
import { workforceObservationHtml, workforceSummary } from "./workforce-view.js";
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

  const lines = allLines(snap, now).sort((a, b) => a.state.sortKey - b.state.sortKey);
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
      `Dati FIO aggiornati ${ago(snap.syncedAt, now)}.` +
      (oldestSeen(snap) ? ` FIO li ha raccolti dal gioco ${ago(oldestSeen(snap), now)} (la linea meno recente): se dopo hai cambiato le code, qui non si vede.` : "") +
      (old ? " Sono vecchi: gli ordini messi in coda dopo non compaiono." : "") +
      missing +
      " Gli orari tengono conto della durata reale; gli avvisi sui materiali sono stime dalle scorte FIO.";
    meta.className = old ? "hint warning" : "hint";
    list.innerHTML = (shown.length ? '<div class="queue-legend">▸ barra piena: dato FIO · ▹ barra a righe e corsivo: stima dell\'app</div>' : "") + shown.map((l) => lineCard(l, now)).join("") || (missing ? "" : '<div class="hint">Nessuna linea di produzione in FIO.</div>');
  }

  syncNotifications();

  // Home: one block per base, with the next lines to run out of work and the workers' supplies.
  const home = $("homeQueues");
  if (!snap) home.textContent = "Importa l'azienda da FIO per vedere le code.";
  else {
    const since = new Date(snap.syncedAt).getTime();
    const openWorkforce = new Set([...home.querySelectorAll("details[data-workforce-site][open]")].map(d=>d.dataset.workforceSite));
    const blocks = snap.bases.map((b) => {
      const rows = lines.filter(l=>l.base===b).sort((a,b)=>(a.deadlines.first??Infinity)-(b.deadlines.first??Infinity)).slice(0,3);
      const queueHtml = rows.length
        ? rows.map((l) => `<div class="home-queue ${l.state.kind}"><span>${escapeHTML(l.line.building)}</span><span class="home-queue-when" data-deadline>${escapeHTML(deadlineText(l.deadlines,now))}</span></div>`).join("")
        : '<div class="hint">Nessuna linea nota in FIO.</div>';
      const forecast=forecastBase(b,now,since,{horizon:now+WORKER_INTERVAL_MS});
      const risk=forecast.warnings[0];
      const riskHtml=risk?`<div class="mini">Rischio scorte previsto (scenario prudenziale): ${escapeHTML(risk.ticker)} · ${escapeHTML(clock(risk.at,now))}</div>`:"";
      return `<div class="home-base"><b>${escapeHTML(b.planet || "Base")}</b>${queueHtml}${riskHtml}${supplyHtml(b, snap, since, now)}<details class="info" data-workforce-site="${escapeHTML(b.siteId || b.planet || "Base")}"${openWorkforce.has(b.siteId || b.planet || "Base") ? " open" : ""}><summary>Soddisfazione lavoratori e rischi scorte · ${workforceSummary(b,since,now)}</summary>${workforceObservationHtml(b, null, now, since)}</details></div>`;
    });
    home.innerHTML = (blocks.length ? blocks.join("") : "Nessuna coda in FIO.") + `<div class="mini">Dati FIO di ${escapeHTML(ago(snap.syncedAt, now))}. Scorte e fabbisogni teorici FIO anche a linee ferme. Prelievi arrotondati per eccesso; intervallo regolare minimo 24 h, prolungabile. Carenze: scenario prudenziale per categoria ogni 24 h; fase, ritardi ed eventi eccezionali ignoti.</div>`;
  }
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
