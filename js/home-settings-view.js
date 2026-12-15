import { on } from "./state.js";
import { activeProfile, commitProfiles } from "./store.js";
import { $, fillSelect } from "./util.js";
import { HOME_CATEGORIES, cleanHomePreferences, defaultHomeSettings, homeSettingsFor, validHomeHours } from "./home-preferences.js";

const ids={idle:"Idle",production:"Production",workers:"Workers"};
let owner=null;
function render() {
  const p=activeProfile(), scope=$("homeSettingsBase");
  const keep=owner===p?scope.value:"";
  owner=p;
  const sites=new Map();
  for(const b of [...(p?.fioSites||[]),...(p?.fioSnapshot?.bases||[])])if(b.siteId)sites.set(b.siteId,b.planet||b.siteId);
  fillSelect(scope,[["","Tutta l'azienda"],...sites],keep);
  if(![...scope.options].some(o=>o.value===keep))scope.value="";
  $("homeSettingsCompany").textContent=p?.name||"Crea o importa prima un'azienda.";
  $("homeSettingsFields").disabled=!p;
  $("homeSettingsSave").disabled=!p;
  $("homeSettingsReset").disabled=!p;
  scope.disabled=!p;
  const prefs=cleanHomePreferences(p?.homePreferences), id=scope.value;
  const own=prefs.bases.some(b=>b.siteId===id);
  $("homeSettingsInheritRow").hidden=!id;
  $("homeSettingsInherit").checked=!!id&&!own;
  showValues(homeSettingsFor(prefs,id));
}
function showValues(settings) {
  const inherit=$("homeSettingsBase").value&&$("homeSettingsInherit").checked;
  for(const k of HOME_CATEGORIES) {
    $(`home${ids[k]}Hours`).value=settings[k].hours;
    $(`home${ids[k]}Enabled`).checked=settings[k].enabled;
    $(`home${ids[k]}Hours`).disabled=!!inherit;
    $(`home${ids[k]}Enabled`).disabled=!!inherit;
  }
  for(const k of ["essential","luxury"]){const el=$(k==="essential"?"homeEssential":"homeLuxury");el.checked=settings[k];el.disabled=!!inherit;}
}
function save(reset=false) {
  const p=activeProfile();
  if(!p)return;
  const prefs=cleanHomePreferences(p.homePreferences),siteId=$("homeSettingsBase").value;
  const inherit=!!siteId&&$("homeSettingsInherit").checked;
  let settings=defaultHomeSettings();
  if(!reset&&!inherit) {
    for(const k of HOME_CATEGORIES){
      const el=$(`home${ids[k]}Hours`), hours=el.valueAsNumber;
      if(!validHomeHours(hours)){$("homeSettingsMessage").textContent="Inserisci anticipi validi in ore (anche zero).";el.focus();return;}
      settings[k]={hours,enabled:$(`home${ids[k]}Enabled`).checked};
    }
    settings.essential=$("homeEssential").checked;
    settings.luxury=$("homeLuxury").checked;
  }
  if(siteId){
    prefs.bases=prefs.bases.filter(b=>b.siteId!==siteId);
    if(!inherit&&!reset)prefs.bases.push({siteId,settings});
  }else prefs.global=settings;
  p.homePreferences=cleanHomePreferences(prefs);
  commitProfiles();
  $("homeSettingsMessage").textContent=reset?"Impostazioni ripristinate.":"Preferenze Home salvate.";
}
export function initHomeSettings(){
  $("homeSettingsBase").addEventListener("change",render);
  $("homeSettingsInherit").addEventListener("change",()=>showValues(homeSettingsFor(activeProfile()?.homePreferences,$("homeSettingsBase").value)));
  $("homeSettingsSave").addEventListener("click",()=>save());
  $("homeSettingsReset").addEventListener("click",()=>save(true));
  on("profiles",render);
  on("view",v=>{if(v==="homeSettingsView")render();});
  render();
}
