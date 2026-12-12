// Bilancio: price-based scenario ledger per company, plus home overview tiles.
import { market, recipes, price, CURRENCY, on } from "./state.js";
import { KEYS, db, setActiveProfile } from "./store.js";
import { showView } from "./nav.js";
import { recipeLabel, findRecipe } from "./production.js";
import { autoBalance } from "./ledger.js";
import { $, escapeHTML, fillSelect, isPlainObject, isTicker, money, moneyOrDash, readJSON, writeJSON } from "./util.js";

const NO_SCENARIO = "__private";
const EXPENSES = { wages: "dashWages", transport: "dashTransport", fees: "dashFees", other: "dashOther" };
const PERIOD = { minute: 1 / 1440, hour: 1 / 24, day: 1, week: 7, month: 30 };

let dash = { scenarios: {}, selected: "" };

export const getDashboard = () => dash;

const cleanParts = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .filter((p) => p && isTicker(String(p.ticker)) && Number.isFinite(p.amount))
    .map((p) => ({ ticker: p.ticker, amount: p.amount }));

function cleanScenario(s) {
  const out = { lines: [] };
  for (const k of Object.keys(EXPENSES)) out[k] = Math.max(0, Number(s?.[k]) || 0);
  for (const l of Array.isArray(s?.lines) ? s.lines : []) {
    const line = { recipeId: Number.isInteger(l?.recipeId) ? l.recipeId : null, count: Number(l?.count) || 1, eff: Number(l?.eff) || 100 };
    if (l?.origin) line.origin = String(l.origin).slice(0, 20);
    if (l?.line) line.line = String(l.line).slice(0, 80);
    const m = l?.manualRecipe;
    if (isPlainObject(m))
      line.manualRecipe = { id: null, building: "MAN", name: String(m.name || "Manuale").slice(0, 120), hours: Number(m.hours) > 0 ? Number(m.hours) : null, inputs: cleanParts(m.inputs), outputs: cleanParts(m.outputs) };
    if (line.recipeId !== null || line.manualRecipe) out.lines.push(line);
  }
  return out;
}

/** Replace dashboard data (from a backup), validating every scenario. */
export function setDashboard(raw) {
  const scenarios = {};
  if (isPlainObject(raw?.scenarios)) for (const [k, s] of Object.entries(raw.scenarios)) scenarios[String(k).slice(0, 80)] = cleanScenario(s);
  dash = { scenarios, selected: String(raw?.selected || "") };
  save();
}

function save() {
  if (!writeJSON(KEYS.dashboard, dash))
    $("dashDataStatus").textContent = "Memorizzazione non disponibile: esporta i dati prima di cancellare il browser.";
}

function scenario() {
  const key = dash.selected || NO_SCENARIO;
  dash.scenarios[key] ??= { lines: [], wages: 0, transport: 0, fees: 0, other: 0 };
  return dash.scenarios[key];
}

// ---- Selectors ----

function syncProfiles() {
  const options = db.profiles.map((p) => [p.name, p.name]);
  const legacy = dash.scenarios[NO_SCENARIO];
  const hasLegacy = !!legacy && (legacy.lines?.length || Object.keys(EXPENSES).some(k=>legacy[k]>0));
  const useLegacy = dash.selected === "" && hasLegacy;
  const selected = fillSelect($("dashProfile"), options, dash.selected || db.activeProfile);
  dash.selected = useLegacy ? "" : selected;
  fillSelect($("autoProfile"), options, db.activeProfile);
  $("dashProfile").disabled = !options.length || useLegacy;
  $("autoProfile").disabled = !options.length;
  $("dashLegacy").hidden = !hasLegacy || !options.length;
  $("dashLegacy").textContent = useLegacy ? "Torna allo scenario aziendale" : "Apri scenario locale precedente";
  $("dashProfileHint").textContent = !options.length ? "Crea o importa un profilo in Altro › Profili." : useLegacy ? "Scenario locale precedente (indipendente)." : "";
  $("autoProfileHint").textContent = options.length ? "" : "Crea o importa un profilo in Altro › Profili.";
  showScenario();
}

function showScenario() {
  const s = scenario();
  for (const [k, id] of Object.entries(EXPENSES)) $(id).value = s[k] ?? 0;
  renderBalance();
}

function syncRecipes() {
  const usable = recipes.list.filter((r) => r.valid && r.hours).sort((a, b) => recipeLabel(a).localeCompare(recipeLabel(b)));
  fillSelect($("dashRecipe"), [["", "Seleziona una ricetta"], ...usable.map((r) => [String(r.id), recipeLabel(r)])]);
  renderBalance();
}

// ---- Company context ----

/** "FRM x2, RIG 3" -> {FRM: 2, RIG: 3} */
function parseBuildings(raw) {
  const out = {};
  for (const m of String(raw || "").matchAll(/\b([A-Za-z]{2,5})\s*(?:[xX×*:=-]\s*(\d+)|\s+(\d+))\b/g)) {
    const n = Number(m[2] || m[3]);
    if (Number.isInteger(n) && n > 0 && n <= 1000) out[m[1].toUpperCase()] = (out[m[1].toUpperCase()] || 0) + n;
  }
  return out;
}

function renderCompanyContext() {
  const p = db.profiles.find((x) => x.name === dash.selected);
  const facilities = $("dashCompanyFacilities");
  const active = p;
  const units = Object.entries(parseBuildings(active?.buildings)).map(([k, n]) => k + " ×" + n);
  const where = (active?.planet ? active.planet + " · " : "") + (units.length ? units.join(" · ") : active?.buildings || "Edifici non configurati");
  $("companyContextInfo").textContent = `${active?.name || "Senza profilo"} · ${where}.`;
  if (!p) {
    facilities.textContent = "Nessun profilo aziendale selezionato. Le simulazioni restano disponibili senza profilo.";
    return;
  }
  const buildings = Object.entries(parseBuildings(p.buildings));
  facilities.textContent = buildings.length
    ? "Edifici registrati: " + buildings.map(([k, n]) => k + " ×" + n).join(" · ")
    : "Non riesco a leggere gli edifici dal profilo. Formato suggerito: FRM x2, RIG x2, FP x1.";
}

// ---- Ledger ----

const HOUR = 3600e3;
const hoursText = (ms) => (ms >= 48 * HOUR ? money(ms / 86400e3).replace(/,00$/, "") + " g" : money(ms / HOUR).replace(/,00$/, "") + " h");

/** M7: the automatic balance of the selected profile, from its FIO snapshot. */
function renderAuto() {
  const meta = $("dashAutoMeta");
  const target = $("dashAuto");
  const profile = db.profiles.find((p) => p.name === db.activeProfile);
  const snap = profile?.fioSnapshot;
  if (!snap || !snap.bases?.length) {
    meta.textContent = profile ? "Nessuna coda FIO per questo profilo: importa l'azienda da FIO in Profili." : "Scegli un profilo aziendale con dati FIO per vedere il bilancio automatico.";
    target.innerHTML = "";
    return;
  }
  const now = Date.now();
  const at = Date.parse(snap.syncedAt);
  const old = Number.isFinite(at) && now - at > 6 * HOUR;
  const ex = $("exchange").value;
  const hasPrices = market.current.length > 0;
  meta.className = old ? "hint warning" : "hint";
  meta.textContent =
    `Dati FIO aggiornati il ${Number.isFinite(at) ? new Date(at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "?"}` +
    (old ? " (vecchi: gli ordini messi in coda dopo non compaiono)" : "") +
    `. Prezzi ${ex}${hasPrices ? "" : ": premi Aggiorna per scaricarli, senza prezzi nessun ordine è calcolabile"}.`;
  const r = autoBalance(snap, now, price);
  const cur = CURRENCY[ex] || "";
  // Italian grouping defaults to "min2" in some engines; force the thousands separator even at 4 digits.
  const m = (x) => Number.isFinite(x)
    ? escapeHTML(x.toLocaleString("it-IT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }))
    : "—";
  const block = (title, b) => {
    const warnings = [];
    if (b.partial) warnings.push("Bilancio parziale/incompleto: ricavi e materiali sono subtotali disponibili; netto non determinabile.");
    if (b.productionIncomplete) warnings.push("Dati FIO di produzione non disponibili.");
    if (b.partialBases?.length) warnings.push("Basi incomplete: " + b.partialBases.join(", "));
    for (const l of b.lines || []) for (const issue of l.issues || []) warnings.push(l.building + ": " + issue);
    for (const l of b.lines || []) for (const e of l.excluded) warnings.push(`${e.reason || "manca il prezzo di " + e.missing.join(", ")}: un ordine ${l.building} (${e.recipe || "ricetta ignota"}) è fuori dal totale`);
    for (const t of b.workersMissing || []) warnings.push(`manca il prezzo di ${t}: costo dei lavoratori non calcolabile`);
    for (const t of b.workersInvalid || []) warnings.push(`consumo FIO mancante o incoerente per ${t}`);
    if (b.workersIncomplete) warnings.push("Dati dei lavoratori incompleti: re-importa l'azienda da FIO.");
    if (b.workersUncertain?.length) warnings.push("Soddisfazione non piena o ignota per " + b.workersUncertain.join(", ") + ": consumi non determinabili; reimporta FIO se mancano i campi.");
    const counted = b.workersCounted || [];
    const workerNote = b.workersNoneSelected ? "nessuno (nessun bisogno selezionato)" : counted.join(", ") || (b.workers === null ? "dato non disponibile" : "nessuno");
    const flags = (l) => {
      const f = l.recurringFlags;
      return f ? ` · FIO Recurring: ${f.yes} sì, ${f.no} no${f.unknown ? `, ${f.unknown} non disponibile (re-importa; se persiste, serve la risposta FIO di produzione)` : ""}` : "";
    };
    const lineRows = (b.lines || [])
      .map((l) =>
        l.state === "ferma" && !l.partial
          ? `<div class="mini">${escapeHTML(l.building)} · ferma (nessuna produzione futura prevista): conta zero${l.stoppedEfficiency ? " · efficienza 0%" : ""}${l.finishedExcluded ? " · conclusi stimati esclusi: " + l.finishedExcluded : ""}</div>`
          : `<div class="mini">${escapeHTML(l.building)} · ${escapeHTML(l.state)}${l.partial ? " · parziale" : ""}${l.mixed ? " · misto: stima" : ""}, ${l.recurring ? "orizzonte 24 h (non a regime)" : "periodo effettivo " + escapeHTML(hoursText(l.horizon ?? l.period)) + "; normalizzato su " + escapeHTML(hoursText(l.period))} · ricavi ${m(l.revenue)}, materiali ${m(l.materials)} · ${l.orders} ordini${l.running ? ` (${l.running} in corso, contati interi)` : ""}${l.finishedExcluded ? " · conclusi stimati esclusi: " + l.finishedExcluded : ""}${l.ambiguous ? " · identità ricorrenze incerta: stima" : ""}${l.truncated ? " · limite simulazione raggiunto" : ""}${flags(l)}</div>`,
      )
      .join("");
    return `<div class="home-base"><b>${escapeHTML(title)}${b.partial ? " · parziale" : ""}</b>
<div class="dash-auto-stats"><div><span>Ricavi</span><strong>${m(b.revenue)}</strong></div><div><span>Materiali</span><strong>${m(b.materials)}</strong></div><div><span>Lavoratori</span><strong>${m(b.workers)}</strong></div><details class="info"><summary>Ipotesi costo lavoratori</summary><p class="micro-note">Stima lavoratori: 100% FIO = ipotesi di fabbisogno pieno (Ask, non consumo effettivo). Fabbisogno teorico completo, inclusi lussi: ${m(b.workersTheoretical)}. Bisogni conteggiati: ${escapeHTML(workerNote)}.${b.lines ? " Rilevazione lavoratori: " + (Number.isFinite(b.workersSeenAt) ? escapeHTML(new Date(b.workersSeenAt).toLocaleString("it-IT")) + (now-b.workersSeenAt>6*HOUR ? " (dato vecchio)." : ".") : "ignota; reimporta FIO.") : ""}${b.workers===null ? " Subtotale parziale dei bisogni al 100%: " + m(b.workersSubtotal) + ". Gli altri non equivalgono a costo zero." : ""}</p></details><div><span>Netto</span><strong class="${b.net === null ? "" : b.net >= 0 ? "pos" : "neg"}">${m(b.net)}</strong></div></div>
${b.workers===null ? `<div class="mini">Costo lavoratori parziale: subtotale ${m(b.workersSubtotal)} · riferimento teorico ${m(b.workersTheoretical)}. Consumi non determinabili.</div>` : ""}${warnings.map((w) => `<div class="incomplete">${escapeHTML(w)}</div>`).join("")}${b.lines ? `<details class="info"><summary>Linee (${b.lines.length})</summary>${lineRows}</details>` : ""}</div>`;
  };
  const t = r.total;
  target.innerHTML =
    r.bases.map((b) => block(b.planet || "Base", b)).join("") +
    (r.bases.length > 1 ? block("Totale azienda", t) : "") +
    (t.basesWithoutWorkers ? `<div class="incomplete">${t.basesWithoutWorkers} basi con costo dei lavoratori non calcolabile: il netto aziendale non è disponibile.</div>` : "") +
    (cur ? `<div class="micro-note">Valori in ${escapeHTML(cur)}.</div>` : "");
}

export function renderBalance() {
  renderAuto();
  const s = scenario();
  const ex = $("exchange").value;
  const factor = PERIOD[$("dashPeriod").value] || 1;
  const currency = CURRENCY[ex] || "valuta Exchange";
  const known = Boolean(market.current.length && recipes.list.length);
  $("dashDataStatus").textContent = known
    ? `Dati disponibili: ${recipes.list.length} ricette FIO · ${market.current.length} quotazioni ${ex} · calcoli in ${currency}.`
    : "Premi Aggiorna: il bilancio richiede ricette FIO e quotazioni dell’Exchange selezionato.";

  const recipeOf = (l) => l.manualRecipe || findRecipe(l.recipeId);
  $("dashLines").innerHTML =
    s.lines
      .map((l, i) => {
        const r = recipeOf(l);
        return `<div class="plan-entry dash-lines-row"><span><strong>${escapeHTML(r ? recipeLabel(r) : "Ricetta non caricata")}</strong><small>${Number(l.count)} edifici · efficienza ${Number(l.eff)}%</small></span><button class="secondary" data-dash-remove="${i}">Rimuovi</button></div>`;
      })
      .join("") || '<div class="hint">Aggiungi una produzione per costruire il bilancio.</div>';

  let revenue = 0;
  let inputs = 0;
  let valid = true;
  const rows = [];
  for (const l of s.lines) {
    const r = recipeOf(l);
    if (!r?.hours) {
      valid = false;
      continue;
    }
    const perDay = l.count * (24 / r.hours) * (l.eff / 100);
    const cost = r.inputs.map((x) => ({ ...x, price: price(x.ticker, "ask") }));
    const out = r.outputs.map((x) => ({ ...x, price: price(x.ticker, "bid") }));
    const complete = cost.every((x) => x.price !== null) && out.length && out.every((x) => x.price !== null);
    if (!complete) {
      valid = false;
      rows.push({ label: recipeLabel(r), perDay, revenue: null, cost: null, margin: null });
      continue;
    }
    const c = perDay * cost.reduce((sum, x) => sum + x.amount * x.price, 0);
    const v = perDay * out.reduce((sum, x) => sum + x.amount * x.price, 0);
    revenue += v;
    inputs += c;
    rows.push({ label: recipeLabel(r), perDay, revenue: v, cost: c, margin: v - c });
  }
  const extras = Object.keys(EXPENSES).reduce((a, k) => a + (Number(s[k]) || 0), 0);
  const full = valid && known && s.lines.length > 0;
  const margin = revenue - inputs - extras;
  const kpis = [["Ricavi potenziali", revenue], ["Costo materie prime", inputs], ["Spese aggiuntive", extras], ["Margine stimato", margin]];
  $("dashSummary").innerHTML =
    '<div class="dash-kpis">' +
    kpis
      .map(
        ([label, n], i) =>
          `<div class="dash-kpi ${i === 3 ? (margin < 0 ? "dash-loss" : "dash-total") : ""}"><small>${label}</small><strong class="${full ? "" : "dash-unknown"}">${full ? moneyOrDash(n * factor) + " " + currency : "—"}</strong></div>`,
      )
      .join("") +
    "</div>";
  const nd = (v) => (v === null ? "n.d." : moneyOrDash(v));
  const table = s.lines.length
    ? `<div class="dash-table"><table><thead><tr><th>Ricetta</th><th>Cicli/giorno</th><th>Ricavi/giorno</th><th>Input/giorno</th><th>Margine/giorno</th></tr></thead><tbody>${rows
        .map((row) => `<tr><td>${escapeHTML(row.label)}</td><td>${moneyOrDash(row.perDay)}</td><td>${nd(row.revenue)}</td><td>${nd(row.cost)}</td><td>${nd(row.margin)}</td></tr>`)
        .join("")}</tbody></table></div>`
    : '<p class="micro-note">Non ci sono produzioni in questo scenario.</p>';
  const note = full
    ? `<p class="micro-note">Margine/ricavi: ${revenue > 0 ? money((margin / revenue) * 100) + "%" : "non calcolabile"}. Quantità giornaliere teoriche continue; il periodo selezionato è scalato linearmente. I costi inseriti sono per giorno.</p>`
    : '<p class="micro-note dash-unknown">Bilancio non calcolabile: aggiungi produzioni e carica quotazioni Bid/Ask complete per tutti gli input e output. Le spese non vengono interpretate come zero se mancano dati di mercato.</p>';
  $("dashBreakdown").innerHTML = "<b>Dettaglio e ipotesi</b>" + table + note;
  renderCompanyContext();
}

function addLine() {
  const r = findRecipe($("dashRecipe").value);
  const count = Math.floor(Number($("dashCount").value));
  const eff = Number($("dashEfficiency").value);
  if (!r?.hours) return alert("Seleziona una ricetta con durata nota.");
  if (!Number.isInteger(count) || count < 1 || count > 1000 || !Number.isFinite(eff) || eff <= 0 || eff > 500)
    return alert("Controlla numero edifici ed efficienza.");
  scenario().lines.push({ recipeId: r.id, count, eff });
  save();
  renderBalance();
}

// ---- Home overview ----

function renderHome() {
  const p = db.profiles.find((x) => x.name === db.activeProfile);
  $("homeCompany").textContent = db.activeProfile || "Nessuna azienda selezionata";
  $("homePlanet").textContent = p ? p.planet || "Pianeta non indicato" : "Apri Altro › Profili e importa la tua azienda da FIO.";
  $("homeBuildings").textContent = p?.buildings ? "Edifici: " + p.buildings : "Edifici non configurati";
}

export function initBalance() {
  const saved = readJSON(KEYS.dashboard);
  dash = { scenarios: isPlainObject(saved.scenarios) ? saved.scenarios : {}, selected: typeof saved.selected === "string" ? saved.selected : db.activeProfile };

  $("autoProfile").addEventListener("change", () => {
    const selected = $("autoProfile").value;
    if (selected && db.profiles.some(p=>p.name===selected)) setActiveProfile(selected);
    else $("autoProfile").value=db.activeProfile;
    renderAuto();
  });
  $("dashLegacy").addEventListener("click",()=>{ dash.selected=dash.selected ? "" : db.activeProfile; syncProfiles(); save(); });
  $("dashProfile").addEventListener("change", () => {
    dash.selected = $("dashProfile").value;
    save();
    // A hypothetical scenario no longer switches the real operational profile.
    showScenario();
  });
  for (const [k, id] of Object.entries(EXPENSES))
    $(id).addEventListener("input", () => {
      const x = Number($(id).value);
      scenario()[k] = Number.isFinite(x) ? Math.max(0, x) : 0;
      save();
      renderBalance();
    });
  $("dashPeriod").addEventListener("change", renderBalance);
  $("dashAdd").addEventListener("click", addLine);
  $("dashLines").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dash-remove]");
    if (!btn) return;
    scenario().lines.splice(Number(btn.dataset.dashRemove), 1);
    save();
    renderBalance();
  });
  $("dashClearScenario").addEventListener("click", () => {
    if (!confirm("Svuotare soltanto le produzioni della Dashboard? Le code reali non cambieranno.")) return;
    scenario().lines = [];
    save();
    renderBalance();
  });
  for (const [id, view] of [["companyOpenQueues", "plannerView"], ["companyOpenProfiles", "profilesView"]])
    $(id).addEventListener("click", () => showView(view));

  on("renamed", (oldName, newName) => {
    if (dash.scenarios[oldName]) {
      dash.scenarios[newName] = dash.scenarios[oldName];
      delete dash.scenarios[oldName];
    }
    if (dash.selected === oldName) dash.selected = newName;
    save();
  });
  on("profiles", () => {
    if (dash.selected && !db.profiles.some(p=>p.name===dash.selected)) dash.selected = db.activeProfile;
    save();
    syncProfiles();
    renderHome();
    renderAuto();
  });
  on("company", () => {
    renderCompanyContext();
    renderHome();
  });
  on("recipes", syncRecipes);
  on("market", renderBalance);
  on("view", (name) => {
    if (name === "bilancioView") renderAuto();
    if (name === "planningView") renderBalance();
    if (name === "dashboardView") renderHome();
  });
  syncRecipes();
  syncProfiles();
}
