// M70: per-company operational settings; never read/write notification settings.
export const HOME_CATEGORIES = ["idle","production","workers"];
export const validHomeHours = n => typeof n==="number" && Number.isFinite(n) && n>=0 && n<=Number.MAX_SAFE_INTEGER/3600000;
export function defaultHomeSettings() {
  return {...Object.fromEntries(HOME_CATEGORIES.map(k=>[k,{hours:24,enabled:true}])),essential:true,luxury:true};
}
export function cleanHomeSettings(value, fallback=defaultHomeSettings()) {
  const clean = Object.fromEntries(HOME_CATEGORIES.map(k=>{
    const v=value?.[k], f=fallback[k];
    return [k,{hours:validHomeHours(v?.hours)?v.hours:f.hours,enabled:typeof v?.enabled==="boolean"?v.enabled:f.enabled}];
  }));
  for (const k of ["essential","luxury"]) clean[k]=typeof value?.[k]==="boolean"?value[k]:fallback[k];
  return clean;
}
export function cleanHomePreferences(value) {
  const global=cleanHomeSettings(value?.global);
  const bases=[],seen=new Set();
  for(const entry of Array.isArray(value?.bases)?value.bases:[]) {
    const id=entry?.siteId;
    if(typeof id!=="string"||!id||id.length>90||seen.has(id)||bases.length>=100) continue;
    seen.add(id);
    bases.push({siteId:id,settings:cleanHomeSettings(entry.settings,global)});
  }
  return {version:1,global,bases};
}
export function homeSettingsFor(value, siteId) {
  const p=cleanHomePreferences(value);
  return p.bases.find(b=>b.siteId===siteId)?.settings||p.global;
}
