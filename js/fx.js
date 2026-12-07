// Cambi: manual exchange rates to one reference currency, used to compare Exchanges
// (each Exchange quotes in its own currency) and for a quick converter.
import { emit } from "./state.js";
import { KEYS } from "./store.js";
import { $, escapeHTML, money, readJSON, writeJSON } from "./util.js";

const CURRENCIES = ["ICA", "AIC", "CIS", "NCC"];
let fx = { base: "ICA", rates: {} }; // rates[C] = value of 1 C in the base currency

const rate = (cur) => (cur === fx.base ? 1 : Number(fx.rates[cur]) > 0 ? Number(fx.rates[cur]) : null);

/** Amount in the reference currency, or null when the rate is unknown. */
export function toBase(value, currency) {
  const r = rate(currency);
  return value === null || value === undefined || r === null ? null : value * r;
}

export const ratesNote = () => "valori in " + fx.base + " con i tuoi tassi";

function save() {
  writeJSON(KEYS.fx, fx);
  emit("fx");
}

function renderRates() {
  $("fxBase").value = fx.base;
  $("fxRates").innerHTML = CURRENCIES.filter((c) => c !== fx.base)
    .map(
      (c) =>
        `<label>1 ${c} =<input type="number" min="0" step="any" data-rate="${c}" value="${escapeHTML(fx.rates[c] ?? "")}" placeholder="? ${fx.base}" /></label>`,
    )
    .join("");
  // Comandi APEX da copiare (stesso formato dei comandi della scheda materiale, gestiti da markets.js).
  const commands = [["FX", "tutti i tassi"], ...CURRENCIES.filter((c) => c !== fx.base).map((c) => [`FXP ${fx.base}/${c}`, `${fx.base} contro ${c}`])];
  $("fxCommands").innerHTML = commands
    .map(([c, what]) => `<button type="button" class="command" data-copy="${escapeHTML(c)}"><code>${escapeHTML(c)}</code><small>${what} · tocca per copiare</small></button>`)
    .join("");
  const missing = CURRENCIES.filter((c) => rate(c) === null);
  $("fxRatesInfo").textContent = missing.length
    ? "Mancano: " + missing.join(", ") + ". Finché manca un tasso, gli Exchange in quella valuta non vengono confrontati."
    : "Tassi completi: la scheda di ogni materiale ordina gli Exchange in " + fx.base + ".";
  convert();
}

function convert() {
  const amount = Number($("fxAmount").value);
  const from = $("fxFrom").value;
  const to = $("fxTo").value;
  const inBase = toBase(amount, from);
  const r = rate(to);
  $("fxResult").textContent =
    !Number.isFinite(amount) || amount < 0
      ? "Inserisci un importo valido."
      : inBase === null || r === null
        ? `Manca il tasso per ${rate(from) === null ? from : to}.`
        : `${money(amount)} ${from} ≈ ${money(inBase / r)} ${to} (senza spread e commissioni).`;
}

export function initFx() {
  const saved = readJSON(KEYS.fx);
  if (CURRENCIES.includes(saved.base)) fx.base = saved.base;
  for (const c of CURRENCIES) if (Number(saved.rates?.[c]) > 0) fx.rates[c] = Number(saved.rates[c]);
  $("fxBase").addEventListener("change", () => {
    // Re-express the known rates in the new reference currency.
    const nb = $("fxBase").value;
    const k = rate(nb);
    const next = {};
    for (const c of CURRENCIES) if (c !== nb && rate(c) !== null && k !== null) next[c] = +(rate(c) / k).toPrecision(6);
    fx = { base: nb, rates: k !== null ? next : {} };
    save();
    renderRates();
  });
  $("fxRates").addEventListener("input", (e) => {
    const c = e.target.dataset.rate;
    if (!c) return;
    const v = Number(e.target.value);
    if (v > 0) fx.rates[c] = v;
    else delete fx.rates[c];
    save();
    const missing = CURRENCIES.filter((x) => rate(x) === null);
    $("fxRatesInfo").textContent = missing.length ? "Mancano: " + missing.join(", ") + "." : "Tassi completi: la scheda di ogni materiale ordina gli Exchange in " + fx.base + ".";
    convert();
  });
  for (const id of ["fxAmount", "fxFrom", "fxTo"]) $(id).addEventListener("input", convert);
  renderRates();
}
