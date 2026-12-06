// FIO REST API (https://doc.fnar.net). Public endpoints need no key.

export const ROOT = "https://rest.fnar.net";

/**
 * Public GET with a time limit: a request that hangs (weak mobile signal, FIO busy) must never
 * leave the app waiting forever. `signal` lets the caller cancel (e.g. the "Annulla" button).
 */
async function request(endpoint, { signal, timeout = 30000 } = {}) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeout);
  const cancel = () => ctrl.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    const r = await fetch(ROOT + endpoint, { cache: "no-store", signal: ctrl.signal });
    if (!r.ok) throw Error(endpoint + ": HTTP " + r.status);
    return await r.json();
  } catch (e) {
    if (timedOut) throw Error(`FIO non risponde (oltre ${Math.round(timeout / 1000)} s)`);
    if (signal?.aborted) throw Error("annullato");
    if (e instanceof TypeError) throw Error("connessione a FIO non riuscita");
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

/** Public endpoint expected to return an array. */
export async function getArray(endpoint, options) {
  const v = await request(endpoint, options);
  if (!Array.isArray(v)) throw Error(endpoint + ": formato inaspettato");
  return v;
}

/** Public endpoint returning any JSON. */
export const getJSON = (endpoint, options) => request(endpoint, options);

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
