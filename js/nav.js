// Navigation drawer, sections, saved preferences and app refresh.
import { emit } from "./state.js";
import { KEYS } from "./store.js";
import { $, readJSON, writeJSON } from "./util.js";

// Field values remembered between visits (never product selections).
const PREF_IDS = ["prodCount", "prodEfficiency", "prodCycles", "prodFee", "prodSort", "advDays", "fxFrom", "fxTo", "fxAmount", "fxRate"];

function openNav(open) {
  const drawer = $("navDrawer");
  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  $("navShade").hidden = !open;
  $("menuToggle").setAttribute("aria-expanded", String(open));
  (open ? $("menuClose") : $("menuToggle")).focus();
}

/** Show one section (e.g. "plannerView"); sections are the elements with [data-title]. */
export function showView(id) {
  for (const view of document.querySelectorAll("[data-title]")) view.classList.toggle("none", view.id !== id);
  for (const b of document.querySelectorAll("[data-nav]")) {
    if (b.dataset.nav === id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  const view = $(id);
  $("vhActiveSection").textContent = view.dataset.title;
  // The Exchange toolbar is only shown where prices matter.
  $("vhMarketToolbar").classList.toggle("none", !("toolbar" in view.dataset));
  emit("view", id);
}

function restorePrefs() {
  const saved = readJSON(KEYS.prefs);
  for (const id of PREF_IDS) {
    const value = saved[id];
    const el = $(id);
    if (typeof value !== "string" || value.length >= 80) continue;
    if (el.tagName !== "SELECT" || [...el.options].some((o) => o.value === value)) el.value = value;
  }
}

function savePrefs() {
  writeJSON(KEYS.prefs, Object.fromEntries(PREF_IDS.map((id) => [id, $(id).value])));
}

/** Drop cached app files, ask the service worker for a new version, then reload. */
async function refreshApp() {
  const button = $("vhRefreshApp");
  button.disabled = true;
  button.textContent = "Aggiornamento…";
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
  $("menuToggle").addEventListener("click", () => openNav(true));
  $("menuClose").addEventListener("click", () => openNav(false));
  $("navShade").addEventListener("click", () => openNav(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("navDrawer").classList.contains("open")) openNav(false);
  });
  for (const b of document.querySelectorAll("[data-nav]"))
    b.addEventListener("click", () => {
      showView(b.dataset.nav);
      openNav(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  $("vhRefreshApp").addEventListener("click", refreshApp);
  restorePrefs();
  for (const id of PREF_IDS) $(id).addEventListener("change", savePrefs);
}
