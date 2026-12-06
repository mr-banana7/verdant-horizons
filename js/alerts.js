// Price alerts: "tell me when BEA Bid on CI1 reaches 100". Checked at every fresh download of
// prices (the app refreshes them every few minutes while it is open).
import { market, on, emit } from "./state.js";
import { KEYS } from "./store.js";
import { GROUP, settings, showNow } from "./notify.js";
import { $, code, escapeHTML, isTicker, money, readJSON, tickerOf, validNum, writeJSON } from "./util.js";

const MAX_ALERTS = 100;
let alerts = [];

const SIDES = {
  bid: { label: "Bid", op: ">=", text: "sale a" },
  ask: { label: "Ask", op: "<=", text: "scende a" },
};

function save() {
  writeJSON(KEYS.alerts, { list: alerts });
  emit("alerts");
}

/** Alerts still waiting to fire (sent to the background check). */
export const armedAlerts = () => alerts.filter((a) => !a.triggeredAt).map(({ id, ticker, ex, side, price }) => ({ id, ticker, ex, side, price }));

/** Alerts fired by the background check while the app was closed: [{id, value, at}]. */
export function markTriggered(list) {
  let changed = false;
  for (const t of list) {
    const a = alerts.find((x) => x.id === Number(t.id));
    if (!a || a.triggeredAt) continue;
    a.triggeredAt = new Date(Number(t.at) || Date.now()).toISOString();
    a.value = validNum(t.value);
    changed = true;
  }
  if (!changed) return;
  save();
  render();
}

function load() {
  const raw = readJSON(KEYS.alerts).list;
  alerts = (Array.isArray(raw) ? raw : [])
    .filter((a) => a && isTicker(a.ticker) && /^[A-Z0-9]{2,4}$/.test(a.ex) && SIDES[a.side] && Number(a.price) > 0)
    .slice(0, MAX_ALERTS)
    .map((a) => ({
      id: Number.isInteger(a.id) ? a.id : Date.now(),
      ticker: a.ticker,
      ex: a.ex,
      side: a.side,
      price: Number(a.price),
      triggeredAt: typeof a.triggeredAt === "string" ? a.triggeredAt : "",
      value: validNum(a.value),
    }));
}

const quote = (a) => {
  const row = market.all.find((x) => tickerOf(x) === a.ticker && code(x.ExchangeCode) === a.ex);
  return row ? validNum(a.side === "bid" ? row.Bid : row.Ask) : null;
};

const describe = (a) => `${a.ticker} · ${SIDES[a.side].label} ${SIDES[a.side].op === ">=" ? "≥" : "≤"} ${money(a.price)} su ${a.ex}`;

/** Check every armed alert against the prices just downloaded. */
export function evaluate() {
  const fired = [];
  for (const a of alerts) {
    if (a.triggeredAt) continue;
    const v = quote(a);
    if (v === null) continue;
    if (a.side === "bid" ? v >= a.price : v <= a.price) {
      a.triggeredAt = new Date().toISOString();
      a.value = v;
      fired.push(a);
    }
  }
  if (!fired.length) return;
  save();
  if (settings().prices)
    fired.forEach((a, i) =>
      showNow(`Alert prezzo: ${a.ticker} su ${a.ex}`, `${SIDES[a.side].label} ${SIDES[a.side].text} ${money(a.value)} (soglia ${money(a.price)}).`, GROUP.prices + ((a.id + i) % 999)),
    );
  render();
}

// ---- Material sheet ----

function renderSheet() {
  const t = market.chosenMaterial;
  const mine = alerts.filter((a) => a.ticker === t);
  $("alertList").innerHTML = mine.length
    ? mine
        .map(
          (a) =>
            `<div class="alert-item ${a.triggeredAt ? "fired" : ""}"><span>${escapeHTML(describe(a))}<small>${
              a.triggeredAt ? "Scattato " + new Date(a.triggeredAt).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " a " + money(a.value) : "Attivo"
            }</small></span>${a.triggeredAt ? `<button type="button" class="secondary small-button" data-alert-rearm="${a.id}">Riattiva</button>` : ""}<button type="button" class="secondary small-button" data-alert-remove="${a.id}">Elimina</button></div>`,
        )
        .join("")
    : '<div class="hint">Nessun alert per questo materiale.</div>';
  const current = market.current.find((r) => r.ticker === t);
  const side = $("alertSide").value;
  $("alertPrice").placeholder = current ? "ora " + money(side === "bid" ? current.bid : current.ask) : "prezzo";
  $("alertExchange").textContent = "su " + (market.loadedMarket || "—");
}

// ---- Home ----

function renderHome() {
  const fired = alerts.filter((a) => a.triggeredAt).sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
  const armed = alerts.length - fired.length;
  $("homeAlerts").innerHTML =
    fired
      .slice(0, 5)
      .map(
        (a) =>
          `<button type="button" class="market-row alert-row" data-material="${escapeHTML(a.ticker)}"><span class="mr-name"><b>${escapeHTML(a.ticker)} · ${escapeHTML(a.ex)}</b><small>${escapeHTML(SIDES[a.side].label + " " + SIDES[a.side].text + " " + money(a.value))}</small></span><span class="mr-price"><span>soglia ${money(a.price)}</span><small>${new Date(a.triggeredAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</small></span></button>`,
      )
      .join("") +
    `<div class="hint">${armed ? armed + (armed === 1 ? " alert attivo" : " alert attivi") + "." : fired.length ? "" : "Nessun alert: impostali dalla scheda di un materiale."}</div>`;
}

export function render() {
  renderHome();
  if (market.chosenMaterial) renderSheet();
}

function add() {
  const t = market.chosenMaterial;
  const price = Number(String($("alertPrice").value).replace(",", "."));
  const ex = market.loadedMarket;
  if (!t || !ex) return alert("Scarica prima i prezzi con Aggiorna.");
  if (!(price > 0)) return alert("Inserisci un prezzo valido.");
  if (alerts.length >= MAX_ALERTS) return alert("Hai già " + MAX_ALERTS + " alert: eliminane qualcuno.");
  alerts.push({ id: Date.now() % 1e9, ticker: t, ex, side: $("alertSide").value, price, triggeredAt: "", value: null });
  $("alertPrice").value = "";
  save();
  evaluate(); // already true? it fires right away
  render();
}

export function initAlerts() {
  load();
  $("alertAdd").addEventListener("click", add);
  $("alertSide").addEventListener("change", renderSheet);
  document.addEventListener("click", (e) => {
    const rm = e.target.closest("[data-alert-remove]");
    const re = e.target.closest("[data-alert-rearm]");
    if (!rm && !re) return;
    const id = Number((rm || re).dataset.alertRemove ?? (rm || re).dataset.alertRearm);
    if (rm) alerts = alerts.filter((a) => a.id !== id);
    else {
      const a = alerts.find((x) => x.id === id);
      if (a) Object.assign(a, { triggeredAt: "", value: null });
    }
    save();
    render();
  });
  on("prices", evaluate);
  on("market", render);
  on("view", (name) => {
    if (name === "materialView") renderSheet();
    if (name === "dashboardView") renderHome();
  });
  render();
}
