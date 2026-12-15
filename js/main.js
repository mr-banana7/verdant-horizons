// Verdant Horizons — entry point. Each module wires its own section; they talk through
// the events in state.js and the shared stores, never by wrapping each other's functions.
import { loadStore } from "./store.js";
import { initNav, showView } from "./nav.js";
import { initMarkets, restoreCache, autoUpdate } from "./markets.js";
import { initHistory } from "./history.js";
import { initProduction, restoreRecipes } from "./production.js";
import { initBalance } from "./balance.js";
import { initProfiles } from "./profiles.js";
import { initFio } from "./fio.js";
import { initFx } from "./fx.js";
import { initQueues } from "./queues.js";
import { initStructures } from "./structures.js";
import { initShips } from "./ships.js";
import { initWarehouses } from "./warehouses.js";
import { initAlerts } from "./alerts.js";
import { initNotifySettings } from "./notifyView.js";
import { initUpdates } from "./updates.js";
import { initBackground } from "./background.js";
import { initContextHeader } from "./context-header.js";
import { initHomeSettings } from "./home-settings-view.js";

loadStore();
initNav(); // restores saved field values before the sections render
initMarkets();
initHistory();
initProduction();
initBalance();
initProfiles();
initFio();
initFx();
initQueues();
initStructures();
initShips();
initWarehouses();
initAlerts();
initNotifySettings();
initUpdates();
initContextHeader();
initHomeSettings();
showView("dashboardView");

// Last saved prices and recipes appear immediately; fresh ones are fetched if they are old.
restoreRecipes();
restoreCache();
autoUpdate();
initBackground();

// Inside the Android app files are already local: no service worker needed.
const inApp = window.Capacitor?.isNativePlatform?.();
if (!inApp && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost"))
  navigator.serviceWorker.register("./service-worker.js").catch(() => {});
