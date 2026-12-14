// Altro › Strutture (M27): condition, age and repair materials of every building, per base,
// lowest condition first. Data come from FIO /sites as read at the last import: shown with their
// date. Nothing is guessed: a missing field says "dato non disponibile". No alert threshold.
import { on, price, market, CURRENCY } from "./state.js";
import { activeProfile } from "./store.js";
import { $, escapeHTML, fillSelect, isTicker, money } from "./util.js";

const DAY = 86400e3;

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function ageText(created, now) {
  const c = num(created);
  if (c === null || c <= 0 || c > now + DAY) return "età: dato non disponibile";
  const days = Math.max(0, Math.floor((now - c) / DAY));
  return `età ${days} ${days === 1 ? "giorno" : "giorni"}`;
}

function conditionText(v) {
  const c = num(v);
  return c === null || c < 0 || c > 1 ? null : c;
}

export function repairQuote(b, ask= ticker=>price(ticker,"ask")) {
  const raw=Array.isArray(b.repair)?b.repair:[];
  const parts=raw.filter(p=>p&&isTicker(p.ticker)&&Number.isFinite(p.amount)&&p.amount>=0);
  const indicated=parts.some(p=>p.amount>0);
  const complete=b.repairState==="ok"&&Number.isInteger(b.repairSent)&&b.repairSent===parts.length&&parts.length===raw.length;
  let subtotal=0, priced=0;
  for (const p of parts.filter(p=>p.amount>0)) {
    const v=ask(p.ticker);
    if (Number.isFinite(v)&&v>0&&Number.isFinite(v*p.amount)) {subtotal+=v*p.amount;priced++;}
  }
  return {parts,indicated,complete, total:indicated&&complete&&priced===parts.filter(p=>p.amount>0).length&&Number.isFinite(subtotal)?subtotal:null};
}
export function compareStructures(a,b) {
  const rank=x=>repairQuote(x,()=>null).indicated?0:x.ticker==="CM"?3:/^HB[1-5]$/.test(x.ticker)?2:1;
  const r=rank(a)-rank(b);
  if(r) return r;
  const low=x=>conditionText(x.condition)??Infinity;
  if(rank(a)===2) return a.ticker.localeCompare(b.ticker)||(low(a)-low(b))||0;
  return (low(a)-low(b))||String(a.ticker).localeCompare(String(b.ticker));
}
function row(b, now, stock) {
  const c = conditionText(b.condition);
  const pct = c === null ? "dato non disponibile" : money(c * 100) + "%";
  const cls = c === null ? "" : c < 0.5 ? "neg" : c < 0.8 ? "soon" : "pos";
  const quote=repairQuote(b);
  const repair=quote.parts;
  const compact=b.repairState==="empty"&&Array.isArray(b.repair)&&b.repair.length===0&&b.repairSent===0;
  const repairText = repair.length
    ? repair.map((p) => `<button type="button" class="tk" data-material="${escapeHTML(p.ticker)}">${escapeHTML(p.ticker)}</button> × ${escapeHTML(String(p.amount))}${stock?.stocksKnown&&stock.stocksObservationComplete===true?` (scorta base FIO ${money(stock.stocks[p.ticker]||0)})`:" (scorta base N/D)"}`).join(", ")
    : b.repairState === "empty"
      ? "Nessuna riparazione attualmente indicata da FIO"
      : b.repairState === "missing"
        ? "FIO non manda il campo dei materiali per questo edificio"
        : b.repairState === "unreadable"
          ? `FIO manda ${escapeHTML(String(b.repairSent))} voci ma l'app non le legge (campi diversi dal previsto)`
          : "dato non disponibile (re-importa l'azienda da FIO)";
  const total=quote.indicated ? ` · Totale Ask: ${quote.total===null?"N/D (dati o prezzi mancanti)":money(quote.total)+" "+escapeHTML(CURRENCY[market.loadedMarket]||market.loadedMarket)}` : b.repairState==="ok"&&!quote.complete?" · dati di riparazione incompleti":"";
  return `<article class="struct-row vh-tile ${cls}${compact?" struct-compact":""}"><div><b>${escapeHTML(String(b.ticker || "?"))}</b>${compact?"":" "+escapeHTML(String(b.name || ""))}</div><div class="mini">${escapeHTML(ageText(b.created, now))}</div><div class="struct-condition"><span>Condizione</span><strong class="${cls}">${escapeHTML(pct)}</strong></div>${c===null?"":`<div class="queue-bar" role="progressbar" aria-label="Condizione" aria-valuenow="${c*100}" aria-valuemin="0" aria-valuemax="100"><div style="width:${c*100}%"></div></div>`}${compact?"":`<div class="mini struct-repair">${repairText}${total?`<div>${total.replace(/^ · /,"")}</div>`:""}</div>`}</article>`;
}

export function renderStructures() {
  const target = $("structResults");
  const meta = $("structMeta");
  const p = activeProfile();
  const selector=$("structBase");
  const sites=(Array.isArray(p?.fioSites)?p.fioSites:[]).filter(s=>s&&Array.isArray(s.structures));
  fillSelect(selector,[["","Tutte le basi"],...sites.map((s,i)=>[String(s.siteId||i),s.planet||"Base "+(i+1)])]);
  selector.disabled=!sites.length;
  if (!p?.fioUser) {
    meta.textContent = "Importa l'azienda da FIO in Profili per vedere le strutture.";
    target.innerHTML = "";
    return;
  }
  if (!sites.some(s=>s.structures.length)) {
    meta.textContent = "Nessun dato sulle strutture: importa di nuovo l'azienda da FIO (i profili importati prima della v50 non le hanno).";
    target.innerHTML = "";
    return;
  }
  const now = Date.now();
  const at = Date.parse(p.fioSyncedAt || "");
  meta.textContent = Number.isFinite(at)
    ? `Dato FIO letto il ${new Date(at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (data dell'ultimo import, non della partita): dopo aver riparato in gioco, aggiorna da FIO.`
    : "Data dell'ultimo aggiornamento FIO non disponibile.";
  target.innerHTML = sites.filter((s,i)=>!selector.value||selector.value===String(s.siteId||i))
    .map((s) => {
      const list = [...s.structures].filter((b) => b && typeof b === "object").sort(compareStructures);
      const quotes=list.map(b=>({b,q:repairQuote(b)}));
      const known=quotes.filter(({q})=>q.total!==null);
      const subtotal=known.reduce((sum,{q})=>sum+q.total,0);
      const incomplete=quotes.some(({b,q})=>q.indicated?q.total===null:!(b.repairState==="empty"||(q.complete&&!q.indicated)))||!Number.isFinite(subtotal);
      const currency=escapeHTML(CURRENCY[market.loadedMarket]||market.loadedMarket||"");
      const baseTotal=incomplete?`N/D (dati o prezzi mancanti)${known.length&&Number.isFinite(subtotal)?` · parziale ${money(subtotal)} ${currency}`:""}`:`${money(subtotal)} ${currency}`;
      return `<section class="recipe-section"><h3>${escapeHTML(String(s.planet || "Base"))} (${list.length})</h3><div class="struct-base-total">Totale base Ask: <strong>${baseTotal}</strong></div><div class="struct-grid">${list.map((b) => row(b, now, p.fioSnapshot?.bases?.find(x=>x.siteId&&x.siteId===s.siteId))).join("")}</div>${list.some(b=>b.repairState==="empty"&&Array.isArray(b.repair)&&b.repair.length===0&&b.repairSent===0)?'<p class="mini struct-empty-note">Nessuna riparazione attualmente indicata da FIO (riquadri compatti).</p>':""}</section>`;
    })
    .join("");
}

export function initStructures() {
  $("structBase").addEventListener("change",renderStructures);
  on("profiles", renderStructures);
  on("market",renderStructures);
  on("view", (name) => {
    if (name === "structuresView") renderStructures();
  });
}
