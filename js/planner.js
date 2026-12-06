// Planner · Code: starting stocks, production lines and a chronological queue simulation.
import { market, recipes, on } from "./state.js";
import { db, activeProfile, commitPlanner } from "./store.js";
import { findRecipe, recipeLabel } from "./production.js";
import { $, code, escapeHTML, fillSelect, hoursAsClock, isTicker, money } from "./util.js";

const MAX_RECIPES_LISTED = 250;
const EPS = 1e-7;

/** "8:50", "8h 50m", "8h", "8,83" -> hours; NaN when invalid, null when empty. */
export function readPlannerHours(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return null;
  const clock = s.match(/^(\d+)\s*:\s*([0-5]?\d)$/);
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60;
  const hm = s.match(/^(\d+)\s*h(?:\s*(\d{1,2})\s*m?)?$/);
  if (hm) return Number(hm[2] || 0) >= 60 ? NaN : Number(hm[1]) + Number(hm[2] || 0) / 60;
  const dec = s.replace(",", ".");
  return /^\d+(?:\.\d+)?$/.test(dec) ? Number(dec) : NaN;
}

/** "6 H2O, 1x BEA" -> [{ticker, amount}] */
function parseParts(value) {
  if (!value.trim()) return [];
  return value.split(",").map((piece) => {
    const m = piece.trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*[x×]?\s*([A-Za-z0-9]{1,16})$/);
    if (!m) throw Error("Formato non valido: " + piece.trim());
    const amount = Number(m[1].replace(",", "."));
    if (!(amount > 0)) throw Error("Quantità non positiva");
    return { ticker: m[2].toUpperCase(), amount };
  });
}

const say = (text) => ($("planSummary").textContent = text);
const listParts = (parts) => parts.map((p) => money(p.amount) + " " + p.ticker).join(", ");

// ---- Recipe picker ----

function plannerRecipes() {
  const search = $("planRecipeSearch").value.trim().toLowerCase();
  const name = (t) => market.materials.get(t) || "";
  const usable = recipes.list.filter((r) => r.valid);
  const matched = usable
    .filter(
      (r) =>
        !search ||
        [r.building, r.name, ...r.inputs.map((x) => x.ticker), ...r.outputs.map((x) => x.ticker), ...r.outputs.map((x) => name(x.ticker)), ...r.inputs.map((x) => name(x.ticker))]
          .join(" ")
          .toLowerCase()
          .includes(search),
    )
    .sort((a, b) => recipeLabel(a).localeCompare(recipeLabel(b)));
  fillSelect($("planRecipe"), [
    ["", "Seleziona una ricetta FIO"],
    ...matched.slice(0, MAX_RECIPES_LISTED).map((r) => [String(r.id), recipeLabel(r) + (r.hours ? "" : " · durata da inserire")]),
  ]);
  $("planRecipeCount").textContent = usable.length
    ? matched.length + " ricette trovate" + (matched.length > MAX_RECIPES_LISTED ? ` (prime ${MAX_RECIPES_LISTED} mostrate)` : "")
    : "Nessuna ricetta caricata: premi Aggiorna.";
}

// ---- Lists ----

function renderStocks() {
  $("planStockList").innerHTML =
    Object.entries(db.stocks)
      .sort()
      .map(
        ([t, q]) =>
          `<div class="plan-entry"><div class="row"><span><strong>${escapeHTML(t)}</strong> · ${money(q)} unità</span><button class="secondary" data-remove-stock="${escapeHTML(t)}">Rimuovi</button></div></div>`,
      )
      .join("") || '<div class="hint">Nessuna scorta impostata.</div>';
}

function renderJobs() {
  $("planJobList").innerHTML =
    db.jobs
      .map((j, i) => {
        const timing =
          j.state === "active"
            ? `Fine fra ${hoursAsClock(j.at)} · durata ciclo ${hoursAsClock(j.duration)} · `
            : `Dopo ordini precedenti · durata ciclo ${hoursAsClock(j.duration)} · `;
        return `<div class="plan-entry"><div class="row"><span><strong>${escapeHTML(j.line)}</strong> · ${j.state === "active" ? "Attivo" : "In coda"} · ${escapeHTML(j.label)}<small>${timing}${Number(j.repeat)} ciclo/i</small></span><button data-delete-job="${i}" class="secondary">Rimuovi</button></div></div>`;
      })
      .join("") || '<div class="hint">Nessuna produzione impostata.</div>';
}

function renderBanner() {
  const name = activeProfile()?.name || "Senza profilo";
  $("plannerCompanyBanner").textContent = `Profilo: ${name} · ${Object.keys(db.stocks).length} materiali · ${db.jobs.length} ordini. Scorte e code sono separate per azienda.`;
}

function renderPlanner() {
  renderStocks();
  renderJobs();
  renderBanner();
}

// ---- Editing ----

function addStock() {
  const t = code($("planStockTicker").value);
  const q = Number($("planStockQty").value);
  if (!isTicker(t) || !Number.isFinite(q) || q < 0) return say("Inserisci codice materiale e quantità valida (≥0).");
  db.stocks[t] = q;
  if (!commitPlanner()) say("Non è stato possibile salvare i dati sul dispositivo.");
}

function addJob() {
  let recipe = findRecipe($("planRecipe").value);
  if ($("planCustom").checked) {
    try {
      const inputs = parseParts($("planCustomInputs").value);
      const outputs = parseParts($("planCustomOutputs").value);
      if (!outputs.length) throw Error("Inserisci almeno un prodotto finale");
      recipe = { inputs, outputs, building: "MAN", name: "Produzione manuale" };
    } catch (e) {
      return say(e.message);
    }
  }
  const line = $("planLine").value.trim();
  const state = $("planState").value;
  const duration = readPlannerHours($("planDuration").value);
  const repeat = Number($("planRepeat").value);
  // An order already running is simulated as one full cycle starting now.
  const at = state === "active" ? duration : 0;
  if (!recipe || !line || !Number.isFinite(duration) || duration <= 0 || (state === "active" && at < 0.01) || !Number.isInteger(repeat) || repeat < 1 || repeat > 30)
    return say("Controlla ricetta, linea e tempi. Scrivi 8:50 per 8 ore e 50 minuti. La durata deve essere positiva.");
  if (state === "active" && db.jobs.some((j) => j.line === line))
    return say("Un ordine già in lavorazione deve essere il primo della propria linea.");
  const summary =
    state === "active"
      ? `Linea ${line}\nGià in lavorazione: terminerà fra ${hoursAsClock(at)} (ore:minuti) — ciclo completo simulato.\nDurata dei cicli: ${hoursAsClock(duration)}; cicli complessivi (incluso quello attivo): ${repeat}.\nOutput: ${listParts(recipe.outputs)}\nGli input non saranno sottratti di nuovo.`
      : `Linea ${line}\nIn coda: inizia dopo gli ordini precedenti della linea e quando i materiali sono disponibili.\nDurata ciclo: ${hoursAsClock(duration)}; cicli: ${repeat}.\nInput per ciclo: ${listParts(recipe.inputs) || "nessuno"}.\nOutput per ciclo: ${listParts(recipe.outputs)}.`;
  if (!confirm("Confermi questa produzione?\n\n" + summary)) return;
  db.jobs.push({ line, state, at, duration, repeat, label: recipeLabel(recipe), inputs: recipe.inputs, outputs: recipe.outputs });
  commitPlanner();
}

function clearPlan() {
  if (!confirm("Vuoi cancellare scorte e code del Planner?")) return;
  db.stocks = {};
  db.jobs = [];
  commitPlanner();
  say("Pianificazione cancellata.");
  $("planTimeline").replaceChildren();
}

// ---- Simulation ----

/**
 * Event-driven queue simulation. Each line runs its orders in sequence; a queued order
 * starts when the line is free and its inputs are in stock. Running orders already
 * consumed their inputs and only add outputs when they finish.
 */
export function simulateQueues(jobs, startStocks, horizon) {
  const stocks = { ...startStocks };
  const queues = new Map();
  const pending = [];
  const timeline = [];
  const blocks = new Map();
  const delays = [];
  const busy = new Set();
  for (const j of jobs) {
    if (!queues.has(j.line)) queues.set(j.line, []);
    queues.get(j.line).push({ ...j, at: j.state === "active" ? j.at : 0, left: j.repeat });
  }
  let now = 0;
  for (let iteration = 0; iteration < 5000; iteration++) {
    // 1. Complete everything due now.
    for (let i = pending.length - 1; i >= 0; i--) {
      const { at, j } = pending[i];
      if (at > now + EPS) continue;
      pending.splice(i, 1);
      for (const out of j.outputs) stocks[out.ticker] = (stocks[out.ticker] || 0) + out.amount;
      busy.delete(j.line);
      timeline.push({ at: now, type: "end", msg: j.line + " · fine " + j.label });
      if (--j.left === 0) queues.get(j.line).shift();
      else j.state = "queued";
    }
    // 2. Start whatever can start.
    let started = false;
    for (const [line, queue] of queues) {
      const j = queue[0];
      if (!j || busy.has(line)) continue;
      if (j.state === "active") {
        busy.add(line);
        pending.push({ at: j.at, j });
        timeline.push({ at: now, type: "active", msg: line + " · già in lavorazione " + j.label });
        started = true;
        continue;
      }
      const missing = j.inputs
        .filter((p) => (stocks[p.ticker] || 0) + 1e-8 < p.amount)
        .map((p) => p.ticker + ": " + money(p.amount - (stocks[p.ticker] || 0)));
      if (missing.length) {
        if (!blocks.has(line)) blocks.set(line, { at: now, line, what: j.label, missing: missing.join(" · ") });
        continue;
      }
      if (blocks.has(line)) {
        delays.push({ ...blocks.get(line), until: now });
        blocks.delete(line);
      }
      for (const p of j.inputs) stocks[p.ticker] = (stocks[p.ticker] || 0) - p.amount;
      busy.add(line);
      pending.push({ at: now + j.duration, j });
      timeline.push({ at: now, type: "start", msg: line + " · avvio " + j.label });
      started = true;
    }
    if (started) continue;
    // 3. Jump to the next completion inside the horizon.
    const next = pending.map((p) => p.at).filter((t) => t > now + EPS && t <= horizon + EPS);
    if (!next.length) break;
    now = Math.min(...next);
  }
  return { stocks, timeline, blocks: [...blocks.values()], delays };
}

function runPlanner() {
  if (!db.jobs.length) return say("Aggiungi almeno una produzione.");
  const r = simulateQueues(db.jobs, db.stocks, Number($("planHours").value));
  const problems = r.blocks.length + r.delays.length;
  $("planSummary").innerHTML = problems
    ? `<strong class="plan-status-bad">Rilevati ${problems} blocchi o ritardi produttivi.</strong>`
    : '<strong class="plan-status-good">Nessun blocco rilevato nelle code simulate.</strong>';
  const alerts = [...r.delays, ...r.blocks].map(
    (b) =>
      `<div class="plan-entry plan-alert"><strong>⚠ ${escapeHTML(b.line)} · fermo dalle +${money(b.at)} h</strong><small>${escapeHTML(b.what)} · Mancano: ${escapeHTML(b.missing)}${b.until !== undefined ? " · ripartita a +" + money(b.until) + " h" : " · ancora bloccata"}</small></div>`,
  );
  const events = r.timeline
    .sort((a, b) => a.at - b.at)
    .map((e) => `<div class="plan-entry ${e.type === "end" ? "plan-good" : ""}"><strong>+${money(e.at)} h</strong> · ${escapeHTML(e.msg)}</div>`);
  const final = Object.entries(r.stocks)
    .sort()
    .map(([t, q]) => escapeHTML(t) + " " + money(q))
    .join(" · ");
  $("planTimeline").innerHTML = [...alerts, ...events, `<div class="plan-entry">Scorte simulate finali: ${final}</div>`].join("");
}

export function initPlanner() {
  $("planRecipeSearch").addEventListener("input", plannerRecipes);
  $("planRecipe").addEventListener("change", () => {
    const r = findRecipe($("planRecipe").value);
    if (r?.hours) $("planDuration").value = hoursAsClock(r.hours);
  });
  $("planCustom").addEventListener("change", () => {
    const custom = $("planCustom").checked;
    $("planCustomFields").hidden = !custom;
    $("planRecipe").disabled = custom;
    $("planRecipeSearch").disabled = custom;
  });
  $("planAddStock").addEventListener("click", addStock);
  $("planStockList").addEventListener("click", (e) => {
    const t = e.target.closest("[data-remove-stock]")?.dataset.removeStock;
    if (!t) return;
    delete db.stocks[t];
    commitPlanner();
  });
  $("planAddJob").addEventListener("click", addJob);
  $("planJobList").addEventListener("click", (e) => {
    const i = e.target.closest("[data-delete-job]")?.dataset.deleteJob;
    if (i === undefined) return;
    db.jobs.splice(Number(i), 1);
    commitPlanner();
  });
  $("planClear").addEventListener("click", clearPlan);
  $("planRun").addEventListener("click", runPlanner);
  on("recipes", plannerRecipes);
  on("profiles", renderBanner);
  on("company", ({ switched } = {}) => {
    renderPlanner();
    if (switched) {
      say("Scorte e produzioni del profilo selezionato.");
      $("planTimeline").replaceChildren();
    }
  });
  plannerRecipes();
  renderPlanner();
}
