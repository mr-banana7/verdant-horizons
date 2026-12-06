// Verdant Horizons — entry point. Each module wires its own section; they talk through
// the events in state.js and the shared stores, never by wrapping each other's functions.
import { loadStore } from "./store.js";
import { initNav, showView } from "./nav.js";
import { initMarkets } from "./markets.js";
import { initHistory } from "./history.js";
import { initProduction } from "./production.js";
import { initPlanner } from "./planner.js";
import { initBalance } from "./balance.js";
import { initProfiles } from "./profiles.js";
import { initFio } from "./fio.js";
import { initFx } from "./fx.js";

loadStore();
initNav(); // restores saved field values before the sections render
initMarkets();
initHistory();
initProduction();
initPlanner();
initBalance();
initProfiles();
initFio();
initFx();
showView("marketsView");

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost"))
  navigator.serviceWorker.register("./service-worker.js").catch(() => {});
