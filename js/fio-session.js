const KEY_FORMAT = /^[a-fA-F0-9-]{32,36}$/;
let sessionKey = "";

const cap = window.Capacitor;
export const keystore = !!(cap?.isNativePlatform?.() && cap.PluginHeaders?.some((h) => h.name === "VerdantNative"));
const callNative = (method, options = {}) => cap.nativePromise("VerdantNative", method, options);
let saved = { user: "", key: "" }; // key remembered on this phone

const sameUser = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** After FIO accepted the key: remember it (or forget it) as chosen in the checkbox. */
export async function rememberKey(user, key, remember) {
  if (!keystore) return;
  try {
    if (remember) {
      await callNative("saveKey", { user, key });
      saved = { user, key };
    } else if (sameUser(saved.user, user)) {
      await callNative("deleteKey");
      saved = { user: "", key: "" };
    }
  } catch (e) {
    console.warn("Chiave non salvata", e);
  }
}

export const hasFioSession = () => !!sessionKey;
export const hasSavedKey = () => !!saved.key;
export function takeSessionKey(value) {
  const key = value.trim() || sessionKey;
  if (!KEY_FORMAT.test(key)) return null;
  sessionKey = key;
  return key;
}
export function clearSession() { sessionKey = ""; }
export function useRememberedKey(user) {
  if (!saved.key || !sameUser(user, saved.user) || sessionKey) return null;
  sessionKey = saved.key;
  return saved.user;
}
export async function forgetSavedKey() {
  try { await callNative("deleteKey"); } catch {}
  saved = { user: "", key: "" };
}
export async function loadSavedKey() {
  try {
    const r = await callNative("loadKey");
    if (r.key && KEY_FORMAT.test(r.key)) saved = { user: String(r.user || ""), key: r.key };
  } catch (e) {
    console.warn("Chiave salvata non letta", e);
  }
}
