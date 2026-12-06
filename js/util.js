// Small shared helpers: DOM access, formatting, parsing and downloads.

export const $ = (id) => document.getElementById(id);

export const escapeHTML = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/** Normalised ticker / exchange code. */
export const code = (x) => String(x ?? "").trim().toUpperCase();

/** "basicRations" -> "Basic Rations". */
export const readableName = (x) =>
  String(x ?? "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

/** Finite number or null (never 0 for missing values). */
export const validNum = (x) =>
  x !== null && x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : null;

/** Number or 0, for quantities. */
export const qty = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

/** ISO string from epoch seconds/milliseconds or a date string; "" when invalid. */
export const dateValue = (v) => {
  if (v === null || v === undefined || v === "") return "";
  const d = typeof v === "number" ? new Date(v < 100000000000 ? v * 1000 : v) : new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
};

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

/** Ticker of a FIO price record. */
export const tickerOf = (x) => code(x.MaterialTicker ?? String(x.FullTicker ?? "").split(".")[0]);

export const isTicker = (t) => /^[A-Z0-9]{1,16}$/.test(t);

export const csvCell = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Replace a <select>'s options, keeping the previous value when still available. */
export function fillSelect(select, options, keep = select.value) {
  select.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
  if (options.some(([value]) => value === keep)) select.value = keep;
  return select.value;
}

export function readJSON(key, fallback = {}) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value && typeof value === "object" ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
