import { escapeHTML, money } from "./util.js";
import { demandComplete } from "./workforce-domain.js";
import { OLD_SNAPSHOT_MS, workerSupply, workforceNeedStatus } from "./stock-forecast.js";

export function satisfactionLabel(s) {
  return s?.status === "valido" && Number.isFinite(s.value) && s.value >= 0 && s.value <= 1
    ? money(s.value * 100) + "%" : s?.status === "invalido" ? "ignota (dato invalido)" : "ignota (dato assente; reimporta FIO)";
}

const WORKER_LABELS = {PIONEER:"Pionieri", SETTLER:"Coloni", TECHNICIAN:"Tecnici", ENGINEER:"Ingegneri", SCIENTIST:"Scienziati"};

/** Observations only. Never infer satisfaction from storage or from another site. */
export function workforceObservationHtml(base, staff = null, now = Date.now(), since = null) {
  const w = base.workers;
  const types = (w?.types || []).filter(t => !staff || staff[t.type] > 0);
  const seen = w?.seenAt;
  const timestamp = Number.isFinite(seen) && seen > 0
    ? new Date(seen).toLocaleString("it-IT") + (now - seen > OLD_SNAPSHOT_MS ? " (dato vecchio)" : "")
    : "ignoto; reimporta FIO";
  const label = type => escapeHTML(WORKER_LABELS[type] || type);
  const supply = Number.isFinite(since) && base.stocksObservationComplete === true ? workerSupply(base, since) : null;
  const rows = types.map(t => {
    const required = t.required > 0 || staff?.[t.type] > 0;
    if (t.population === 0) return required ? `<div class="mini">${label(t.type)}: popolazione 0, personale richiesto assente.</div>` : "";
    const needs = (t.needs || []).map(n => {
      const status = workforceNeedStatus(n, supply, now);
      const observedClass = status.observed === "unmet" ? "neg" : status.observed === "full" && status.risk === "clear" ? "pos" : "";
      const riskText = status.risk === "unknown" ? "rischio scorte ignoto" : status.risk === "risk" ?
        (status.entry.runsOut <= now ? "scorte insufficienti o carenza possibile" : "carenza possibile entro 2 giorni") + " (stima)" :
        "nessun rischio noto entro 2 giorni (stima)";
      return `<div class="mini"><b>${escapeHTML(n.ticker)}</b> · consumo medio/24 h: ${Number.isFinite(n.perInterval)&&n.perInterval>=0?escapeHTML(money(n.perInterval)):"N/D"} · lotto prudenziale: ${Number.isFinite(n.perInterval)&&n.perInterval>=0?Math.ceil(n.perInterval):"N/D"} · <span class="${observedClass}">soddisfazione FIO: ${escapeHTML(satisfactionLabel(n.satisfaction))}${status.observed === "unmet" ? " · non pienamente soddisfatto" : ""}</span> · <span class="${status.risk === "risk" ? "worker-risk" : ""}">${escapeHTML(riskText)}${status.entry ? " · scorte locali FIO: " + escapeHTML(money(status.entry.stock)) : ""}</span></div>`;
    }).join("");
    return `<div class="mini"><b>${label(t.type)}</b> · soddisfazione FIO: ${escapeHTML(satisfactionLabel(t.satisfaction))}</div>${needs || '<div class="mini">Bisogni ignoti; reimporta FIO.</div>'}`;
  });
  for (const [type,n] of Object.entries(staff || {}))
    if (n > 0 && !types.some(t => t.type === type)) rows.push(`<div class="mini">${label(type)}: personale richiesto, dato FIO ignoto.</div>`);
  return `<div class="micro-note"><b>${escapeHTML(base.planet || "Base")}</b> · rilevazione FIO: ${escapeHTML(timestamp)} (non ora del prelievo)</div>${rows.join("") || '<div class="mini">Nessun bisogno attivo noto.</div>'}${!w || w.incomplete ? '<div class="mini">Dati lavoratori incompleti; reimporta FIO.</div>' : ""}`;
}

// Compact Home summary; the full per-category observations remain accessible below it.
export function workforceSummary(base, since, now) {
  if (!base.workers?.types?.length) return "Dati lavoratori ignoti";
  const supply = base.stocksObservationComplete === true ? workerSupply(base,since) : null;
  let unmet=0,risk=0,unknown=0,active=0;
  for (const t of base.workers.types) {
    if (t.population===0) { if(t.required>0) unmet++; continue; }
    for (const n of t.needs || []) {
      active++;
      const s=workforceNeedStatus(n,supply,now);
      if(s.observed==="unmet")unmet++;
      if(s.risk==="risk")risk++;
      if(s.observed==="unknown"||s.risk==="unknown")unknown++;
    }
  }
  if(base.workers.incomplete||base.workers.types.some(t=>!demandComplete(t)))unknown++;
  return [unmet?`<span class="neg">${unmet} carenze FIO / organico</span>`:"",
    risk?`<span class="worker-risk">${risk} rischi scorte (stima)</span>`:"",
    unknown?`${unknown} dati ignoti`:""].filter(Boolean).join(" · ") ||
    (active?'<span class="pos">Nessun rischio noto entro 2 giorni (stima)</span>':"Nessun bisogno attivo noto");
}

