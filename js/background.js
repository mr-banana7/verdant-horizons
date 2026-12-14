// Android app only: hands settings, armed alerts and the FIO user to the native background check
// (VerdantNativePlugin), and brings back what it found while the app was closed.
import { on } from "./state.js";
import { activeProfile } from "./store.js";
import { settings } from "./notify.js";
import { armedAlerts, markTriggered } from "./alerts.js";
import { applyBackgroundProduction } from "./company-background.js";
import { queueNotificationKeys } from "./queue-notifications.js";

const cap = window.Capacitor;
const native = !!(cap?.isNativePlatform?.() && cap.PluginHeaders?.some((h) => h.name === "VerdantNative"));
const call = (method, options = {}) => cap.nativePromise("VerdantNative", method, options);

let ready = false; // configure only after reading what the last background run found
let timer = null;
let last = { lastRunAt: 0, lastResult: "" };

export const hasBackground = () => native;
export const lastBackgroundRun = () => last;

function config() {
  const s = settings();
  return {
    enabled: s.background > 0 && (s.queues || s.prices),
    intervalMin: s.background,
    username: activeProfile()?.fioUser || "",
    leads: s.leads,
    queues: s.queues,
    prices: s.prices,
    alerts: s.prices ? armedAlerts() : [],
    scheduled: queueNotificationKeys(),
  };
}

export function syncBackground() {
  if (!native || !ready) return;
  clearTimeout(timer);
  timer = setTimeout(() => call("configure", { config: config() }).catch((e) => console.warn("Background non configurato", e)), 300);
}

/** Read the results of the background check (alerts fired, newer queues). */
export async function pullBackground() {
  if (!native) return;
  try {
    const r = await call("getBackground");
    last = { lastRunAt: Number(r.lastRunAt) || 0, lastResult: String(r.lastResult || "") };
    let fired = [];
    try {
      fired = JSON.parse(r.triggered || "[]");
    } catch {}
    if (fired.length) markTriggered(fired);
    const p = activeProfile();
    if (r.production && p?.fioUser && String(r.productionUser).toLowerCase() === p.fioUser.toLowerCase()) {
      try {
        applyBackgroundProduction(JSON.parse(r.production), Number(r.productionAt));
      } catch {}
    }
  } catch (e) {
    console.warn("Dati del background non letti", e);
  }
}

/** Run the background check once now (from Altro › Notifiche). */
export async function runBackgroundNow() {
  if (!native) return;
  await call("runNow");
}

export async function initBackground() {
  if (!native) return;
  await pullBackground();
  ready = true;
  for (const ev of ["notify", "profiles", "alerts", "queue-notifications"]) on(ev, syncBackground);
  syncBackground();
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible") return;
    await pullBackground();
    syncBackground();
  });
}
