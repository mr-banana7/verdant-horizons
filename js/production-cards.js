import { escapeHTML, money } from "./util.js";
import { workforceObservationHtml } from "./workforce-view.js";
import { WORKER_INTERVAL_MS } from "./workforce-domain.js";
import { counts, orderEconomics, partTotal } from "./recipe-economics.js";

const MAX_PER_SECTION = 120;

const WORKER_NAMES = { PIONEER: "Pionieri", SETTLER: "Coloni", TECHNICIAN: "Tecnici", ENGINEER: "Ingegneri", SCIENTIST: "Scienziati" };
const workerName = (type) => Object.hasOwn(WORKER_NAMES, type) ? WORKER_NAMES[type] : type;
const workerClass = (type) => Object.hasOwn(WORKER_NAMES, type) ? type.toLowerCase() : "unknown";

function workerDot(type) {
  return `<span class="worker-dot worker-dot-${workerClass(type)}" aria-hidden="true"></span>`;
}

function needControls(needs, choice) {
  const byTicker = new Map();
  for (const [type, list] of Object.entries(needs)) for (const n of list) {
    const previous = byTicker.get(n.ticker);
    const types = previous?.types || new Set();
    types.add(type);
    byTicker.set(n.ticker, { ...n, types, essential: !!(n.essential || previous?.essential) });
  }
  const order = Object.keys(WORKER_NAMES);
  const sortTypes = (types) => [...types].sort((a, b) => (order.includes(a) ? order.indexOf(a) : order.length) - (order.includes(b) ? order.indexOf(b) : order.length) || a.localeCompare(b));
  const controls = [...byTicker.values()]
    .sort((a, b) => Number(b.essential) - Number(a.essential) || a.ticker.localeCompare(b.ticker))
    .map((n) => {
      const types = sortTypes(n.types);
      const names = types.map(workerName).join(", ");
      return `<label class="check-row need-option"><input type="checkbox" data-need="${escapeHTML(n.ticker)}" data-essential="${n.essential ? "true" : "false"}"${counts(n, choice) ? " checked" : ""} /> <span class="need-option-content"><span>${escapeHTML(n.ticker)}${n.essential ? "" : " · lusso"}</span><span class="worker-dots" role="img" aria-label="${escapeHTML(names)}" title="${escapeHTML(names)}">${types.map(workerDot).join("")}</span></span></label>`;
    })
    .join("");
  if (!controls) return "";
  const legendTypes = sortTypes(new Set([...Object.keys(WORKER_NAMES), ...[...byTicker.values()].flatMap((n) => [...n.types])]));
  const legend = legendTypes.map((type) => `<span>${workerDot(type)} ${escapeHTML(workerName(type))}</span>`).join("");
  return `<div class="worker-legend" aria-label="Legenda tipi di lavoratori">${legend}</div><div class="need-grid">${controls}</div>`;
}

function recipeNeedControls(building, simulated, {staffOf, needs, bases, now, since, choices}) {
  const staff = staffOf.get(building);
  if (!simulated) {
    const matching = bases.filter(b => b.lines?.some(l => l.building === building));
    return '<div class="micro-note">Situazione FIO: stima dei costi secondo soddisfazione rilevata (100% = ipotesi di fabbisogno pieno), non consumo effettivo; passa a Simulazione per selezionare i bisogni.</div>' +
      (!staff || !matching.length ? '<div class="mini">Contesto FIO dell’edificio ignoto; aggiorna e reimporta FIO.</div>' :
        matching.map(b => workforceObservationHtml(b, staff, now, since)).join(""));
  }
  if (!staff || !needs) return '<div class="micro-note">Spunte della simulazione non disponibili: mancano i dati FIO dell’edificio o dei lavoratori. Aggiorna i dati in Produzione e reimporta l’azienda in Profili.</div>';
  const relevant = Object.fromEntries(Object.entries(needs).filter(([type]) => staff[type] > 0));
  const controls = needControls(relevant, choices);
  return controls ? `<div class="micro-note">Simulazione · seleziona o deseleziona ciascun bisogno. Scelta salvata separatamente, comune alle ricette; non modifica FIO o Bilancio. Di partenza contano solo gli essenziali.</div><div class="micro-note">Pallini: tipi richiesti da questo edificio che usano il bene secondo FIO.</div>${controls}` : '<div class="micro-note">Nessun bisogno pertinente disponibile; verificare i dati dei lavoratori FIO.</div>';
}

const fmt = (x) => Number.isFinite(x) ? money(x) : "—";

function partLine(x, materials) {
  const name = materials.get(x.ticker) || "";
  const total = Number.isFinite(x.price) && x.price >= 0 && Number.isFinite(x.price*x.amount) ? x.price*x.amount : null;
  return `<li><div><button type="button" class="tk" data-material="${escapeHTML(x.ticker)}">${escapeHTML(x.ticker)}</button> ${escapeHTML(name)}</div><div class="mini">${escapeHTML(String(x.amount))} × ${fmt(x.price)} /unità <strong class="prod-part-total">= ${fmt(total)}</strong></div></li>`;
}

const list = (parts) => parts.map((p) => p.amount + " " + p.ticker).join(" + ");

/** Where the efficiency applied to a recipe comes from (M39). FIO gives a fraction: 1.588 = 158.8%. */
function fioEff(r, e) {
  const pct = (x) => Number.isFinite(x) ? escapeHTML(money(x * 100).replace(/,00$/, "") + "%") : "—";
  return ` Efficienza applicata: ${pct(r.eff)} (${escapeHTML(r.effSource)}).${e !== null ? ` FIO riporta ${escapeHTML(String(Math.round(e * 1000) / 1000))} per le tue linee ${escapeHTML(r.building)} (media ponderata per edifici di tutte le basi).` : ""}`;
}

function marginTable(r,o) {
  const labels = ["Ciclo","Ora / edificio","Giorno a regime",...(o.single===null?[]:["Unità"])];
  const cells = (values,attrs) => values.map((value,i)=>`<span class="prod-margin-cell" data-margin-row="${i+2}"><strong ${attrs[i]||""}>${fmt(value)}</strong></span>`).join("");
  const note = r.workerWhy ? "Netto non disponibile: "+r.workerWhy : r.eff===0 ? "Produzione ferma: nessun ciclo futuro; i lavoratori mantengono i bisogni." : r.eff===null?"Efficienza non disponibile.":"";
  return `<div class="prod-margin-table"><div class="prod-margin-labels"><b>Margine</b>${labels.map((v,i)=>`<span class="prod-margin-cell" data-margin-row="${i+2}">${v}</span>`).join("")}</div><div data-worker-gross><b>Lordo</b>${cells([r.margin,r.perHour,o.grossDay,...(o.single===null?[]:[o.grossUnit])],["","","data-gross-day","data-gross-unit"])}</div><div data-worker-net><b>Netto stimato</b>${cells([r.net,r.netPerHour,o.netDay,...(o.single===null?[]:[o.netUnit])],["","","data-net-day","data-net-unit"])}${note?`<span class="prod-margin-note mini">${escapeHTML(note)}</span>`:""}</div></div><div class="mini">Giorno a regime = 24 × margine orario, non previsione del Bilancio.${o.single===null?" Margine per unità non attribuibile: più prodotti o quantità non valida.":""}</div>`;
}

function simulationHtml(r) {
  const duration = r.workerCycleHours === null ? "—" : money(r.workerCycleHours) + " h";
  const eff = r.eff === null ? "—" : money(r.eff * 100) + "%";
  const status = r.eff === 0 ? "Produzione ferma" : r.eff === null ? "Efficienza non determinabile" : "Durata stimata " + duration;
  const types = r.sim?.types.map(t => `<div class="mini">${escapeHTML(workerName(t.type))}: ${t.value === null ? "soddisfazione non determinabile" : "soddisfazione stimata " + money(t.value*100) + "%"}${t.omitted.length ? " · essenziali esclusi: " + escapeHTML(t.omitted.join(", ")) : ""}${t.value === 0 ? " · categoria ferma" : ""}</div>`).join("") || "";
  return `<div class="micro-note">${r.simulated ? "Simulazione (stime comunitarie PCT, pieno organico, media per addetti nelle categorie miste (approssimazione, FAQ documenta la disponibilità, non soddisfazioni diverse), fattori esterni ipotetici: " + money(r.fullMultiplier * 100) + "% a piena soddisfazione; nessun bonus FIO)." : "Situazione FIO (efficienza rilevata, nessun bonus riapplicato; aggregazione per edificio tra le basi)."} Efficienza: ${eff}. ${status}.</div>${types}${r.basesMissingWorkers.length ? '<div class="mini">Dati lavoratori mancanti nelle basi: ' + escapeHTML(r.basesMissingWorkers.join(", ")) + '. Definizioni teoriche dalle altre basi.</div>' : ""}<div class="micro-note">Costo lavoratori stimato al giorno/edificio: ${fmt(r.workerHour === null ? null : r.workerHour * 24)}</div>${r.simulated ? "" : `<div class="micro-note">Riferimento teorico completo al giorno/edificio: ${fmt(r.workerTheoreticalDay)}.${r.workerWhy ? " Subtotale parziale dei bisogni al 100% (stima): " + fmt(r.workerSubtotalDay) + ". Netto non determinabile; nessun costo zero dedotto dalla soddisfazione." : ""}</div>${r.workerBaseEstimates.map(b=>`<div class="mini">${escapeHTML(b.base)} · stima/edificio: ${fmt(b.cost)}${b.cost===null?" · subtotale parziale "+fmt(b.subtotal):""} · teorico completo ${fmt(b.theoretical)}</div>`).join("")}`}`;
}
function countedHtml(r) {
  const notCounted = [...new Set(r.workerDetails.filter((d) => d.relevant && d.chosen && d.cost === null).map((d) => d.ticker))].sort();
  return `Contati ora: ${r.workerCounted.join(", ") || "nessuno"}.${notCounted.length ? ` Selezionati ma non calcolabili: ${notCounted.join(", ")}.` : ""}`;
}

const needQuantity = (v) => Number.isFinite(v) ? v.toLocaleString("it-IT", { maximumFractionDigits: 4, minimumFractionDigits: 0 }) : "—";

function workerDetailHtml(r) {
  const groups = new Map();
  for (const d of r.workerDetails) {
    if (!groups.has(d.ticker)) groups.set(d.ticker, []);
    groups.get(d.ticker).push(d);
  }
  if (!groups.size) return '<div class="mini">Dettaglio bisogni non disponibile.</div>';
  const factor = r.workerCycleHours === null ? null : r.workerCycleHours * 3600e3 / WORKER_INTERVAL_MS;
  const lines = [...groups].sort(([a],[b]) => a.localeCompare(b)).map(([ticker, rows]) => {
    const body = rows.map((d) => {
      const type = escapeHTML((d.base ? d.base + " · " : "") + workerName(d.type));
      if (!d.relevant) return `<div class="mini">${type}: non consumato dai lavoratori della ricetta</div>`;
      const periodFactor = factor ?? 1;
      const amount = d.amount !== null ? d.amount * periodFactor : null;
      const cost = d.cost !== null ? d.cost * periodFactor : null;
      const status = d.reason || (!d.chosen ? "escluso dalla selezione" : factor === null ? "durata non disponibile" : "conteggiato");
      const applied = !d.chosen ? 0 : cost;
      return `<div class="worker-detail-row"><span>${type} · ${needQuantity(amount)} unità/${factor === null ? "giorno" : "ciclo"}</span><strong>${fmt(applied)}</strong></div><div class="mini">${escapeHTML(status)}${!r.simulated && d.theoretical !== null && d.theoretical !== undefined ? " · teorico " + fmt(d.theoretical * periodFactor) : ""}${!d.chosen && cost !== null ? " · costo se selezionato: " + fmt(cost) : ""}</div>`;
    }).join("");
    return `<div class="worker-detail-item"><b>${escapeHTML(ticker)}</b>${body}</div>`;
  }).join("");
  return `<div class="micro-note">Stima per ${factor === null ? "giorno (ciclo non determinabile)" : "ciclo"}, per edificio · ${r.simulated ? "costo imputato al Netto" : "fabbisogno teorico e stima per base, solo bisogni al 100% conteggiati; se parziale il Netto resta ignoto"} (Ask, valuta Exchange). Fabbisogni teorici su 24 h per risorsa; costo medio ripartito sul ciclo, non prelievo effettivo. Prelievi interi arrotondati per eccesso, con intervallo regolare prolungabile; fase e ritardo esatto ignoti.</div>${lines}${r.workerMissingTypes.length ? '<div class="mini">Dati mancanti per altri tipi di lavoratori: il dettaglio può essere incompleto.</div>' : ""}`;
}

function orderHtml(o, cyclesValue) {
  const items=parts=>parts.map(p=>`${needQuantity(p.amount)} ${escapeHTML(p.ticker)}`).join(" + ")||"nessuno";
  return `<details class="info" data-order-economics><summary>Ordine ipotetico · ${o.cycles===null?"moltiplicatore non valido":o.cycles+" cicli per edificio"}</summary>
  <label>Moltiplicatore (cicli per edificio)<input data-order-cycles type="number" min="1" max="999" step="1" value="${escapeHTML(cyclesValue)}"></label>
  ${o.cycles===null?'<div class="incomplete">Inserisci un intero da 1 a 999.</div>':`<div class="mini">Output: <span data-order-output>${items(o.quantity)}</span> · Input: ${items(o.inputs)}</div>
  <div class="mini">Durata stimata: <strong data-order-hours>${fmt(o.duration)}</strong> h · Lavoratori: <strong data-order-workers>${fmt(o.workers)}</strong></div>
  <div class="margins"><div><span>Lordo/ordine <strong data-order-gross>${fmt(o.gross)}</strong></span></div><div><span>Netto/ordine <strong data-order-net>${fmt(o.net)}</strong></span></div></div>`}
  <div class="mini">Solo calcolo: nessun ordine aggiunto alle code reali. Quantità per singolo edificio; commissione per ciclo.</div></details>`;
}

function card(r, s, sort, context) {
  const value = sort === "margin" ? r.margin : r.perHour;
  const cls = value === null ? "" : value >= 0 ? "pos" : "neg";
  const unit = sort === "margin" ? "/ciclo" : "/h";
  const o=orderEconomics(r,s.cycles);
  return `<details class="recipe-row" data-recipe-id="${r.id}"><summary><span class="rr-name"><b>${escapeHTML(r.building)}</b> ${escapeHTML(list(r.outputs) || r.name)} ← ${escapeHTML(list(r.inputs) || "—")}</span><b class="rr-value ${cls}">${value === null ? "—" : money(value) + unit}</b></summary>
<div class="recipe-card"><div class="muted">${escapeHTML(r.name)} · Durata base: ${r.hours ? money(r.hours) + " h" : "non disponibile"}</div>
<div class="mini">Efficienza: ${r.eff===null?"—":money(r.eff*100)+"%"} (${escapeHTML(r.effSource)}) · ${r.eff===0?"Produzione ferma":r.workerCycleHours===null?"Durata non determinabile":"Durata stimata "+money(r.workerCycleHours)+" h"}</div>
${marginTable(r,o)}
${r.complete ? "" : '<div class="incomplete">Prezzi incompleti: margine non calcolabile.</div>'}
<div class="prod-parts"><div><b>Input (Ask)</b><ul>${r.costParts.map(x => partLine(x, context.materials)).join("") || "<li>Nessuno</li>"}</ul><div class="mini">Totale input/ciclo: <strong>${fmt(partTotal(r.costParts))}</strong></div></div><div><b>Output (Bid)</b><ul>${r.revParts.map(x => partLine(x, context.materials)).join("")}</ul><div class="mini">Totale output/ciclo: <strong>${fmt(r.revParts.length?partTotal(r.revParts):null)}</strong></div></div></div>
<div class="mini">Costo lavoratori/ciclo (stima): <strong>${fmt(r.workerHour===null||r.workerCycleHours===null?null:r.workerHour*r.workerCycleHours)}</strong></div>
${orderHtml(o, context.cyclesValue)}
<div class="recipe-needs">${recipeNeedControls(r.building, r.simulated, context)}<div class="micro-note" data-worker-counted>${escapeHTML(countedHtml(r))}</div><details class="info"><summary>Dettaglio bisogni per lavoratore</summary><div data-worker-detail>${workerDetailHtml(r)}</div></details></div>
<details class="info" data-prod-assumptions><summary>Soddisfazione e ipotesi</summary><div data-worker-sim>${simulationHtml(r)}</div>
<div class="micro-note">Netto = lordo meno il costo medio stimato dei beni durante il ciclo (Ask). Esclusi carburante, viaggi e riparazioni. È una stima: fabbisogni teorici FIO su 24 h anche a linee ferme (prelievi interi, intervallo prolungabile; fase e ritardo esatto ignoti) e organico previsto dall'elenco edifici FIO.${fioEff(r, context.fioEfficiency(r.building))}</div></details>
<div class="micro-note">Costi lavoratori stimati, non prelievi effettivi. ${s.count} edifici × ${s.cycles ?? "?"} cicli; commissione manuale: ${fmt(s.fee)} per ciclo. Nessuna conversione valutaria. Margine scenario (lordo): <strong data-worker-total>${fmt(r.total)}</strong>.</div></div></details>`;
}

export function section(heading, subtitle, rows, s, sort, openIds, context) {
  const visible = rows.filter((r,i) => i < MAX_PER_SECTION || openIds.has(String(r.id)));
  const body = rows.length
    ? visible.map((r) => card(r, s, sort, context)).join("") +
      (rows.length > MAX_PER_SECTION ? `<p class="micro-note">Mostrate le prime ${MAX_PER_SECTION} ricette di questa sezione, più quelle già aperte.</p>` : "")
    : '<div class="recipe-empty">Nessuna ricetta trovata.</div>';
  return `<section class="recipe-section"><h3>${heading} (${rows.length})</h3>${subtitle?`<p class="micro-note">${subtitle}</p>`:""}${body}</section>`;
}

