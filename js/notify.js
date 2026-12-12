// Notifications: one API for the browser and the Android app.
// In the APK (Capacitor) notifications are scheduled natively through the LocalNotifications
// plugin and arrive with the app closed. In a browser they can only fire while the page is open.
import { emit } from "./state.js";
import { KEYS } from "./store.js";
import { readJSON, writeJSON } from "./util.js";

const cap = window.Capacitor;
const native = !!(cap?.isNativePlatform?.() && cap.PluginHeaders?.some((h) => h.name === "LocalNotifications"));
const call = (method, options = {}) => cap.nativePromise("LocalNotifications", method, options);
const timers = new Map(); // browser: group -> timeout ids

export const GROUP = { queues: 1000, ships: 2000, prices: 3000 };
export const isNative = () => native;

export const LEADS = [1440, 120, 60, 0]; // M67: older valid leads remain custom
// M29: the user can also type a lead time by hand: a whole number of minutes, up to 7 days; at most 10 in all.
export const MAX_LEAD = 10080;
export const MAX_LEADS = 10;
const validLead = (m) => Number.isInteger(m) && m >= 0 && m <= MAX_LEAD;
const defaults = { queues: true, leads: [15], ships: true, prices: true, background: 60 };

export function settings() {
  const raw=readJSON(KEYS.notify);
  const s = { ...defaults, ...raw };
  // v40–v42 stored a single "lead"; do not let the default array mask it.
  s.leads=Array.isArray(raw.leads)?raw.leads:validLead(raw.lead)?[raw.lead]:defaults.leads;
  s.leads = [...new Set(s.leads.filter(m=>typeof m==="number"||typeof m==="string"&&m.trim()!=="").map(Number).filter(validLead))].sort((a, b) => b - a).slice(0, MAX_LEADS);
  if (![0, 15, 30, 60, 120, 360].includes(Number(s.background))) s.background = defaults.background;
  return s;
}

export function saveSettings(next) {
  writeJSON(KEYS.notify, { ...settings(), ...next });
  emit("notify");
}

/** "granted" | "denied" | "prompt" | "unsupported" */
export async function permission() {
  try {
    if (native) return (await call("checkPermissions")).display || "prompt";
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission === "default" ? "prompt" : Notification.permission;
  } catch {
    return "unsupported";
  }
}

export async function askPermission() {
  try {
    if (native) return (await call("requestPermissions")).display;
    if (!("Notification" in window)) return "unsupported";
    const r = await Notification.requestPermission();
    return r === "default" ? "prompt" : r;
  } catch {
    return "unsupported";
  } finally {
    emit("notify");
  }
}

/** Android 12+: exact alarms need the "Alarms & reminders" permission. "granted" | "denied" | "na" */
export async function exactStatus() {
  if (!native) return "na";
  try {
    return (await call("checkExactNotificationSetting")).exact_alarm || "na";
  } catch {
    return "na";
  }
}

/** Opens Android's "Alarms & reminders" screen for this app. */
export async function askExact() {
  try {
    await call("changeExactNotificationSetting");
  } catch (e) {
    console.warn("Impostazione allarmi esatti non disponibile", e);
  }
  emit("notify");
}

async function browserShow(title, body, tag) {
  const options = { body, tag, icon: "./icon-192.png" };
  // Android Chrome only shows notifications through a service worker.
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
  if (reg) return reg.showNotification(title, options);
  return new Notification(title, options);
}

/** Show a notification now (e.g. a price alert). */
export async function showNow(title, body, id) {
  if ((await permission()) !== "granted") return false;
  try {
    if (native) await call("schedule", { notifications: [{ id, title, body, isExactNotification: false }] });
    else await browserShow(title, body, "vh-" + id);
    return true;
  } catch (e) {
    console.warn("Notifica non mostrata", e);
    return false;
  }
}

/**
 * Replace the scheduled notifications of a group with `events` ([{at, title, body}]).
 * Ids are group + index, so a group can hold up to 999 notifications.
 */
export async function scheduleGroup(group, events) {
  const now = Date.now();
  const future = events.filter((e) => e.at > now + 5000).slice(0, 999);
  if (native) {
    try {
      const pending = (await call("getPending")).notifications || [];
      const old = pending.filter((n) => n.id >= group && n.id < group + 1000).map((n) => ({ id: n.id }));
      if (old.length) await call("cancel", { notifications: old });
      // Asking for exact timing without the permission would open Android's settings at every
      // reschedule: exact only when granted, otherwise Android may deliver a few minutes late.
      const exact = (await exactStatus()) === "granted";
      if (future.length && (await permission()) === "granted")
        await call("schedule", {
          notifications: future.map((e, i) => ({
            id: group + i,
            title: e.title,
            body: e.body,
            isExactNotification: exact,
            schedule: { at: new Date(e.at).toISOString(), allowWhileIdle: true },
          })),
        });
    } catch (e) {
      console.warn("Programmazione notifiche non riuscita", e);
    }
    return future.length;
  }
  // Browser: timers live only while the page is open; a day ahead is plenty.
  for (const t of timers.get(group) || []) clearTimeout(t);
  const ids = future
    .filter((e) => e.at - now < 24 * 3600e3)
    .map((e, i) => setTimeout(() => showNow(e.title, e.body, group + i), e.at - now));
  timers.set(group, ids);
  return ids.length;
}
