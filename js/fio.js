// Read-only FIO connection: verify the API key and import company bases/buildings.
// In the browser the key lives only in fio-session.js memory: never in storage, backups, URLs or
// the DOM. In the Android app it can be remembered in the Android Keystore (VerdantNativePlugin),
// which the background check also uses.
import { getPrivate } from "./api.js";
import { on } from "./state.js";
import { activeProfile } from "./store.js";
import { fillProfileForm } from "./profile-form.js";
import { readAll } from "./fio-access.js";
import { saveImportedCompany } from "./fio-company.js";
import { $ } from "./util.js";

import { keystore, hasFioSession, hasSavedKey, rememberKey, takeSessionKey, clearSession, useRememberedKey, forgetSavedKey, loadSavedKey } from "./fio-session.js";
export { hasFioSession } from "./fio-session.js";

let busy = false;
let sessionUser = "";
export const hasCompanySession = user => !!user && hasFioSession() && sessionUser.toLowerCase() === String(user).toLowerCase();

/** Use the remembered key when the active profile is that FIO user. */
function useSavedKey() {
  const user = useRememberedKey(activeProfile()?.fioUser);
  if (!user) return;
  sessionUser = user;
  say(`Chiave FIO salvata su questo telefono (protetta da Android) per ${user}: puoi aggiornare code e scorte senza reinserirla.`, "ok");
}

function say(message, kind) {
  const box = $("fioConnectionStatus");
  box.textContent = message;
  box.classList.toggle("fio-error", kind === "error");
  box.classList.toggle("fio-ok", kind === "ok");
}

/** Ends the session. With `forget` it also deletes the key saved on the phone. */
export async function disconnectFio(forget = false) {
  clearSession();
  sessionUser = "";
  $("fioSessionKey").value = "";
  $("fioConnectionResults").replaceChildren();
  $("fioRawOut").value = "";
  $("fioRawOut").hidden = true;
  if (forget && hasSavedKey()) {
    await forgetSavedKey();
    return say("Scollegato: la chiave salvata su questo telefono è stata cancellata.");
  }
  say(hasSavedKey() ? "Scollegato da questa sessione." : "Scollegato. Nessuna chiave è conservata in questa app.");
}

function summary(data) {
  if (data == null) return "Nessun dato disponibile";
  if (Array.isArray(data)) return data.length + " elementi";
  if (typeof data === "object") {
    const arrays = Object.keys(data).filter((k) => Array.isArray(data[k])).map((k) => k + ": " + data[k].length);
    return arrays.length ? arrays.slice(0, 5).join(" · ") : Object.keys(data).length + " campi";
  }
  return "Risposta ricevuta";
}

function shape(data) {
  const sample = Array.isArray(data) ? data.find((x) => x !== null && typeof x === "object") : data;
  if (sample && typeof sample === "object") return "Campi disponibili: " + Object.keys(sample).slice(0, 9).join(", ");
  return Array.isArray(data) ? "Lista senza strutture da analizzare" : "Dati non strutturati";
}

function card(label, description, detail, good) {
  const el = document.createElement("div");
  el.className = "fio-result" + (good === false ? " fio-result-bad" : "");
  const heading = document.createElement("strong");
  heading.textContent = label;
  const text = document.createElement("div");
  text.textContent = description;
  const small = document.createElement("small");
  small.textContent = detail || "";
  el.append(heading, text, small);
  $("fioConnectionResults").append(el);
}

function resultCard(r) {
  if (r.status === 200) card(r.label, summary(r.data), shape(r.data), true);
  else if (r.status === 204) card(r.label, "Nessun dato inviato a FIO", "Probabilmente il client FIO non ha ancora raccolto questa schermata di gioco.", false);
  else card(r.label, "Non disponibile", r.error || "HTTP " + r.status + " · dati non presenti o non autorizzati.", false);
}

/** Take the key from the field (then clear it) or reuse the session one. */
function takeKey(message) {
  const entered = $("fioSessionKey").value;
  const key = takeSessionKey(entered);
  if (key && entered.trim()) sessionUser = "";
  if (!key) {
    say(message, "error");
    return null;
  }
  $("fioSessionKey").value = "";
  return key;
}

async function withLock(fn) {
  if (busy) return;
  busy = true;
  $("fioImportCompany").disabled = true;
  $("fioTestConnection").disabled = true;
  $("fioCopyRaw").disabled = true;
  $("fioConnectionResults").replaceChildren();
  try {
    await fn();
  } finally {
    busy = false;
    $("fioImportCompany").disabled = false;
    $("fioTestConnection").disabled = false;
    $("fioCopyRaw").disabled = false;
  }
}

/** "Solo verifica FIO": check key and which private datasets exist. Changes nothing. */
async function testConnection() {
  const profile = activeProfile();
  if (!profile) return say("Seleziona o crea prima un profilo in Profili e preferiti.", "error");
  const user = String($("profileFioUser").value || profile.fioUser || "").trim();
  if (!user) return say("Inserisci lo username FIO usato nel gioco e premi «Salva profilo».", "error");
  if (user !== String(profile.fioUser || "")) return say("Prima salva lo username FIO nel profilo aziendale tramite «Salva profilo».", "error");
  const key = takeKey("Chiave non valida nel formato. Incolla la chiave API FIO completa, senza condividerla in chat.");
  if (!key) return;
  await withLock(async () => {
    say("Verifico la chiave API su FIO…");
    try {
      const auth = await getPrivate("/auth", key);
      if (auth.status !== 200)
        return say(`FIO non ha autenticato la chiave (HTTP ${auth.status}). Controlla la chiave nella pagina Settings FIO.`, "error");
      sessionUser = user;
      say("Chiave riconosciuta. Leggo soltanto i dati del tuo account FIO…", "ok");
      await rememberKey(user, key, $("fioRemember").checked);
      const results = await readAll(user, key, false);
      results.forEach(resultCard);
      const ready = results.filter((r) => r.status === 200).length;
      say(`Collegamento riuscito · ${ready}/${results.length} raccolte dati disponibili. La sola verifica non modifica il profilo, le scorte o le code. Dati consultati ${new Date().toLocaleTimeString("it-IT")}.`, "ok");
    } catch (e) {
      say((e.name === "AbortError" ? "La richiesta a FIO è scaduta." : "Connessione non riuscita. Possibili cause: assenza di rete, CORS o restrizioni del browser.") + " Prova la PWA pubblicata su HTTPS.", "error");
    }
  });
}

/**
 * "Copia risposta" (diagnostica): reads one FIO route chosen from a fixed list and puts the raw
 * JSON in the clipboard and in a text box, to check real field names before the app uses them
 * (rule 4b). Read-only, nothing is stored, no field is interpreted. Only the response body is
 * copied: the key stays in the Authorization header and in no message. A list is cut to its first
 * element and the text to RAW_LIMIT characters.
 * Routes: /workforce, /sites, /storage (M38), /ship/ships and /ship/flights
 * (paths from the FIO documentation, doc.fnar.net, 8 Dec 2026; flights may need a permission).
 */
const RAW_LIMIT = 16000;
const RAW_ROUTES = {
  workforce: { path: "/workforce/", what: "i lavoratori" },
  production: { path: "/production/", what: "le produzioni", completeLine: true },
  sites: { path: "/sites/", what: "le basi" },
  ships: { path: "/ship/ships/", what: "le navi" },
  flights: { path: "/ship/flights/", what: "i voli" },
  // M38: all stores (base, ships, fuel), each with its first 2 items only, so the types and ids of every store fit.
  storage: { path: "/storage/", what: "i magazzini", all: true },
};
async function copyRaw() {
  const profile = activeProfile();
  if (!profile) return say("Seleziona o crea prima un profilo in Profili e preferiti.", "error");
  const user = String($("profileFioUser").value || profile.fioUser || "").trim();
  if (!user) return say("Inserisci lo username FIO usato nel gioco e premi «Salva profilo».", "error");
  if (user !== String(profile.fioUser || "")) return say("Prima salva lo username FIO nel profilo aziendale tramite «Salva profilo».", "error");
  const key = takeKey("Chiave non valida nel formato. Incolla la chiave API FIO completa, senza condividerla in chat.");
  if (!key) return;
  const route = RAW_ROUTES[$("fioRawRoute").value];
  if (!route) return say("Scegli cosa copiare.", "error");
  await withLock(async () => {
    const out = $("fioRawOut");
    say(`Leggo ${route.what} da FIO…`);
    try {
      const r = await getPrivate(route.path + encodeURIComponent(user), key);
      if (r.status === 204) return say(`FIO non ha ancora ${route.what}: apri la schermata nel gioco con FIO Client attivo e riprova.`, "error");
      if (r.status === 401 || r.status === 403) return say(`FIO ha rifiutato la richiesta (HTTP ${r.status}): la chiave non ha il permesso per ${route.what}.`, "error");
      if (r.status !== 200) return say(`FIO ha risposto HTTP ${r.status}: dati non presenti o non autorizzati.`, "error");
      const list = Array.isArray(r.data);
      const shortItems = (e) => (e && typeof e === "object" && Array.isArray(e.StorageItems) ? { ...e, StorageItems: e.StorageItems.slice(0, 2) } : e);
      // M50: copy a whole selected production line, including every order, not a truncated JSON fragment.
      const lineNumber = Number($("fioRawLine").value);
      if (route.completeLine && list && r.data.length && (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > r.data.length))
        return say("Scegli una linea da 1 a " + r.data.length + ".", "error");
      const shown = list ? (route.completeLine ? r.data.slice(lineNumber - 1, lineNumber) : route.all ? r.data.slice(0, 12).map(shortItems) : r.data.slice(0, 1)) : r.data;
      const full = JSON.stringify(shown, null, 1);
      const text = route.completeLine ? full : full.slice(0, RAW_LIMIT);
      out.value = text;
      out.hidden = false;
      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {}
      say(
        `Risposta su ${route.what} ricevuta${list ? (route.completeLine ? ` (${r.data.length} linee, copiata la linea ${lineNumber} con tutti gli ordini)` : route.all ? ` (${r.data.length} elementi, copiati i primi ${shown.length} con solo i primi 2 materiali di ognuno)` : ` (${r.data.length} elementi, copiato il primo)`) : ""}${full.length > text.length ? `, tagliata a ${RAW_LIMIT} caratteri` : ""}. ` +
          (copied ? "Copiata negli appunti: incollala in chat." : "Non riesco a copiare da sola: tieni premuto sul testo qui sotto, seleziona tutto e copia."),
        "ok",
      );
    } catch (e) {
      say(e.name === "AbortError" ? "La richiesta a FIO è scaduta." : "Connessione non riuscita. Possibili cause: assenza di rete, CORS o restrizioni del browser.", "error");
    }
  });
}

// ---- Company import ----

/** "Importa azienda da FIO": create or refresh a local profile from FIO bases. */
export async function importCompany({username: requestedUser, contextual = false} = {}) {
  if (busy) return false;
  let done = false;
  const username = String(requestedUser || $("profileFioUser").value || activeProfile()?.fioUser || "").trim();
  if (contextual && !hasCompanySession(username)) return false;
  if (!username || username.length > 80) return say("Inserisci soltanto il tuo username di gioco nel campo Username. Non serve creare un profilo.", "error");
  // Il refresh contestuale usa solo la sessione già associata a questa azienda.
  const key = contextual ? takeSessionKey("") : takeKey("Inserisci la tua chiave API di sola lettura nel campo protetto. Non condividerla in chat.");
  if (!key) return;
  await withLock(async () => {
    say("FIO: verifico la chiave e recupero i dati del tuo account…");
    try {
      const auth = await getPrivate("/auth", key);
      if (auth.status !== 200) return say(`Chiave FIO non riconosciuta (HTTP ${auth.status}). Non è stato salvato nulla.`, "error");
      sessionUser = username;
      await rememberKey(username, key, $("fioRemember").checked);
      const results = await readAll(username, key, true);
      const get = (label) => results.find((x) => x.label === label);
      const sitesResult = get("Basi ed edifici");
      if (sitesResult.status !== 200 || !Array.isArray(sitesResult.data) || !sitesResult.data.length) {
        say("Non risultano basi importabili. Nessun profilo creato: verifica username e caricamento delle schermate APEX con FIO Client.", "error");
        results.forEach((x) => card(x.label, x.status === 200 ? summary(x.data) : "Non disponibile", "HTTP " + x.status, x.status === 200));
        return;
      }
      const { p, existing, guessed, sites, buildings } = saveImportedCompany(username, auth, results);
      fillProfileForm(p);

      results.forEach((r) => (r.status === 200 ? card(r.label, summary(r.data), shape(r.data), true) : card(r.label, "Non disponibile", "HTTP " + r.status + (r.error ? " · " + r.error : ""), false)));
      card("Profilo creato / aggiornato", p.name + " · " + sites.length + " basi", buildings || "Edifici presenti in FIO ma non ancora identificati per codice", true);
      const prod = get("Produzioni e code");
      const prodEmpty = prod.status === 200 && Array.isArray(prod.data) && prod.data.length === 0;
      const prodResult=p.fioSnapshot.collections?.production;
      const lineCount = p.fioSnapshot.bases.reduce((n, b) => n + b.lines.length, 0);
      say(
        `Profilo «${p.name}» ${existing ? "aggiornato" : "creato"} automaticamente · ${sites.length} basi importate.` +
          (guessed ? "" : " Nome azienda non disponibile da FIO: usato lo username, modificabile nel profilo.") +
          (prodResult?.result==="failed"||prodResult?.result==="partial"? " Code FIO non aggiornate completamente: "+(prodResult.retained?"dato precedente conservato.":"nessun dato precedente disponibile.") : prodEmpty
            ? " Le code FIO risultano vuote: apri PROD e PRODQ in APEX con FIO Client attivo per alimentare il database."
            : ` ${lineCount} linee di produzione lette: le trovi in Code.`),
        "ok",
      );
      done = true;
    } catch (e) {
      say(`Importazione non riuscita: ${e.name === "AbortError" ? "timeout" : "connessione o dati non validi"}. Nessuna chiave salvata.`, "error");
    }
  });
  return done;
}

export async function initFio() {
  $("fioImportCompany").addEventListener("click", importCompany);
  $("fioTestConnection").addEventListener("click", testConnection);
  $("fioCopyRaw").addEventListener("click", copyRaw);
  $("fioRawRoute").addEventListener("change", () => { $("fioRawLineLabel").hidden = $("fioRawRoute").value !== "production"; });
  $("fioDisconnect").addEventListener("click", () => disconnectFio(true));
  $("fioRememberRow").hidden = !keystore;
  on("company", () => { if (sessionUser && !hasCompanySession(activeProfile()?.fioUser)) { clearSession(); sessionUser = ""; $("fioSessionKey").value = ""; } if (keystore) useSavedKey(); });
  if (!keystore) return;
  await loadSavedKey();
  on("profiles", useSavedKey);
  useSavedKey();
}
