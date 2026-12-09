// Altro › Strutture (M27): condition, age and repair materials of every building, per base,
// lowest condition first. Data come from FIO /sites as read at the last import: shown with their
// date. Nothing is guessed: a missing field says "dato non disponibile". No alert threshold.
import { on } from "./state.js";
import { activeProfile } from "./store.js";
import { $, escapeHTML, money } from "./util.js";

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

function row(b, now) {
  const c = conditionText(b.condition);
  const pct = c === null ? "dato non disponibile" : money(c * 100) + "%";
  const cls = c === null ? "" : c < 0.5 ? "neg" : c < 0.8 ? "soon" : "pos";
  const repair = (Array.isArray(b.repair) ? b.repair : []).filter((p) => p && typeof p.ticker === "string" && num(p.amount) !== null);
  const repairText = repair.length
    ? repair.map((p) => `<button type="button" class="tk" data-material="${escapeHTML(p.ticker)}">${escapeHTML(p.ticker)}</button> × ${escapeHTML(String(p.amount))}`).join(", ")
    : b.repairState === "empty"
      ? "FIO manda l'elenco dei materiali vuoto per questo edificio"
      : b.repairState === "missing"
        ? "FIO non manda il campo dei materiali per questo edificio"
        : b.repairState === "unreadable"
          ? `FIO manda ${escapeHTML(String(b.repairSent))} voci ma l'app non le legge (campi diversi dal previsto)`
          : "dato non disponibile (re-importa l'azienda da FIO)";
  return `<div class="home-queue struct-row ${cls}"><span><b>${escapeHTML(String(b.ticker || "?"))}</b> ${escapeHTML(String(b.name || ""))}<small class="mini"> · ${escapeHTML(ageText(b.created, now))}</small><br><small class="mini">Riparazione: ${repairText}</small></span><span class="home-queue-when ${cls}">${escapeHTML(pct)}</span></div>`;
}

export function renderStructures() {
  const target = $("structResults");
  const meta = $("structMeta");
  const p = activeProfile();
  if (!p?.fioUser) {
    meta.textContent = "Importa l'azienda da FIO in Profili per vedere le strutture.";
    target.innerHTML = "";
    return;
  }
  const sites = (Array.isArray(p.fioSites) ? p.fioSites : []).filter((s) => s && Array.isArray(s.structures) && s.structures.length);
  if (!sites.length) {
    meta.textContent = "Nessun dato sulle strutture: importa di nuovo l'azienda da FIO (i profili importati prima della v50 non le hanno).";
    target.innerHTML = "";
    return;
  }
  const now = Date.now();
  const at = Date.parse(p.fioSyncedAt || "");
  meta.textContent = Number.isFinite(at)
    ? `Dato FIO letto il ${new Date(at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (data dell'ultimo import, non della partita): dopo aver riparato in gioco, aggiorna da FIO.`
    : "Data dell'ultimo aggiornamento FIO non disponibile.";
  // Lowest condition first; buildings without a condition go last.
  const low = (b) => conditionText(b.condition) ?? Infinity;
  target.innerHTML = sites
    .map((s) => {
      const list = [...s.structures].filter((b) => b && typeof b === "object").sort((a, b) => low(a) - low(b));
      return `<section class="recipe-section"><h3>${escapeHTML(String(s.planet || "Base"))} (${list.length})</h3>${list.map((b) => row(b, now)).join("")}</section>`;
    })
    .join("");
}

export function initStructures() {
  on("profiles", renderStructures);
  on("view", (name) => {
    if (name === "structuresView") renderStructures();
  });
}
