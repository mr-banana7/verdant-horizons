// Mercati: Exchange selection, price download, cross-Exchange comparison, order books, CSV export.
import { getArray, getJSON } from "./api.js";
import { market, emit } from "./state.js";
import { loadRecipes } from "./production.js";
import { resetHistory, loadHistory, drawAnalysis } from "./history.js";
import {
  $, code, csvCell, dateValue, escapeHTML, fillSelect, money, readableName, saveBlob, tickerOf, validNum,
} from "./util.js";

const STATION_FALLBACK = { IC1: "Hortus Station" };
const orderCache = new Map();

function setStatus(text, kind = "") {
  $("status").className = kind;
  $("status").textContent = text;
}

const materialName = (t) => market.materials.get(t) || "";

/** Build `market.current` for the selected Exchange, with consistency checks. */
function describe() {
  try {
    const ex = code($("exchange").value);
    market.current = [];
    market.loadedMarket = "";
    if (!ex || !market.availableCodes.has(ex)) {
      $("n").textContent = "Prodotti: —";
      $("export").disabled = true;
      return;
    }
    const rows = market.all
      .filter((x) => code(x.ExchangeCode) === ex)
      .map((x) => ({
        ticker: tickerOf(x),
        name: readableName(materialName(tickerOf(x)) || x.MaterialName || x.Name || ""),
        bid: validNum(x.Bid),
        ask: validNum(x.Ask),
        demand: x.Demand ?? "",
        supply: x.Supply ?? "",
        exchange: code(x.ExchangeCode),
        reported: dateValue(x.Timestamp ?? x.Time ?? x.UpdatedAt ?? x.LastUpdated ?? x.LastUpdate ?? ""),
      }))
      .filter((x) => x.ticker)
      .sort((a, b) => a.ticker.localeCompare(b.ticker));
    if (!rows.length || new Set(rows.map((x) => x.ticker)).size !== rows.length) {
      $("export").disabled = true;
      setStatus("Dati incoerenti o duplicati: esportazione bloccata.", "error");
      return;
    }
    market.current = rows;
    market.loadedMarket = ex;
    $("n").textContent = "Prodotti: " + rows.length;
    const latest = rows.map((x) => x.reported).filter(Boolean).sort().pop();
    $("age").textContent = latest
      ? "Ultimo aggiornamento FIO dichiarato: " + new Date(latest).toLocaleString("it-IT")
      : "Data prezzi FIO: non comunicata";
    $("date").textContent = market.downloaded
      ? "Scaricato: " + new Date(market.downloaded).toLocaleString("it-IT")
      : "Scaricato: —";
    $("export").disabled = false;
    $("historyLoad").disabled = !market.chosenMaterial;
    renderComparison();
    drawAnalysis();
  } finally {
    emit("market");
  }
}

/** Rebuild the material picker from the search filter; keeps the selection if still listed. */
function materialList() {
  const codes = [...new Set(market.all.map(tickerOf).filter(Boolean))].sort();
  const q = $("filter").value.trim().toLowerCase();
  const matching = codes.filter((t) => (t + " " + readableName(materialName(t))).toLowerCase().includes(q));
  const placeholder = market.all.length ? "Seleziona un prodotto" : "Carica i prezzi con Aggiorna";
  const options = [["", placeholder], ...matching.map((t) => [t, t + " · " + readableName(materialName(t) || "Materiale")])];
  market.chosenMaterial = matching.includes(market.chosenMaterial) ? market.chosenMaterial : "";
  fillSelect($("materialPick"), options, market.chosenMaterial);
  $("materialPick").value = market.chosenMaterial;
  for (const id of ["analysisMaterial", "advMaterial"]) {
    fillSelect($(id), options);
    $(id).value = market.chosenMaterial;
  }
  renderComparison();
  drawAnalysis();
}

function chooseMaterial(ticker, { fromAnalysis = false } = {}) {
  market.chosenMaterial = ticker;
  if (fromAnalysis) {
    $("filter").value = "";
    materialList();
  } else {
    for (const id of ["analysisMaterial", "advMaterial"]) $(id).value = ticker;
    renderComparison();
    drawAnalysis();
  }
  $("historyLoad").disabled = !ticker;
}

// ---- Order book (5 best Bid / Ask) ----

function takeOrders(book, side) {
  const keys =
    side === "buy"
      ? ["BuyingOrders", "BuyOrders", "Bids", "buyingOrders", "buyOrders", "bids"]
      : ["SellingOrders", "SellOrders", "Asks", "sellingOrders", "sellOrders", "asks"];
  let list = keys.map((k) => book?.[k]).find(Array.isArray);
  if (!list && Array.isArray(book?.Orders))
    list = book.Orders.filter((o) => String(o.Type ?? o.Side ?? "").toLowerCase().includes(side));
  return (list || [])
    .map((o) => ({
      price: validNum(o.ItemCost ?? o.Price ?? o.price ?? o.UnitPrice),
      quantity: validNum(o.ItemCount ?? o.Amount ?? o.Quantity ?? o.Count ?? o.amount ?? o.quantity ?? o.count),
    }))
    .filter((o) => o.price !== null && o.quantity !== null && o.quantity > 0)
    .sort((a, b) => (side === "buy" ? b.price - a.price : a.price - b.price))
    .slice(0, 5);
}

function orderTable(items) {
  if (!items.length) return '<div class="mini">Nessuna offerta verificabile disponibile.</div>';
  const rows = items
    .map((o) => `<tr><td>${money(o.price)}</td><td>${money(o.quantity)}</td><td>${money(o.price * o.quantity)}</td></tr>`)
    .join("");
  return `<div class="bookcontent"><table><thead><tr><th>Prezzo</th><th>Quantità</th><th>Totale</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

async function loadBook(ex, ticker, target) {
  const key = ticker + "." + ex;
  target.textContent = "Caricamento ordini FIO…";
  try {
    let book = orderCache.get(key);
    if (!book) {
      book = await getJSON("/exchange/" + encodeURIComponent(key));
      if (!book || typeof book !== "object" || Array.isArray(book)) throw Error("formato non riconosciuto");
      orderCache.set(key, book);
    }
    const buy = takeOrders(book, "buy");
    const sell = takeOrders(book, "sell");
    if (!buy.length && !sell.length) throw Error("Nessuna lista di ordini leggibile: non mostro quantità presunte");
    target.innerHTML =
      '<div class="mini"><strong>5 migliori Bid (acquirenti)</strong></div>' +
      orderTable(buy) +
      '<div class="mini book-sell"><strong>5 migliori Ask (venditori)</strong></div>' +
      orderTable(sell) +
      `<small>Snapshot FIO richiesto alle ${new Date().toLocaleTimeString("it-IT")}. Quantità per singola offerta, non volumi già scambiati.</small>`;
  } catch (e) {
    target.textContent = "Ordini non disponibili: " + e.message;
  }
}

/** One card per Exchange for the chosen material. */
function renderComparison() {
  const target = $("comparison");
  const ticker = market.chosenMaterial;
  if (!ticker) {
    target.innerHTML = '<div class="muted-box">Seleziona un prodotto da confrontare.</div>';
    return;
  }
  const records = market.all
    .filter((x) => tickerOf(x) === ticker)
    .sort((a, b) => code(a.ExchangeCode).localeCompare(code(b.ExchangeCode)));
  if (!records.length) {
    target.innerHTML = '<div class="muted-box">Nessuna quotazione per il prodotto.</div>';
    return;
  }
  target.innerHTML = records
    .map((x) => {
      const ex = escapeHTML(code(x.ExchangeCode));
      return `<div class="quote"><strong>${ex}</strong>
<div class="pair"><span>Bid · vendi</span><b>${money(validNum(x.Bid))}</b></div>
<div class="pair"><span>Ask · compri</span><b>${money(validNum(x.Ask))}</b></div>
<div class="pair mini"><span>Domanda aggregata</span><span>${escapeHTML(x.Demand ?? "—")}</span></div>
<div class="pair mini"><span>Offerta aggregata</span><span>${escapeHTML(x.Supply ?? "—")}</span></div>
<div class="mini">Prezzi nella valuta locale · ${ex}</div>
<details class="book" data-ex="${ex}" data-ticker="${escapeHTML(ticker)}"><summary>Migliori ordini (5 + 5)</summary><div class="bookcontent-holder mini">Apri per caricare i prezzi e le quantità dei singoli ordini.</div></details></div>`;
    })
    .join("");
  for (const d of target.querySelectorAll("details.book"))
    d.addEventListener("toggle", () => {
      if (d.open) loadBook(d.dataset.ex, d.dataset.ticker, d.querySelector(".bookcontent-holder"));
    });
}

// ---- Download ----

/** Names for Exchange codes from the station registries (descriptive only). */
function stationNames(codes, ...lists) {
  const names = new Map();
  for (const list of lists) {
    if (list.status !== "fulfilled" || !Array.isArray(list.value)) continue;
    for (const s of list.value) {
      const id = code(s.ComexCode ?? s.ExchangeCode ?? s.Code ?? s.Ticker);
      const name = s.Name ?? s.StationName ?? s.Station ?? "";
      if (codes.includes(id) && name) names.set(id, String(name));
    }
  }
  return names;
}

async function update() {
  const button = $("update");
  resetHistory("Aggiornamento dello storico in attesa…");
  button.disabled = true;
  $("export").disabled = true;
  setStatus("Verifica elenco mercati e prezzi FIO…");
  try {
    const [prices, mats, stations, registered] = await Promise.allSettled([
      getArray("/exchange/all"),
      getArray("/material/allmaterials"),
      getArray("/exchange/station"),
      getArray("/global/comexexchanges"),
    ]);
    if (prices.status !== "fulfilled") throw prices.reason;
    const incoming = prices.value;
    if (!incoming.length) throw Error("FIO non ha restituito quotazioni");
    if (incoming.some((x) => !x || typeof x !== "object" || !code(x.ExchangeCode)))
      throw Error("quotazioni senza codice Exchange: dati rifiutati");
    // Only Exchanges that actually carry prices are offered.
    const codes = [...new Set(incoming.map((x) => code(x.ExchangeCode)))].sort();
    const names = stationNames(codes, stations, registered);
    const materials = new Map();
    if (mats.status === "fulfilled")
      for (const x of mats.value) {
        const t = code(x.Ticker ?? x.MaterialTicker);
        if (t && x.Name) materials.set(t, String(x.Name));
      }
    const select = $("exchange");
    const previous = code(select.value);
    fillSelect(select, codes.map((id) => [id, (names.get(id) || STATION_FALLBACK[id] || "Exchange") + " · " + id]));
    orderCache.clear();
    market.all = incoming;
    market.materials = materials;
    market.availableCodes = new Set(codes);
    market.downloaded = new Date().toISOString();
    materialList();
    select.value = codes.includes(previous) ? previous : codes.includes("IC1") ? "IC1" : codes[0];
    describe();
    if (!market.loadedMarket) throw Error("impossibile associare le quotazioni al mercato");
    setStatus(
      `Mercato ${market.loadedMarket} verificato: ${market.current.length} prodotti. ${codes.length} Exchange trovati nei prezzi FIO. Caricamento CXPC avviato.` +
        (materials.size ? "" : " Nomi prodotti non disponibili: usa i codici."),
      "success",
    );
    if (market.chosenMaterial) loadHistory();
    else $("historyInfo").textContent = "Seleziona un prodotto per caricare lo storico.";
    loadRecipes();
  } catch (e) {
    setStatus(
      "Aggiornamento non riuscito: " + e.message + ". Nessuna esportazione consentita finché i dati non vengono verificati.",
      "error",
    );
    $("export").disabled = true;
    $("historyLoad").disabled = true;
    Object.assign(market, { loadedMarket: "", current: [], all: [], availableCodes: new Set() });
    materialList();
    emit("market");
  } finally {
    button.disabled = false;
  }
}

// ---- CSV ----

function exportCsv() {
  try {
    const ex = code($("exchange").value);
    const { current } = market;
    if (
      !market.loadedMarket ||
      ex !== market.loadedMarket ||
      !current.length ||
      current.some((r) => r.exchange !== ex) ||
      new Set(current.map((r) => r.ticker)).size !== current.length
    )
      throw Error("Exchange o prodotti incoerenti: aggiornare le quotazioni");
    const header = ["MaterialTicker", "MaterialName", "ExchangeCode", "Bid", "Ask", "Demand", "Supply", "DownloadedAt"];
    const rows = current.map((r) =>
      [r.ticker, r.name, r.exchange, r.bid ?? "", r.ask ?? "", r.demand, r.supply, market.downloaded].map(csvCell).join(","),
    );
    const csv = "﻿" + [header.join(","), ...rows].join("\r\n");
    saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `Mercato_${ex}_${new Date().toISOString().slice(0, 10)}.csv`);
    setStatus("CSV esportato per " + ex + ".", "success");
  } catch (e) {
    setStatus("Esportazione non riuscita: " + e.message, "error");
  }
}

export function initMarkets() {
  $("update").addEventListener("click", update);
  $("export").addEventListener("click", exportCsv);
  $("exchange").addEventListener("change", () => {
    resetHistory("Carica lo storico per il nuovo Exchange.");
    describe();
    if (market.loadedMarket)
      setStatus(`Mercato ${market.loadedMarket} verificato: ${market.current.length} prodotti.`, "success");
  });
  $("filter").addEventListener("input", materialList);
  $("materialPick").addEventListener("change", () => {
    chooseMaterial($("materialPick").value);
    resetHistory("Premi Aggiorna per caricare lo storico del nuovo prodotto.");
  });
  for (const id of ["analysisMaterial", "advMaterial"])
    $(id).addEventListener("change", () => {
      const ticker = $(id).value;
      if (!ticker || ticker === market.chosenMaterial) return;
      chooseMaterial(ticker, { fromAnalysis: true });
      resetHistory("Caricamento storico del nuovo prodotto…");
      if (market.loadedMarket) loadHistory();
    });
}
