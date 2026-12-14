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

/** Ticker of a FIO price record. */
export const tickerOf = (x) => code(x.MaterialTicker ?? String(x.FullTicker ?? "").split(".")[0]);

export const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
