// Altro › Notifiche: permission, lead times, background check.
import { on } from "./state.js";
import { $, escapeHTML } from "./util.js";
import { LEADS, MAX_LEAD, MAX_LEADS, askExact, askPermission, exactStatus, isNative, permission, saveSettings, settings, showNow } from "./notify.js";
import { hasBackground, lastBackgroundRun, pullBackground, runBackgroundNow } from "./background.js";
import { activeProfile } from "./store.js";
import { hasFioSession } from "./fio-session.js";

const leadLabel = (m) =>
  m % 1440 === 0 ? `${m / 1440} ${m === 1440 ? "giorno" : "giorni"}` : m % 60 === 0 ? `${m / 60} ${m === 60 ? "ora" : "ore"}` : m > 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;

function addCustomLead() {
  const msg = $("notifyCustomMsg");
  const raw = Number($("notifyCustomValue").value);
  const minutes = Math.round(raw * Number($("notifyCustomUnit").value));
  if (!Number.isFinite(raw) || raw <= 0 || minutes < 1) return (msg.textContent = "Scrivi un numero maggiore di zero.");
  if (minutes > MAX_LEAD) return (msg.textContent = "Al massimo 7 giorni (10080 minuti).");
  const s = settings();
  if (s.leads.includes(minutes)) return (msg.textContent = `L'anticipo di ${leadLabel(minutes)} c'è già.`);
  if (s.leads.length >= MAX_LEADS) return (msg.textContent = `Al massimo ${MAX_LEADS} anticipi: togline uno.`);
  msg.textContent = `Aggiunto: ${leadLabel(minutes)} prima.`;
  $("notifyCustomValue").value = "";
  saveSettings({ leads: [...s.leads, minutes] });
}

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
  $("notifyShips").checked = s.ships;
  for (const box of document.querySelectorAll("#notifyLeads input")) box.checked = s.leads.includes(Number(box.value));
  const custom = s.leads.filter((m) => !LEADS.includes(m));
  $("notifyCustomList").innerHTML = custom.length
    ? "A mano: " + custom.map((m) => `${escapeHTML(leadLabel(m))} prima <button type="button" class="secondary small-button" data-lead-remove="${m}" aria-label="Togli ${escapeHTML(leadLabel(m))}">✕</button>`).join(" ")
    : "";
  $("notifyPrices").checked = s.prices;
  const exact = await exactStatus();
  $("notifyExactRow").hidden = exact === "na";
  $("notifyExactText").textContent =
    exact === "granted" ? "Orari precisi attivi." : "Orari precisi non consentiti: Android può recapitare gli avvisi con qualche minuto di ritardo.";
  $("notifyExactAsk").hidden = exact !== "denied";

  $("bgSection").hidden = !hasBackground();
  if (hasBackground()) {
    $("bgInterval").value = String(s.background);
    $("bgKeyWarning").hidden = !(s.background > 0 && s.queues && activeProfile()?.fioUser && !hasFioSession());
    const last = lastBackgroundRun();
    $("bgStatus").textContent = last.lastRunAt
      ? `Ultimo controllo: ${new Date(last.lastRunAt).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${last.lastResult ? " · " + last.lastResult : ""}`
      : s.background > 0
        ? "Nessun controllo ancora eseguito."
        : "Controllo ad app chiusa disattivato.";
  }
}

export function initNotifySettings() {
  $("notifyAsk").addEventListener("click", askPermission);
  $("notifyExactAsk").addEventListener("click", askExact);
  $("notifyTest").addEventListener("click", () => showNow("Verdant Horizons", "Le notifiche funzionano.", 999));
  $("notifyQueues").addEventListener("change", () => saveSettings({ queues: $("notifyQueues").checked }));
  $("notifyShips").addEventListener("change", () => saveSettings({ ships: $("notifyShips").checked }));
  $("notifyLeads").addEventListener("change", (e) => {
    const leads=[...document.querySelectorAll("#notifyLeads input:checked")].map(b=>Number(b.value)).concat(settings().leads.filter(m=>!LEADS.includes(m)));
    if(leads.length>MAX_LEADS){e.target.checked=false; $("notifyCustomMsg").textContent=`Al massimo ${MAX_LEADS} anticipi: togline uno.`;return;}
    saveSettings({leads});
  });
  $("notifyCustomAdd").addEventListener("click", addCustomLead);
  $("notifyCustomList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lead-remove]");
    if (b) saveSettings({ leads: settings().leads.filter((m) => m !== Number(b.dataset.leadRemove)) });
  });
  $("notifyPrices").addEventListener("change", () => saveSettings({ prices: $("notifyPrices").checked }));
  $("bgInterval").addEventListener("change", () => saveSettings({ background: Number($("bgInterval").value) }));
  $("bgRunNow").addEventListener("click", async () => {
    $("bgStatus").textContent = "Controllo in corso…";
    await runBackgroundNow();
    // The check runs in Android's background queue: read its result a few seconds later.
    setTimeout(async () => {
      await pullBackground();
      render();
    }, 8000);
  });
  on("notify", render);
  on("profiles", render);
  on("view", (name) => {
    if (name === "notifyView") render();
  });
  render();
}
