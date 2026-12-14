import { getPrivate } from "./api.js";

export async function readAll(user, key, withUser) {
  const routes = [
    ["Basi ed edifici", "/sites/"],
    ["Magazzini", "/storage/"],
    ["Produzioni e code", "/production/"],
    ["Lavoratori", "/workforce/"],
    ["Navi", "/ship/ships/"],
    ["Voli", "/ship/flights/"],
    ...(withUser ? [["Profilo utente", "/user/"]] : []),
  ];
  return Promise.all(
    routes.map(async ([label, path]) => {
      try {
        return { label, ...(await getPrivate(path + encodeURIComponent(user), key)) };
      } catch (e) {
        return { label, status: 0, error: e.name === "AbortError" ? "Richiesta scaduta." : "Connessione fallita o limitazione CORS del browser." };
      }
    }),
  );
}
