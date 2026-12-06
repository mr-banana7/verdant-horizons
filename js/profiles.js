// Profili e preferiti: local company profiles, watchlist, JSON backup/restore.
import { market, on } from "./state.js";
import { db, activeProfile, applyBackup, backupData, commitProfiles, parseBackup, renameProfile, setActiveProfile } from "./store.js";
import { getDashboard, setDashboard } from "./balance.js";
import { disconnectFio } from "./fio.js";
import { $, escapeHTML, isTicker, money, saveBlob } from "./util.js";

const MAX_BACKUP_BYTES = 2e6;

// Name of the profile shown in the form ("" = a new profile is being created).
let editing = "";

function showEditing() {
  $("profileEditHint").textContent = editing
    ? `Stai modificando «${editing}». Se cambi il nome, il profilo viene rinominato e scorte, code e scenari lo seguono. Per un'altra azienda usa «Nuovo profilo».`
    : "Nuovo profilo: compila i campi e premi «Salva profilo».";
}

/** Show a profile in the edit form. */
export function fillProfileForm(p) {
  editing = p.name;
  $("profileName").value = p.name;
  $("profilePlanet").value = p.planet || "";
  $("profileBuildings").value = p.buildings || "";
  $("profileWatch").value = (p.watch || []).join(", ");
  $("profileFioUser").value = p.fioUser || "";
  showEditing();
}

function newProfile() {
  editing = "";
  for (const id of ["profileName", "profilePlanet", "profileBuildings", "profileWatch", "profileFioUser"]) $(id).value = "";
  showEditing();
  $("profileName").focus();
}

function saveProfile() {
  const name = $("profileName").value.trim();
  if (!name) return alert("Inserisci il nome azienda.");
  const fields = {
    planet: $("profilePlanet").value.trim(),
    buildings: $("profileBuildings").value.trim(),
    fioUser: $("profileFioUser").value.trim(),
    watch: [...new Set($("profileWatch").value.toUpperCase().split(/[,; ]+/).filter(isTicker))].slice(0, 60),
  };
  const sameName = db.profiles.find((x) => x.name.toLowerCase() === name.toLowerCase());
  let profile = db.profiles.find((x) => x.name === editing);
  if (profile && name !== editing) {
    if (sameName && sameName !== profile) return alert(`Esiste già un profilo chiamato «${sameName.name}». Scegli un altro nome.`);
    renameProfile(editing, name);
  }
  // Editing an existing profile (or a new one with an existing name) updates it in place,
  // so FIO-imported data (bases, queues, stocks) survive manual edits.
  profile ??= sameName;
  if (profile) Object.assign(profile, fields);
  else db.profiles.push((profile = { name, ...fields }));
  editing = profile.name;
  showEditing();
  setActiveProfile(profile.name);
}

function onListClick(e) {
  const pick = e.target.closest("[data-pick-profile]");
  const drop = e.target.closest("[data-remove-profile]");
  if (pick) {
    const p = db.profiles[Number(pick.dataset.pickProfile)];
    if (!p) return;
    fillProfileForm(p);
    // A different company must not silently reuse the FIO key of the previous one.
    disconnectFio();
    setActiveProfile(p.name);
  } else if (drop) {
    if (!confirm("Eliminare questo profilo locale?")) return;
    const [removed] = db.profiles.splice(Number(drop.dataset.removeProfile), 1);
    if (removed?.name === editing) newProfile();
    if (!db.profiles.some((x) => x.name === db.activeProfile)) setActiveProfile("");
    else commitProfiles();
  }
}

function renderProfiles() {
  $("profileList").innerHTML =
    db.profiles
      .map(
        (p, i) =>
          `<div class="plan-entry"><div class="row"><span><strong>${escapeHTML(p.name)}</strong>${db.activeProfile === p.name ? " · ATTIVO" : ""}<small>${escapeHTML(p.planet)} · ${escapeHTML(p.buildings)} · ${escapeHTML((p.watch || []).join(", "))}</small></span><button data-pick-profile="${i}">Apri</button><button data-remove-profile="${i}" class="secondary">Elimina</button></div></div>`,
      )
      .join("") || '<div class="hint">Nessun profilo salvato.</div>';
  const p = activeProfile();
  $("fioProfileStatus").textContent = p
    ? `Profilo: ${p.name} · Identificativo FIO: ${p.fioUser || "non impostato"} · dati privati non collegati.`
    : "Nessun profilo selezionato.";
  renderWatchlist();
}

function renderWatchlist() {
  const p = activeProfile();
  const area = $("watchlist");
  if (!p) return void (area.textContent = "Seleziona o salva un profilo aziendale.");
  if (!p.watch?.length) return void (area.textContent = "Aggiungi i codici dei prodotti seguiti nel profilo.");
  area.innerHTML = p.watch
    .map((t) => {
      const m = market.current.find((x) => x.ticker === t);
      const quote = m
        ? `Bid ${money(m.bid)} · Ask ${money(m.ask)} · Supply ${escapeHTML(m.supply)} · Demand ${escapeHTML(m.demand)}`
        : "Quotazione non disponibile nel mercato selezionato: premi Aggiorna.";
      return `<div class="plan-entry"><strong>${escapeHTML(t)}</strong> · ${escapeHTML(market.materials.get(t) || "")}<small>${quote}</small></div>`;
    })
    .join("");
}

function exportBackup() {
  const data = backupData(getDashboard());
  saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "verdant-horizons-backup.json");
}

async function importBackup(e) {
  const file = e.target.files?.[0];
  e.target.value = ""; // allow picking the same file again
  if (!file) return;
  if (file.size > MAX_BACKUP_BYTES) return alert("Backup troppo grande (limite 2 MB).");
  try {
    const data = parseBackup(JSON.parse(await file.text()));
    if (!confirm("Sostituire i profili, le scorte, le code e gli scenari locali con quelli del backup?")) return;
    setDashboard(data.dashboard);
    applyBackup(data);
    alert("Backup importato. Controlla i dati del profilo.");
  } catch (err) {
    alert("Importazione non riuscita: " + err.message);
  }
}

export function initProfiles() {
  $("profileSave").addEventListener("click", saveProfile);
  $("profileNew").addEventListener("click", newProfile);
  $("profileList").addEventListener("click", onListClick);
  $("profileBackup").addEventListener("click", exportBackup);
  $("profileRestore").addEventListener("change", importBackup);
  on("profiles", renderProfiles);
  on("market", renderWatchlist);
  const p = activeProfile();
  if (p) fillProfileForm(p);
  else showEditing();
  renderProfiles();
}
