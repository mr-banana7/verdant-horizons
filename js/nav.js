// Navigation: bottom tab bar, sub-pages with a back button, saved preferences, app refresh.
import { emit } from "./state.js";
import { KEYS } from "./store.js";
import { $, readJSON, writeJSON } from "./util.js";

// Field values remembered between visits (never product selections).
const PREF_IDS = ["prodCount", "prodEfficiency", "prodCycles", "prodFee", "prodSort", "advDays", "fxFrom", "fxTo", "fxAmount"];

let current = "";
let previous = "";

/**
 * Show one section. Sections are the elements with [data-title]; [data-tab] says which tab
 * stays highlighted, [data-back] which section the back button returns to.
 */
export function showView(id) {
  const view = $(id);
  if (!view) return;
  if (id !== current) previous = current;
  current = id;
  for (const v of document.querySelectorAll("[data-title]")) v.classList.toggle("none", v !== view);
  for (const b of document.querySelectorAll(".tabbar [data-nav]")) {
    if (b.dataset.nav === view.dataset.tab) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  $("vhActiveSection").textContent = view.dataset.title;
  $("viewBack").hidden = !view.dataset.back;
  // Download details and CSV are only useful in Mercati.
  $("vhMarketToolbar").classList.toggle("none", !("toolbar" in view.dataset));
  window.scrollTo({ top: 0, behavior: "instant" });
  emit("view", id);
}

export const currentView = () => current;

function goBack() {
  const view = $(current);
  // The material sheet returns where it was opened from (Home, Produzione, Code…).
  const target = current === "materialView" && previous && previous !== "materialView" ? previous : view?.dataset.back;
  if (target) showView(target);
}

function restorePrefs() {
  const saved = readJSON(KEYS.prefs);
  for (const id of PREF_IDS) {
    const value = saved[id];
    const el = $(id);
    if (!el || typeof value !== "string" || value.length >= 80) continue;
    if (el.tagName !== "SELECT" || [...el.options].some((o) => o.value === value)) el.value = value;
  }
}

function savePrefs() {
  writeJSON(KEYS.prefs, { ...readJSON(KEYS.prefs), ...Object.fromEntries(PREF_IDS.map((id) => [id, $(id).value])) });
}

/** Drop cached app files, ask the service worker for a new version, then reload. */
async function refreshApp() {
  const button = $("vhRefreshApp");
  button.disabled = true;
  try {
    if ("caches" in window) for (const k of await caches.keys()) if (k.startsWith("verdant-")) await caches.delete(k);
    await (await navigator.serviceWorker?.getRegistration())?.update();
  } catch (err) {
    console.warn("Aggiornamento cache non completo", err);
  }
  const url = new URL(location.href);
  url.searchParams.set("r", Date.now().toString());
  location.replace(url.href);
}

export function initNav() {
  // One listener for every [data-nav] button, including those rendered later.
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-nav]");
    if (b) showView(b.dataset.nav);
  });
  $("viewBack").addEventListener("click", goBack);
  $("vhRefreshApp").addEventListener("click", refreshApp);
  restorePrefs();
  for (const id of PREF_IDS) $(id).addEventListener("change", savePrefs);
}
