// Altro › Notifiche: permission and preferences.
import { on } from "./state.js";
import { $ } from "./util.js";
import { askExact, askPermission, exactStatus, isNative, permission, saveSettings, settings, showNow } from "./notify.js";

async function render() {
  const p = await permission();
  const s = settings();
  const where = isNative()
    ? "App Android: gli avvisi delle code arrivano anche con l'app chiusa."
    : "Browser: le notifiche arrivano solo mentre l'app è aperta. Nell'app Android arrivano anche da chiusa.";
  const state = {
    granted: "Notifiche consentite.",
    denied: "Notifiche bloccate: riattivale dalle impostazioni del telefono o del browser.",
    prompt: "Notifiche non ancora consentite.",
    unsupported: "Questo browser non supporta le notifiche.",
  }[p];
  $("notifyStatus").textContent = state + " " + where;
  $("notifyStatus").className = "muted-box " + (p === "granted" ? "fio-ok" : p === "denied" ? "fio-error" : "");
  $("notifyAsk").hidden = p !== "prompt";
  $("notifyTest").disabled = p !== "granted";
  $("notifyQueues").checked = s.queues;
  $("notifyLead").value = String(s.lead);
  $("notifyPrices").checked = s.prices;
  const exact = await exactStatus();
  $("notifyExactRow").hidden = exact === "na";
  $("notifyExactText").textContent =
    exact === "granted" ? "Orari precisi attivi." : "Orari precisi non consentiti: Android può recapitare gli avvisi con qualche minuto di ritardo.";
  $("notifyExactAsk").hidden = exact !== "denied";
}

export function initNotifySettings() {
  $("notifyAsk").addEventListener("click", askPermission);
  $("notifyExactAsk").addEventListener("click", askExact);
  $("notifyTest").addEventListener("click", () => showNow("Verdant Horizons", "Le notifiche funzionano.", 999));
  $("notifyQueues").addEventListener("change", () => saveSettings({ queues: $("notifyQueues").checked }));
  $("notifyLead").addEventListener("change", () => saveSettings({ lead: Number($("notifyLead").value) }));
  $("notifyPrices").addEventListener("change", () => saveSettings({ prices: $("notifyPrices").checked }));
  on("notify", render);
  on("view", (name) => {
    if (name === "notifyView") render();
  });
  render();
}
