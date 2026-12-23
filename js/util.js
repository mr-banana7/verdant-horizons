// Small shared helpers: DOM access, formatting, parsing and downloads.

export const $ = (id) => document.getElementById(id);

export const escapeHTML = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

export { code, readableName, validNum, qty, dateValue } from "./data-values.js";

export const money = (v) =>
  v === null || v === undefined || v === ""
    ? "—"
    : Number(v).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Like money() but also renders NaN/Infinity as "—". */
export const moneyOrDash = (n) => (n !== null && Number.isFinite(n) ? money(n) : "—");

export const formatInt = (x) => Number(x).toLocaleString("it-IT", { maximumFractionDigits: 0 });

/** Hours as "h:mm". */
export function hoursAsClock(hours) {
  const total = Math.round(Number(hours) * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export { tickerOf } from "./data-values.js";
export { isTicker } from "./ticker.js";
export const csvCell = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';

export async function saveBlob(blob, name) {
  const cap=globalThis.Capacitor;
  if(cap?.isNativePlatform?.()){
    try {
      if(!cap.PluginHeaders?.some(h=>h.name==="VerdantNative"))throw new Error("Salvataggio nativo non disponibile");
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary="";
      for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      const result=await cap.nativePromise("VerdantNative","saveExport",{name,mime:blob.type.split(";")[0]||"application/octet-stream",data:btoa(binary)});
      if(result?.saved===true)window.alert("File salvato.");
      else if(result?.cancelled!==true)throw new Error("Salvataggio non confermato");
      return result?.saved===true;
    } catch(e) {
      window.alert("Impossibile salvare il file. Riprova.");
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

/** Replace a <select>'s options, keeping the previous value when still available. */
export function fillSelect(select, options, keep = select.value) {
  select.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
  if (options.some(([value]) => value === keep)) select.value = keep;
  return select.value;
}

export { readJSON, writeJSON } from "./storage-json.js";
export { isPlainObject } from "./data-values.js";
