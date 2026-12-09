// Altro › Navi (M28): state, condition, position and current flight of the company's ships, and an
// alert before arrival. Data from FIO /ship/ships and /ship/flights (fields checked on real
// responses, 9 Dec 2026). Nothing is guessed: a missing field says "dato non disponibile".
// Cargo and fuel stores are NOT shown: they would need /storage to contain the ship stores
// (StoreId, StlFuelStoreId), which is not verified (nota N20).
import { emit, on } from "./state.js";
import { activeProfile } from "./store.js";
import { $, escapeHTML, money } from "./util.js";
import { fioTime, leadText } from "./queues.js";
import { GROUP, scheduleGroup, settings } from "./notify.js";

const OLD_MS = 3 * 3600e3; // FIO data older than this are called old
const num = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const text = (v) => (typeof v === "string" && v.trim() && v.length <= 80 ? v.trim() : null);

function readSegments(raw) {
  return (Array.isArray(raw) ? raw : []).slice(0, 40).map((s) => ({
    type: text(s?.Type),
    fuel: num(s?.StlFuelConsumption),
    damage: num(s?.Damage),
  }));
}

function readFlight(f) {
  return {
    id: text(f?.FlightId),
    origin: text(f?.Origin),
    destination: text(f?.Destination),
    departure: num(f?.DepartureTimeEpochMs),
    arrival: num(f?.ArrivalTimeEpochMs),
    segment: num(f?.CurrentSegmentIndex),
    aborted: f?.IsAborted === true,
    segments: readSegments(f?.Segments),
  };
}

/**
 * The ships of the last FIO import: {syncedAt, shipsStatus, flightsStatus, ships: [...]}.
 * A ship in flight (FlightId not empty) is joined to the flight with the same FlightId in
 * /ship/flights; with no such flight (or no permission) the flight is null and the view says so.
 */
export function buildShips(ships, flights) {
  const flightList = flights?.status === 200 && Array.isArray(flights.data) ? flights.data.filter((f) => f && typeof f === "object").map(readFlight) : [];
  const list =
    ships?.status === 200 && Array.isArray(ships.data)
      ? ships.data
          .filter((s) => s && typeof s === "object")
          .slice(0, 60)
          .map((s) => {
            const flightId = text(s.FlightId);
            return {
              registration: text(s.Registration),
              condition: num(s.Condition) !== null && num(s.Condition) >= 0 && num(s.Condition) <= 1 ? num(s.Condition) : null,
              location: text(s.Location),
              flightId,
              seenAt: fioTime(s.Timestamp),
              flight: flightId ? flightList.find((f) => f.id === flightId) || null : null,
            };
          })
      : [];
  return { syncedAt: new Date().toISOString(), shipsStatus: ships?.status ?? 0, flightsStatus: flights?.status ?? 0, ships: list };
}

const clock = (t, now) => {
  const d = new Date(t);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  return d.toLocaleString("it-IT", sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
function span(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d} g ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`;
}
const ageOf = (ship, data, now) => {
  const t = ship.seenAt ?? Date.parse(data.syncedAt);
  return Number.isFinite(t) ? now - t : null;
};
const ageText = (ms) => (ms === null ? "data del dato non disponibile" : ms < 3600e3 ? `${Math.max(1, Math.round(ms / 60000))} min fa` : `${Math.round(ms / 3600e3)} h fa`);

function flightHtml(ship, data, now) {
  if (!ship.flightId) return '<div class="mini">A terra (nessun volo).</div>';
  const f = ship.flight;
  if (!f) {
    const why = data.flightsStatus === 200 ? "FIO non ha questo volo in /ship/flights" : data.flightsStatus === 401 || data.flightsStatus === 403 ? "la chiave non ha il permesso «flight»" : data.flightsStatus === 204 ? "FIO non ha ancora i voli" : "voli non disponibili";
    return `<div class="mini">In volo, ma dettagli: dato non disponibile (${escapeHTML(why)}).</div>`;
  }
  const route = `${f.origin ? escapeHTML(f.origin) : "?"} → ${f.destination ? escapeHTML(f.destination) : "?"}`;
  const arrival =
    f.arrival === null
      ? "arrivo: dato non disponibile"
      : f.arrival > now
        ? `arriva ${escapeHTML(clock(f.arrival, now))} (fra ${span(f.arrival - now)})`
        : `arrivo previsto ${escapeHTML(clock(f.arrival, now))}, già passato: dati vecchi o nave già arrivata`;
  const dep = f.departure === null ? "" : `partita ${escapeHTML(clock(f.departure, now))} · `;
  const seg = f.segments.length
    ? f.segments
        .map((s, i) => `<li${i === f.segment ? " class=\"seg-now\"" : ""}>${i === f.segment ? "▸ " : ""}${escapeHTML(s.type || "?")} · carburante ${s.fuel === null ? "n.d." : escapeHTML(money(s.fuel))} · danno ${s.damage === null ? "n.d." : escapeHTML(money(s.damage * 100) + "%")}</li>`)
        .join("")
    : "";
  const cur = f.segment !== null && f.segments.length ? ` · tappa ${f.segment + 1} di ${f.segments.length}` : "";
  return `<div>${route} · ${dep}${arrival}${cur}${f.aborted ? " · ⚠ volo interrotto" : ""}</div>${seg ? `<details class="info"><summary>Tappe (danno in %; carburante: valore grezzo di FIO)</summary><ul>${seg}</ul></details>` : ""}`;
}

export function renderShips() {
  const target = $("shipsResults");
  const meta = $("shipsMeta");
  const p = activeProfile();
  const data = p?.fioShips;
  if (!p?.fioUser) {
    meta.textContent = "Importa l'azienda da FIO in Profili per vedere le navi.";
    target.innerHTML = "";
    return;
  }
  if (!data || !Array.isArray(data.ships)) {
    meta.textContent = "Nessun dato sulle navi: importa di nuovo l'azienda da FIO (i profili importati prima della v50 non le hanno).";
    target.innerHTML = "";
    return;
  }
  const now = Date.now();
  if (data.shipsStatus !== 200) {
    meta.textContent = data.shipsStatus === 204 ? "FIO non ha ancora i dati delle navi (apri la schermata nel gioco con FIO Client attivo)." : `Navi: dato non disponibile (HTTP ${data.shipsStatus}).`;
    target.innerHTML = "";
    return;
  }
  const at = Date.parse(data.syncedAt);
  meta.textContent = `Dato FIO letto il ${Number.isFinite(at) ? new Date(at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "?"}. L'orario di arrivo è quello di FIO: dopo aver cambiato rotta in gioco, aggiorna da FIO.`;
  target.innerHTML = data.ships.length
    ? data.ships
        .map((s) => {
          const age = ageOf(s, data, now);
          const old = age !== null && age > OLD_MS;
          const cond = s.condition === null ? "condizione: dato non disponibile" : `condizione ${money(s.condition * 100)}%`;
          return `<section class="recipe-section"><h3>${escapeHTML(s.registration || "Nave senza nome")}</h3><div class="mini">${escapeHTML(cond)} · posizione ${s.location ? escapeHTML(s.location) : "dato non disponibile"}</div>${flightHtml(s, data, now)}<div class="mini${old ? " neg" : ""}">Dato FIO di ${escapeHTML(ageText(age))}${old ? ": vecchio, controlla in gioco" : ""}</div></section>`;
        })
        .join("")
    : '<div class="recipe-empty">FIO non riporta navi.</div>';
}

// ---- Alert before arrival ----
let notifiedFor = "";

/** Schedules one notification per ship in flight and per lead time (same leads as the queues). Re-done at every FIO update. */
function syncShipNotifications(force = false) {
  const p = activeProfile();
  const data = p?.fioShips;
  const prefs = settings();
  const signature = [p?.name, data?.syncedAt, prefs.ships, prefs.leads.join(",")].join("|");
  if (!force && signature === notifiedFor) return;
  notifiedFor = signature;
  const now = Date.now();
  const events = !data || !prefs.ships
    ? []
    : data.ships
        .filter((s) => s.flight && s.flight.arrival !== null && s.flight.arrival > now && !s.flight.aborted)
        .flatMap((s) => {
          const age = ageOf(s, data, now);
          const oldNote = age !== null && age > OLD_MS ? ` Attenzione: dati FIO di ${ageText(age)}, controlla in gioco.` : "";
          return prefs.leads.map((lead) => ({
            at: s.flight.arrival - lead * 60000,
            title: `Nave in arrivo: ${s.registration || "nave"}`,
            body: `${s.flight.destination ? "Arriva a " + s.flight.destination + " " : "Arriva "}${leadText(lead)}alle ${clock(s.flight.arrival, s.flight.arrival - lead * 60000)}.${oldNote}`,
          }));
        });
  scheduleGroup(GROUP.ships, events);
  emit("ship-notifications");
}

export function initShips() {
  on("profiles", () => {
    renderShips();
    syncShipNotifications();
  });
  on("notify", () => syncShipNotifications(true));
  on("view", (name) => {
    if (name === "shipsView") renderShips();
  });
  setInterval(() => {
    if (!$("shipsView").classList.contains("none")) renderShips();
  }, 60000);
  syncShipNotifications();
}
