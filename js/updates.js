// "Aggiorna app". In the Android app: asks GitHub for the latest release and, if newer, offers the
// APK (Android always asks the user to confirm the install). In the browser: reloads the site.
import { APP_VERSION } from "./version.js";
import { KEYS } from "./store.js";
import { $, readJSON, writeJSON } from "./util.js";

const REPO = "mr-banana7/verdant-horizons";
const APK_URL = `https://github.com/${REPO}/releases/latest/download/verdant-horizons.apk`;
const CHECK_EVERY_MS = 3600e3; // automatic check; the button in Altro checks right away
const native = !!window.Capacitor?.isNativePlatform?.();

let latest = null; // newest version found on GitHub

/** Latest published version, from the release title "Verdant Horizons v43". */
async function fetchLatest() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!r.ok) throw Error("HTTP " + r.status);
    const release = await r.json();
    const v = Number(String(release.name || "").match(/v(\d+)/)?.[1]);
    if (!Number.isInteger(v)) throw Error("versione non indicata nella release");
    return v;
  } finally {
    clearTimeout(timer);
  }
}

function render(message = "") {
  const newer = latest !== null && latest > APP_VERSION;
  $("updateBanner").hidden = !(native && newer);
  $("updateBannerText").textContent = newer ? `È disponibile la versione ${latest} (hai la ${APP_VERSION}).` : "";
  $("appVersion").textContent = `Verdant Horizons · v${APP_VERSION}`;
  $("updateTitle").textContent = native ? (newer ? "Scarica l'aggiornamento" : "Controlla aggiornamenti") : "Aggiorna app";
  $("updateStatus").textContent =
    message ||
    (native
      ? newer
        ? `Versione ${latest} disponibile: tocca per scaricarla.`
        : latest !== null
          ? `Hai l'ultima versione (${APP_VERSION}).`
          : `Versione installata: ${APP_VERSION}.`
      : "Ricarica l'ultima versione del sito.");
}

function checkedRecently() {
  return Date.now() - new Date(readJSON(KEYS.updates).checkedAt || 0).getTime() < CHECK_EVERY_MS;
}

async function check({ manual = false } = {}) {
  if (manual) render("Controllo gli aggiornamenti…");
  try {
    latest = await fetchLatest();
    writeJSON(KEYS.updates, { checkedAt: new Date().toISOString(), latest });
    render();
  } catch (e) {
    render(manual ? "Controllo non riuscito (" + e.message + "). Riprova più tardi." : "");
  }
}

/** Opens the APK in the phone's browser: Android downloads it and asks to install. */
function download() {
  location.href = APK_URL;
}

/** Browser: drop cached files and reload the site. */
async function reloadSite() {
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

export function initUpdates() {
  const saved = readJSON(KEYS.updates);
  if (Number.isInteger(saved.latest)) latest = saved.latest;
  $("updateDownload").addEventListener("click", download);
  $("vhRefreshApp").addEventListener("click", async () => {
    if (!native) return reloadSite();
    if (latest !== null && latest > APP_VERSION) return download();
    await check({ manual: true });
    if (latest !== null && latest > APP_VERSION) download();
  });
  render();
  if (!native) return;
  if (!checkedRecently()) check();
  // Also when coming back to the app after a while.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !checkedRecently()) check();
  });
}
