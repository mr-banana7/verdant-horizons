import { $ } from "./util.js";

// Name of the profile shown in the form ("" = a new profile is being created).
export let editing = "";

export function showEditing() {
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

export function newProfile() {
  editing = "";
  for (const id of ["profileName", "profilePlanet", "profileBuildings", "profileWatch", "profileFioUser"]) $(id).value = "";
  showEditing();
  $("profileName").focus();
}

export function setEditing(name) { editing = name; }
