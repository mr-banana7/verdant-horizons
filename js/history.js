// Analisi (cross-Exchange table + CXPC daily history) and ADV charts.
import { getJSON } from "./api.js";
import { market, on } from "./state.js";
import { $, code, csvCell, dateValue, escapeHTML, formatInt, money, saveBlob, tickerOf, validNum } from "./util.js";

const history = { rows: [], key: "", days: 30, requestId: 0 };
let graphMode = "volume";

/** Forget the loaded history (new Exchange / material / download). */
export function resetHistory(message) {
  history.requestId++;
  history.rows = [];
  history.key = "";
  $("historyCsv").disabled = true;
  $("historyResults").replaceChildren();
  $("historyInfo").textContent = message;
  drawTest();
}

/** Download FIO CXPC daily candles for the chosen material on the selected Exchange. */
export async function loadHistory() {
  const requestId = ++history.requestId;
  const ex = code($("exchange").value);
  const ticker = market.chosenMaterial;
  const button = $("historyLoad");
  const info = $("historyInfo");
  if (!ex || !ticker || !market.all.length) return;
  button.disabled = true;
  $("historyResults").replaceChildren();
  info.textContent = "Caricamento storico " + ticker + "." + ex + "…";
  try {
    const raw = await getJSON("/exchange/cxpc/" + encodeURIComponent(ticker + "." + ex));
    if (requestId !== history.requestId) return;
    const periods = Array.isArray(raw) ? raw : Array.isArray(raw?.Entries) ? raw.Entries : Array.isArray(raw?.Data) ? raw.Data : null;
    if (!periods || !periods.length) throw Error("nessun periodo storico restituito");
    // CXPC daily: DateEpochMs (UTC), Traded = units exchanged, Volume = monetary turnover.
    const rows = periods
      .filter((x) => x && x.Interval === "DAY_ONE")
      .map((x) => {
        const stamp = Number(x.DateEpochMs);
        const traded = validNum(x.Traded);
        const volume = validNum(x.Volume);
        return {
          date: Number.isFinite(stamp) && stamp > 0 ? dateValue(stamp) : "",
          traded,
          volume,
          vwap: traded !== null && traded > 0 && volume !== null ? volume / traded : null,
        };
      })
      .filter((x) => x.date && x.traded !== null && x.traded >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length) throw Error("nessun dato giornaliero DAY_ONE con Traded e DateEpochMs");
    history.rows = rows;
    history.key = ticker + "." + ex;
    $("historyCsv").disabled = false;
    redrawHistory();
  } catch (e) {
    if (requestId === history.requestId)
      info.textContent = "Storico non disponibile: " + e.message + ". Nessun dato stimato viene mostrato.";
  } finally {
    if (requestId === history.requestId) button.disabled = false;
  }
}

/** Summary + per-Exchange table for the chosen material. */
export function drawAnalysis() {
  const metrics = $("analysisMetrics");
  const chart = $("analysisChart");
  if (!market.all.length) {
    metrics.innerHTML = '<div class="muted-box">Nessun dato caricato.</div>';
    chart.innerHTML = "";
    return;
  }
  const records = market.all
    .filter((x) => tickerOf(x) === market.chosenMaterial && market.availableCodes.has(code(x.ExchangeCode)))
    .sort((a, b) => code(a.ExchangeCode).localeCompare(code(b.ExchangeCode)));
  const exchanges = new Set(market.all.map((x) => code(x.ExchangeCode))).size;
  const tile = (label, value) => `<div class="quote"><div class="mini">${label}</div><strong>${value}</strong></div>`;
  metrics.innerHTML =
    tile("Exchange rilevati", exchanges) +
    tile("Prodotti nel mercato scelto", market.current.length) +
    tile("Quotazioni del materiale scelto", records.length);
  if (!records.length) {
    chart.innerHTML = '<div class="muted-box">Seleziona un materiale.</div>';
    return;
  }
  const rows = records
    .map(
      (r) =>
        `<tr><td>${escapeHTML(code(r.ExchangeCode))}</td><td>${money(validNum(r.Bid))}</td><td>${money(validNum(r.Ask))}</td><td>${escapeHTML(r.Demand ?? "—")}</td><td>${escapeHTML(r.Supply ?? "—")}</td></tr>`,
    )
    .join("");
  chart.innerHTML = `<table><thead><tr><th>Exchange</th><th>Bid</th><th>Ask</th><th>Domanda</th><th>Offerta</th></tr></thead><tbody>${rows}</tbody></table><small class="warning">Valute locali diverse: i numeri non rappresentano profitti tra mercati.</small>`;
}

const shownRows = () => history.rows.slice(-history.days);

function redrawHistory() {
  if (!history.rows.length) return;
  const pickLabel = $("materialPick").selectedOptions[0]?.textContent || history.key.split(".")[0];
  $("historyHeading").textContent = "Storico · " + history.key + " · " + pickLabel;
  const shown = shownRows();
  const newestFirst = [...shown].reverse();
  const max = Math.max(1, ...shown.map((x) => x.traded));
  const units = shown.reduce((a, x) => a + x.traded, 0);
  $("historyInfo").textContent = `${shown.length} periodi giornalieri visualizzati, ${formatInt(units)} unità realmente scambiate. In alto trovi il giorno più recente disponibile (non necessariamente oggi).`;
  const bars = newestFirst
    .map(
      (x) =>
        `<div class="graphrow"><span>${escapeHTML(x.date.slice(5, 10))}</span><div class="chartbar"><div style="width:${Math.min(100, (100 * x.traded) / max)}%"></div></div><span>${formatInt(x.traded)}</span></div>`,
    )
    .join("");
  const table = newestFirst
    .map((x) => `<tr><td>${escapeHTML(x.date.slice(0, 10))}</td><td>${formatInt(x.traded)}</td><td>${money(x.volume)}</td><td>${money(x.vwap)}</td></tr>`)
    .join("");
  $("historyResults").innerHTML =
    `<div class="mini history-caption"><strong>Unità scambiate · ${escapeHTML(history.key)} · dal più recente</strong></div>${bars}` +
    `<div class="scroll"><table><thead><tr><th>Giorno UTC</th><th>Unità</th><th>Valore scambi</th><th>Prezzo medio ponderato</th></tr></thead><tbody>${table}</tbody></table></div>`;
  drawTest();
}

function exportHistoryCsv() {
  if (!history.rows.length) return;
  const [ticker, ex] = history.key.split(".");
  const lines = [...shownRows()]
    .reverse()
    .map((r) => [r.date.slice(0, 10), ticker, ex, r.traded, r.volume ?? "", r.vwap ?? ""].map(csvCell).join(","));
  const csv = ["DateUTC,MaterialTicker,ExchangeCode,TradedUnits,TradeValue,VWAP", ...lines].join("\r\n");
  saveBlob(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), "Storico_" + history.key.replace(".", "_") + ".csv");
}

// ---- ADV: SVG charts ----

const GRAPH = {
  volume: { key: "traded", kind: "area", text: "area delle unità scambiate" },
  price: { key: "vwap", kind: "line", text: "linea del prezzo medio ponderato" },
  value: { key: "volume", kind: "columns", text: "colonne verticali del valore degli scambi" },
};

function graphSvg(rows, key, kind) {
  const points = rows.map((r, i) => ({ i, v: r[key], date: r.date })).filter((p) => Number.isFinite(p.v));
  if (points.length < 2) return '<p class="muted">Non ci sono abbastanza dati verificabili per il grafico.</p>';
  const W = 700, H = 300, L = 63, R = 20, T = 22, B = 48;
  const values = points.map((p) => p.v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lo = kind === "columns" ? 0 : Math.max(0, min - (max - min) * 0.15);
  const hi = max + (max - min || 1) * 0.15;
  const x = (i) => L + ((W - L - R) * i) / Math.max(1, rows.length - 1);
  const y = (v) => T + ((H - T - B) * (hi - v)) / (hi - lo);
  const coords = points.map((p) => [x(p.i), y(p.v)]);
  const path = coords.map((p, i) => (i ? "L" : "M") + p[0].toFixed(2) + " " + p[1].toFixed(2)).join(" ");
  const tip = (p, value) => `<title>${escapeHTML(p.date.slice(0, 10))}: ${escapeHTML(value)}</title>`;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const v = lo + (hi - lo) * (1 - t);
      const yy = T + (H - T - B) * t;
      return `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" stroke="#365265"/><text x="${L - 8}" y="${yy + 4}" fill="#bad0df" font-size="12" text-anchor="end">${escapeHTML(formatInt(v))}</text>`;
    })
    .join("");
  const labels = [0, Math.floor((rows.length - 1) / 2), rows.length - 1]
    .map((i) => `<text x="${x(i)}" y="${H - 15}" text-anchor="middle" font-size="13" fill="#bad0df">${escapeHTML(rows[i].date.slice(5, 10))}</text>`)
    .join("");

  let body = "";
  if (kind === "columns") {
    const slot = (W - L - R) / Math.max(1, rows.length);
    const bw = Math.max(1, Math.min(34, slot * 0.75));
    body = coords
      .map((p, i) => {
        const height = Math.max(0, y(0) - p[1]);
        return `<rect x="${(p[0] - bw / 2).toFixed(2)}" y="${p[1].toFixed(2)}" width="${bw.toFixed(2)}" height="${height.toFixed(2)}" rx="2" fill="#3ca9c9">${tip(points[i], formatInt(points[i].v))}</rect>`;
      })
      .join("");
  } else {
    if (kind === "area")
      body += `<path d="${path} L${coords[coords.length - 1][0]} ${H - B} L${coords[0][0]} ${H - B} Z" fill="#3ca9c9" fill-opacity=".22"/>`;
    body += `<path d="${path}" fill="none" stroke="#3ca9c9" stroke-width="3"/>`;
    body += coords.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#79d5ee">${tip(points[i], String(points[i].v))}</circle>`).join("");
  }
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafico ${escapeHTML(kind)} di ${escapeHTML(key)}">${grid}${labels}${body}</svg>`;
}

function drawTest() {
  const target = $("testGraph");
  if (!history.rows.length) {
    target.innerHTML = '<p class="muted">Nessuno storico ancora caricato.</p>';
    return;
  }
  const rows = history.rows.slice(-(Number($("advDays").value) || 7));
  const g = GRAPH[graphMode];
  const usable = rows.filter((r) => Number.isFinite(r[g.key])).length;
  $("testMeta").textContent = `${history.key} · ${usable} periodi giornalieri · ${g.text} · dal più vecchio al più recente sull’asse orizzontale`;
  target.innerHTML = graphSvg(rows, g.key, g.kind);
}

/** Toggle the active button of a segmented control. */
function activate(buttons, active) {
  for (const b of buttons) {
    b.classList.toggle("active", b === active);
    b.classList.toggle("secondary", b !== active);
  }
}

export function initHistory() {
  $("historyLoad").addEventListener("click", loadHistory);
  $("historyCsv").addEventListener("click", exportHistoryCsv);
  const periods = document.querySelectorAll("#historyPeriods button");
  for (const b of periods)
    b.addEventListener("click", () => {
      history.days = Number(b.dataset.days);
      activate(periods, b);
      redrawHistory();
    });
  const modes = document.querySelectorAll("[data-graph]");
  for (const b of modes)
    b.addEventListener("click", () => {
      graphMode = b.dataset.graph;
      activate(modes, b);
      drawTest();
    });
  $("advDays").addEventListener("change", drawTest);
  on("view", (name) => {
    if (name === "testView") drawTest();
  });
}
