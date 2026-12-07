// Shared in-memory state and a tiny event bus.
// Modules publish changes with emit() instead of wrapping each other's functions.

/** Public market data from FIO, for the selected Exchange. */
export const market = {
  all: [], // raw /exchange/all records, every Exchange
  materials: new Map(), // ticker -> material name
  availableCodes: new Set(), // Exchange codes present in prices
  current: [], // normalised rows of the selected Exchange
  loadedMarket: "", // Exchange whose rows are in `current`
  chosenMaterial: "", // ticker selected in Mercati / Analisi / ADV
  downloaded: "", // ISO time of the last request
};

/** FIO production recipes. */
export const recipes = { list: [], error: "" };

/** Exchange code -> currency. */
export const CURRENCY = { IC1: "ICA", AI1: "AIC", CI1: "CIS", CI2: "CIS", NC1: "NCC", NC2: "NCC" };

/** Bid/Ask of a ticker in the selected Exchange, or null. */
export function price(ticker, side) {
  const row = market.current.find((p) => p.ticker === ticker);
  return row ? row[side] : null;
}

// Events:
//   market    selected Exchange rows changed (or were cleared)
//   recipes   FIO recipes loaded
//   profiles  profile list or active profile changed
//   company   the active company changed (profile switched or backup restored)
//   view      a section was shown (name)
const handlers = new Map();
export function on(name, fn) {
  if (!handlers.has(name)) handlers.set(name, []);
  handlers.get(name).push(fn);
}
export function emit(name, ...args) {
  for (const fn of handlers.get(name) || []) fn(...args);
}
