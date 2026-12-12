// Mercati: Exchange selection, price download, cross-Exchange comparison, order books, CSV export.
import { getArray, getJSON } from "./api.js";
import { market, emit, on, CURRENCY } from "./state.js";
import { KEYS, db, activeProfile, commitProfiles } from "./store.js";
import { loadRecipes, recipesFor } from "./production.js";
import { resetHistory, loadHistory } from "./history.js";
import { toBase, ratesNote } from "./fx.js";
import { showView, currentView } from "./nav.js";
import {
  $, code, csvCell, dateValue, escapeHTML, fillSelect, money, readableName, readJSON, saveBlob, tickerOf, validNum, writeJSON,
} from "./util.js";

const STATION_FALLBACK = { IC1: "Hortus Station" };
const AUTO_UPDATE_AFTER_MS = 5 * 60 * 1000;
const STALE_AFTER_MS = 60 * 60 * 1000;
let updating = false;
let controller = null; // cancels the running download
let lastError = "";
const orderCache = new Map();
const LIST_LIMIT = 80;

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
    renderMarketList();
    if (currentView() === "materialView") renderSheet();
  } finally {
    emit("market");
  }
}

// ---- Favourites (per profile; without a profile they are kept on the device) ----

function favourites() {
  const p = activeProfile();
  return p ? (Array.isArray(p.watch) ? p.watch : []) : readJSON(KEYS.prefs).favourites || [];
}

function setFavourites(list) {
  const p = activeProfile();
  if (p) {
    p.watch = list;
    commitProfiles();
  } else {
    writeJSON(KEYS.prefs, { ...readJSON(KEYS.prefs), favourites: list });
    renderMarketList();
    renderHomeWatch();
  }
}

// ---- M63: previous UTC day, last locally observed quotes (CXPC is trade history, not bid/ask history) ----

const prevKey = (ticker, ex) => ticker + "." + ex;

const utcDay = t => { const d = new Date(t); return Number.isFinite(d.getTime()) ? d.toISOString().slice(0,10) : ""; };
let quoteDays = {}, deltaDay = "";
export function rememberQuotes(days, rows, at) {
  const day=utcDay(at);
  if (!day) return days;
  const previous=utcDay(new Date(at).getTime()-86400e3);
  const old=days[day];
  if (old && Date.parse(old.at)>Date.parse(at)) return days;
  const quotes={...old?.quotes};
  const seen=new Set();
  for(const r of rows){
    const ticker=tickerOf(r), ex=code(r.ExchangeCode);
    if(!ticker||!ex)continue;
    const key=prevKey(ticker,ex);
    const number=v=>typeof v==="number"||typeof v==="string"&&v.trim()!==""?validNum(v):null;
    quotes[key]=seen.has(key)?{bid:null,ask:null}:{bid:number(r.Bid),ask:number(r.Ask)};
    seen.add(key);
  }
  return {...(days[previous]?{[previous]:days[previous]}:{}),[day]:{at,quotes}};
}
export function dailyDelta(row,side,days,at,now=Date.now()) {
  const day=utcDay(now);
  if (!day || utcDay(at)!==day) return null;
  const oldDay=utcDay(now-86400e3);
  const entry=days?.[oldDay];
  if (!entry || utcDay(entry.at)!==oldDay) return null;
  const old=entry.quotes?.[prevKey(row.ticker,row.exchange)]?.[side];
  const value=row[side];
  if (!Number.isFinite(old)||old<=0||!Number.isFinite(value)||value<=0) return null;
  const pct=(value-old)/old*100;
  return Number.isFinite(pct)?pct:null;
}
function change(row,side) {
  const pct=dailyDelta(row,side,quoteDays,market.downloaded);
  if (pct===null) return '<i class="chg">N/D</i>';
  if (pct===0) return '<i class="chg">= 0%</i>';
  return `<i class="chg ${pct>0?"up":"down"}">${pct>0?"▲":"▼"}${Math.abs(pct)<0.01?"&lt;0,01":money(Math.abs(pct)).replace(/,00$/,"")}%</i>`;
}

function rowHTML(row) {
  return `<button type="button" class="market-row" data-material="${escapeHTML(row.ticker)}"><span class="mr-name"><b>${escapeHTML(row.ticker)}</b><small>${escapeHTML(row.name || "")}</small></span><span class="mr-price"><span>Bid ${money(row.bid)} ${change(row,"bid")}</span><small>Ask ${money(row.ask)} ${change(row,"ask")}</small></span></button>`;
}

/** Materials the company produces, consumes or gives to its workers, read from the FIO snapshot (M2, M5). */
function myMaterials() {
  const snap = activeProfile()?.fioSnapshot;
  const out = new Set();
  for (const b of snap?.bases || []) {
    for (const l of b.lines || [])
      for (const o of l.orders || []) for (const p of [...(o.inputs || []), ...(o.outputs || [])]) out.add(p.ticker);
    // Workers: only what they really use now (FIO UnitsPerInterval above zero).
    for (const t of b.workers?.types || []) for (const n of t.needs || []) if (n.perInterval > 0) out.add(n.ticker);
  }
  return out;
}

/** Mercati: favourites, then "I miei materiali"; every other material is found with the search. */
function renderMarketList() {
  deltaDay=utcDay(Date.now());
  const target = $("marketList");
  if (!market.current.length) {
    target.innerHTML = '<div class="muted-box">' + (market.all.length ? "Nessuna quotazione per questo Exchange." : "Premi «Aggiorna» per scaricare i prezzi.") + "</div>";
    return;
  }
  const q = $("filter").value.trim().toLowerCase();
  const fav = favourites();
  const match = (r) => !q || (r.ticker + " " + r.name).toLowerCase().includes(q);
  const head = (t) => `<div class="list-head">${t}</div>`;
  const favRows = market.current.filter((r) => fav.includes(r.ticker) && match(r));
  let body;
  if (q) {
    // Search: every material of the Exchange, as before.
    const rest = market.current.filter((r) => !fav.includes(r.ticker) && match(r));
    body =
      head(`Risultati (${rest.length})`) +
      (rest.slice(0, LIST_LIMIT).map(rowHTML).join("") || '<div class="hint">Nessun materiale trovato.</div>') +
      (rest.length > LIST_LIMIT ? `<div class="hint">Altri ${rest.length - LIST_LIMIT}: restringi la ricerca.</div>` : "");
  } else if (activeProfile()?.fioSnapshot) {
    const mine = myMaterials();
    const rows = market.current.filter((r) => mine.has(r.ticker) && !fav.includes(r.ticker));
    body =
      head(`I miei materiali · ${escapeHTML(market.loadedMarket)}`) +
      (rows.length ? '<div class="my-material-grid">'+rows.map(rowHTML).join("")+'</div>' : '<div class="hint">Nessun materiale delle tue code è quotato su questo Exchange.</div>') +
      '<div class="hint">Prodotti e consumati dalle tue code FIO e usati dai tuoi lavoratori. Gli altri materiali: usa la ricerca.</div>';
  } else {
    body = '<div class="hint">Importa l\'azienda da FIO in Profili per vedere qui i materiali che produci e consumi. Intanto: preferiti e ricerca.</div>';
  }
  target.innerHTML = (favRows.length ? head("★ Preferiti") + favRows.map(rowHTML).join("") : "") + body + '<div class="hint">Δ Bid/Ask: ultima rilevazione locale del giorno precedente (UTC), non chiusura ufficiale FIO. N/D senza riferimento valido o prezzi aggiornati oggi.</div>';
}

/** Home: favourites with their Bid on the selected Exchange. */
export function renderHomeWatch() {
  const fav = favourites();
  const rows = fav.map((t) => market.current.find((r) => r.ticker === t)).filter(Boolean);
  $("homeWatch").innerHTML = !fav.length
    ? "Aggiungi materiali ai preferiti con ☆ nella loro scheda."
    : rows.length
      ? rows.map(rowHTML).join("")
      : "Prezzi non disponibili su questo Exchange: premi Aggiorna.";
}

// ---- Material sheet ----

/** Open the sheet of a material from anywhere (lists, recipes, queues). */
export function openMaterial(ticker) {
  if (!ticker) return;
  const changed = ticker !== market.chosenMaterial;
  market.chosenMaterial = ticker;
  showView("materialView");
  renderSheet();
  $("historyLoad").disabled = !market.all.length;
  if (changed || !$("historyResults").childElementCount) {
    resetHistory(market.all.length ? "Caricamento storico…" : "Premi Aggiorna per scaricare prezzi e storico.");
    if (market.loadedMarket) loadHistory();
  }
}

function renderSheet() {
  const t = market.chosenMaterial;
  $("materialTicker").textContent = t || "—";
  $("materialName").textContent = readableName(materialName(t));
  const fav = favourites().includes(t);
  $("materialStar").textContent = fav ? "★ Preferito" : "☆ Preferito";
  $("materialStar").setAttribute("aria-pressed", String(fav));
  renderRank();
  renderComparison();
  renderSheetRecipes();
  renderCommands();
}

/** All Exchanges for the material: where to sell (Bid) and buy (Ask), in one currency when rates are set. */
function renderRank() {
  const t = market.chosenMaterial;
  const rows = market.all
    .filter((x) => tickerOf(x) === t)
    .map((x) => {
      const ex = code(x.ExchangeCode);
      const cur = CURRENCY[ex] || "";
      return { ex, cur, bid: validNum(x.Bid), ask: validNum(x.Ask), demand: x.Demand ?? "—", supply: x.Supply ?? "—", bidBase: toBase(validNum(x.Bid), cur), askBase: toBase(validNum(x.Ask), cur) };
    });
  if (!rows.length) {
    $("materialRank").innerHTML = '<div class="muted-box">Nessuna quotazione: premi Aggiorna.</div>';
    return;
  }
  const comparable = rows.every((r) => (r.bid === null || r.bidBase !== null) && (r.ask === null || r.askBase !== null));
  const best = (key, pickMax) => {
    const vals = rows.map((r) => r[key]).filter((v) => v !== null);
    return comparable && vals.length > 1 ? (pickMax ? Math.max(...vals) : Math.min(...vals)) : null;
  };
  const bestBid = best("bidBase", true);
  const bestAsk = best("askBase", false);
  const sorted = comparable ? [...rows].sort((a, b) => (b.bidBase ?? -Infinity) - (a.bidBase ?? -Infinity)) : rows.sort((a, b) => a.ex.localeCompare(b.ex));
  const cell = (v, base, isBest, cur) =>
    `<td class="${isBest ? "best" : ""}">${money(v)} <small>${escapeHTML(cur)}</small>${comparable && base !== null && v !== null ? `<small class="conv">≈ ${money(base)}</small>` : ""}</td>`;
  const body = sorted
    .map(
      (r) =>
        `<tr${r.ex === market.loadedMarket ? ' class="current"' : ""}><td><b>${escapeHTML(r.ex)}</b></td>${cell(r.bid, r.bidBase, r.bidBase !== null && r.bidBase === bestBid, r.cur)}${cell(r.ask, r.askBase, r.askBase !== null && r.askBase === bestAsk, r.cur)}<td>${escapeHTML(r.supply)} / ${escapeHTML(r.demand)}</td></tr>`,
    )
    .join("");
  $("materialRank").innerHTML =
    `<div class="rank-table"><table><thead><tr><th>Exchange</th><th>Vendi · Bid</th><th>Compri · Ask</th><th>Off. / Dom.</th></tr></thead><tbody>${body}</tbody></table></div>` +
    `<p class="micro-note">${comparable ? "Ordinati per Bid convertito: " + escapeHTML(ratesNote()) + ". In evidenza il prezzo migliore." : "Valute diverse: imposta i tassi in Altro › Cambi per sapere dove conviene davvero."}</p>`;
}

function renderSheetRecipes() {
  const t = market.chosenMaterial;
  const { producers, consumers } = recipesFor(t);
  const fmt = (r) =>
    `<div class="mini-recipe"><span>${escapeHTML(r.building)} · ${escapeHTML(r.outputs.map((p) => p.amount + " " + p.ticker).join(" + "))} ← ${escapeHTML(r.inputs.map((p) => p.amount + " " + p.ticker).join(" + ") || "—")}</span><b class="${r.perHour === null ? "" : r.perHour >= 0 ? "pos" : "neg"}">${r.perHour === null ? "—" : money(r.perHour) + "/h"}</b></div>`;
  const part = (title, list) => (list.length ? `<div class="list-head">${title}</div>` + list.slice(0, 3).map(fmt).join("") : "");
  $("materialRecipes").innerHTML =
    (part("Lo producono", producers) + part("Lo usano", consumers) || '<div class="hint">Nessuna ricetta caricata per questo materiale.</div>') +
    (producers.length + consumers.length ? `<button type="button" class="secondary small-button" data-prod-search="${escapeHTML(t)}">Tutte le ricette in Produzione</button>` : "");
}

function renderCommands() {
  const t = market.chosenMaterial;
  const ex = market.loadedMarket || "IC1";
  const cmds = [
    [`CXOB ${t}.${ex}`, "ordini aperti"],
    [`CXPO ${t}.${ex}`, "piazza un ordine"],
    [`CXPC ${t}.${ex}`, "grafico dei prezzi"],
    [`CXM ${t}`, "tutti gli Exchange"],
    [`MAT ${t}`, "scheda del materiale"],
  ];
  $("materialCommands").innerHTML = cmds
    .map(([c, what]) => `<button type="button" class="command" data-copy="${escapeHTML(c)}"><code>${escapeHTML(c)}</code><small>${what} · tocca per copiare</small></button>`)
    .join("");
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

/** Order books (5 best Bid / Ask) per Exchange, loaded when opened. */
function renderComparison() {
  const target = $("comparison");
  const ticker = market.chosenMaterial;
  const exchanges = [...new Set(market.all.filter((x) => tickerOf(x) === ticker).map((x) => code(x.ExchangeCode)))].sort();
  target.innerHTML = exchanges
    .map(
      (ex) =>
        `<details class="book" data-ex="${escapeHTML(ex)}" data-ticker="${escapeHTML(ticker)}"><summary>Ordini su ${escapeHTML(ex)}</summary><div class="bookcontent-holder mini">Caricamento…</div></details>`,
    )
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

// ---- Freshness and cache ----

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "adesso";
  if (min < 60) return min + " min fa";
  if (min < 24 * 60) return Math.floor(min / 60) + " h " + (min % 60) + " min fa";
  return "del " + new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** One line under the Exchange picker: which market, how old the prices are, errors. */
export function renderFreshness() {
  const box = $("freshness");
  const ex = code($("exchange").value);
  let text;
  let kind = "";
  if (updating) text = "Scarico i prezzi da FIO… (tocca ✕ per interrompere)";
  else if (!market.downloaded) text = "Prezzi non ancora scaricati: premi Aggiorna.";
  else {
    const old = Date.now() - new Date(market.downloaded).getTime() > STALE_AFTER_MS;
    text = `${ex} · ${CURRENCY[ex] || "valuta locale"} · prezzi scaricati ${ago(market.downloaded)}`;
    if (old) kind = "stale";
  }
  if (lastError && !updating) {
    const kept = market.downloaded ? " Mostro i prezzi scaricati " + ago(market.downloaded) + "." : "";
    if (lastError === "annullato") text = "Aggiornamento annullato." + kept;
    else {
      text = "Aggiornamento non riuscito (" + lastError + ")." + kept;
      kind = "error";
    }
  }
  box.textContent = text;
  box.className = "freshness " + kind;
}

const exchangeOptions = () => [...$("exchange").options].map((o) => [o.value, o.textContent]);

function saveCache() {
  const keep = ["MaterialTicker", "FullTicker", "ExchangeCode", "Bid", "Ask", "Demand", "Supply", "Timestamp"];
  writeJSON(KEYS.marketCache, {
    savedAt: market.downloaded,
    selected: code($("exchange").value),
    exchanges: exchangeOptions(),
    materials: [...market.materials],
    all: market.all.map((x) => Object.fromEntries(keep.filter((k) => x[k] !== undefined).map((k) => [k, x[k]]))),
    quoteDays,
    previousAt: market.previousAt || "",
    previous: market.previous ? [...market.previous].map(([k, v]) => [k, v.bid]) : [],
  });
}

/** Show the last downloaded prices right away (clearly dated) instead of an empty app. */
export function restoreCache() {
  const c = readJSON(KEYS.marketCache, null);
  if (!c || !Array.isArray(c.all) || !c.all.length || !Array.isArray(c.exchanges) || !dateValue(c.savedAt)) return;
  const all = c.all.filter((x) => x && typeof x === "object" && code(x.ExchangeCode) && tickerOf(x));
  const codes = [...new Set(all.map((x) => code(x.ExchangeCode)))].sort();
  const labels = new Map(c.exchanges.filter((o) => Array.isArray(o) && codes.includes(o[0])).map((o) => [o[0], String(o[1])]));
  // Labels saved by v41 and earlier read "Name · CODE": show the code first.
  const label = (id) => {
    const l = labels.get(id) || id;
    return l.endsWith(" · " + id) ? id + " · " + l.slice(0, -(id.length + 3)) : l;
  };
  fillSelect($("exchange"), codes.map((id) => [id, label(id)]));
  $("exchange").value = codes.includes(c.selected) ? c.selected : codes.includes("IC1") ? "IC1" : codes[0];
  market.all = all;
  market.materials = new Map((Array.isArray(c.materials) ? c.materials : []).filter((m) => Array.isArray(m) && typeof m[1] === "string"));
  market.availableCodes = new Set(codes);
  market.downloaded = dateValue(c.savedAt);
  quoteDays = c.quoteDays && typeof c.quoteDays==="object" ? c.quoteDays : {};
  quoteDays = rememberQuotes(quoteDays,all,market.downloaded);
  if (Array.isArray(c.previous) && c.previous.length) {
    market.previous = new Map(c.previous.filter((e) => Array.isArray(e) && typeof e[0] === "string").map(([k, bid]) => [k, { bid: validNum(bid) }]));
    market.previousAt = dateValue(c.previousAt);
  }
  describe();
  setStatus(`Prezzi salvati ${ago(market.downloaded)}: premi Aggiorna per quelli attuali.`);
  renderFreshness();
}

/** Download fresh prices when the saved ones are missing or older than a few minutes. */
export function autoUpdate() {
  if (updating) return;
  const age = market.downloaded ? Date.now() - new Date(market.downloaded).getTime() : Infinity;
  if (age > AUTO_UPDATE_AFTER_MS && navigator.onLine !== false) update();
}

async function update() {
  const button = $("update");
  // While downloading the button stays usable: it cancels, so it can never get stuck.
  if (updating) {
    controller?.abort();
    return;
  }
  updating = true;
  controller = new AbortController();
  const { signal } = controller;
  lastError = "";
  renderFreshness();
  button.innerHTML = '<span aria-hidden="true">✕</span><span class="sr-only">Annulla</span>';
  button.title = "Annulla il download";
  button.classList.add("busy");
  resetHistory("Aggiornamento dello storico in attesa…");
  $("export").disabled = true;
  setStatus("Verifica elenco mercati e prezzi FIO…");
  try {
    const [prices, mats, stations, registered] = await Promise.allSettled([
      getArray("/exchange/all", { signal, timeout: 30000 }),
      // Names only: they must not hold up the prices.
      getArray("/material/allmaterials", { signal, timeout: 10000 }),
      getArray("/exchange/station", { signal, timeout: 10000 }),
      getArray("/global/comexexchanges", { signal, timeout: 10000 }),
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
    // Code first: the picker in the top bar is narrow.
    fillSelect(select, codes.map((id) => [id, id + " · " + (names.get(id) || STATION_FALLBACK[id] || "Exchange")]));
    orderCache.clear();
    if (market.all.length && market.downloaded) {
      market.previous = new Map(market.all.map((x) => [prevKey(tickerOf(x), code(x.ExchangeCode)), { bid: validNum(x.Bid) }]));
      market.previousAt = market.downloaded;
    }
    market.all = incoming;
    market.materials = materials;
    market.availableCodes = new Set(codes);
    market.downloaded = new Date().toISOString();
    quoteDays = rememberQuotes(quoteDays,incoming,market.downloaded);
    select.value = codes.includes(previous) ? previous : codes.includes("IC1") ? "IC1" : codes[0];
    describe();
    if (!market.loadedMarket) throw Error("impossibile associare le quotazioni al mercato");
    setStatus(
      `Mercato ${market.loadedMarket} verificato: ${market.current.length} prodotti. ${codes.length} Exchange trovati nei prezzi FIO. Caricamento CXPC avviato.` +
        (materials.size ? "" : " Nomi prodotti non disponibili: usa i codici."),
      "success",
    );
    if (market.chosenMaterial && currentView() === "materialView") loadHistory();
    saveCache();
    emit("prices"); // fresh download: price alerts are checked now
    loadRecipes();
  } catch (e) {
    lastError = e.message;
    if (market.all.length) {
      // Keep the previous (consistent, dated) prices rather than emptying the app.
      describe();
      setStatus("Aggiornamento non riuscito: " + e.message + ". Restano i prezzi scaricati " + ago(market.downloaded) + ".", "error");
    } else {
      setStatus("Aggiornamento non riuscito: " + e.message + ". Nessuna esportazione consentita finché i dati non vengono verificati.", "error");
      $("export").disabled = true;
      $("historyLoad").disabled = true;
      Object.assign(market, { loadedMarket: "", current: [] });
      renderMarketList();
      emit("market");
    }
  } finally {
    updating = false;
    controller = null;
    button.innerHTML = '<span aria-hidden="true">↻</span><span class="sr-only">Aggiorna</span>';
    button.title = "Scarica prezzi e ricette FIO";
    button.classList.remove("busy");
    renderFreshness();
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
    renderFreshness();
    if (market.all.length) saveCache();
    if (currentView() === "materialView" && market.loadedMarket) loadHistory();
    if (market.loadedMarket)
      setStatus(`Mercato ${market.loadedMarket} verificato: ${market.current.length} prodotti.`, "success");
  });
  $("filter").addEventListener("input", renderMarketList);
  $("materialStar").addEventListener("click", () => {
    const t = market.chosenMaterial;
    if (!t) return;
    const fav = favourites();
    setFavourites(fav.includes(t) ? fav.filter((x) => x !== t) : [...fav, t].slice(0, 60));
    renderSheet();
  });
  document.addEventListener("click", (e) => {
    const m = e.target.closest("[data-material]");
    if (m) return openMaterial(m.dataset.material);
    const c = e.target.closest("[data-copy]");
    if (c) {
      navigator.clipboard?.writeText(c.dataset.copy).then(
        () => (c.querySelector("small").textContent = "copiato ✓"),
        () => (c.querySelector("small").textContent = "copia non riuscita: selezionalo a mano"),
      );
    }
  });
  on("market", renderHomeWatch);
  on("view",name=>{if((name==="marketsView"||name==="dashboardView")&&deltaDay!==utcDay(Date.now())){renderMarketList();renderHomeWatch();}});
  on("profiles", () => {
    renderMarketList();
    renderHomeWatch();
    if (currentView() === "materialView") renderSheet();
  });
  on("fx", () => {
    if (currentView() === "materialView") renderRank();
  });
  renderFreshness();
  // While the app is open, prices refresh by themselves (autoUpdate waits 5 minutes between downloads).
  setInterval(() => {
    if(deltaDay!==utcDay(Date.now())){renderMarketList();renderHomeWatch();}
    renderFreshness();
    if (document.visibilityState === "visible") autoUpdate();
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") autoUpdate();
  });
}
