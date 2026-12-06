// FIO REST API (https://doc.fnar.net). Public endpoints need no key.

export const ROOT = "https://rest.fnar.net";

/** Public endpoint expected to return an array. */
export async function getArray(endpoint) {
  const r = await fetch(ROOT + endpoint, { cache: "no-store" });
  if (!r.ok) throw Error(endpoint + ": HTTP " + r.status);
  const v = await r.json();
  if (!Array.isArray(v)) throw Error(endpoint + ": formato inaspettato");
  return v;
}

/** Public endpoint returning any JSON. */
export async function getJSON(endpoint) {
  const r = await fetch(ROOT + endpoint, { cache: "no-store" });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
}

/**
 * Authenticated read-only GET. The key travels only in the Authorization header:
 * never in the URL, storage, backups or logs. Resolves to {status, data}.
 */
export async function getPrivate(path, key) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    const response = await fetch(ROOT + path, {
      method: "GET",
      headers: { Authorization: key, Accept: "application/json" },
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (response.status === 204) return { status: 204, data: null };
    if (!response.ok) return { status: response.status, data: null };
    const type = (response.headers.get("content-type") || "").toLowerCase();
    if (type.includes("json")) return { status: response.status, data: await response.json() };
    const text = await response.text();
    try {
      return { status: response.status, data: JSON.parse(text) };
    } catch {
      return { status: response.status, data: text.slice(0, 300) };
    }
  } finally {
    clearTimeout(timeout);
  }
}
