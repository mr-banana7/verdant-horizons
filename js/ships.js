// Altro › Navi (M28): state, condition, position and current flight of the company's ships, and an
// alert before arrival. Data from FIO /ship/ships and /ship/flights (fields checked on real
// responses, 9 Dec 2026). Nothing is guessed: a missing field says "dato non disponibile".
// Cargo and fuel are joined to /storage by the verified store IDs and common AddressableId (M28 v53).
import { emit, on } from "./state.js";
import { activeProfile } from "./store.js";
import { $, code, escapeHTML, isTicker, money } from "./util.js";
import { fioTime, leadText, refreshFromFio } from "./queues.js";
import { GROUP, scheduleGroup, settings } from "./notify.js";

const OLD_MS = 3 * 3600e3; // FIO data older than this are called old
const num = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const text = (v) => (typeof v === "string" && v.trim() && v.length <= 80 ? v.trim() : null);

const nonnegative = (v) => {
  const n = num(v);
  return n !== null && n >= 0 ? n : null;
};

function readStore(s) {
  const items = Array.isArray(s.StorageItems) ? s.StorageItems.map((i) => ({
    ticker: code(i?.MaterialTicker),
    amount: nonnegative(i?.MaterialAmount),
    weight: nonnegative(i?.MaterialWeight),
    volume: nonnegative(i?.MaterialVolume),
  })) : null;
  return {
    id: text(s.StorageId),
    address: text(s.AddressableId),
    seenAt: fioTime(s.Timestamp),
    weight: nonnegative(s.WeightLoad),
    weightCapacity: nonnegative(s.WeightCapacity),
    volume: nonnegative(s.VolumeLoad),
    volumeCapacity: nonnegative(s.VolumeCapacity),
    items,
  };
}

// A fuel capacity is limited by both dimensions, not by the largest of the two.
function fuelCapacity(store, unit) {
  if (!unit || store.weightCapacity === null || store.volumeCapacity === null ||
      unit.weight === null || unit.volume === null) return null;
  const limits = [];
  if (unit.weight > 0) limits.push(store.weightCapacity / unit.weight);
  if (unit.volume > 0) limits.push(store.volumeCapacity / unit.volume);
  if (!limits.length) return null;
  const capacity = Math.min(...limits);
  const nearest = Math.round(capacity);
  // FIO unit sizes may carry float32 rounding noise. Snap only near an integer,
  // within two relative float32 ulps; otherwise keep the conservative floor.
  const tolerance = Math.max(1e-8, Math.abs(capacity) * 2 ** -22);
  return Math.abs(capacity - nearest) <= tolerance ? nearest : Math.floor(capacity);
}

function readFuel(store, ticker, units) {
  if (!store) return null;
  const items = store.items;
  const matches = items?.filter((i) => i.ticker === ticker) || [];
  const item = matches.length === 1 && items.length === 1 ? matches[0] : null;
  const empty = Array.isArray(items) && !items.length && store.weight === 0 && store.volume === 0;
  // Unit dimensions may be read from another tank of the same fuel in this same FIO response.
  const unit = item && item.weight !== null && item.volume !== null ? item : units.get(ticker);
  return {
    amount: item ? item.amount : empty ? 0 : null,
    capacity: fuelCapacity(store, unit),
    seenAt: store.seenAt,
  };
}

function shipStores(ship, storage, units) {
  const specs = [["cargo", ship.StoreId, "SHIP_STORE"], ["sf", ship.StlFuelStoreId, "STL_FUEL_STORE"], ["ff", ship.FtlFuelStoreId, "FTL_FUEL_STORE"]];
  const matched = {};
  for (const [key, rawId, type] of specs) {
    const id = text(rawId);
    const candidates = id ? storage.filter((s) => text(s.StorageId) === id && s.Type === type) : [];
    matched[key] = candidates.length === 1 && text(candidates[0].AddressableId) ? readStore(candidates[0]) : null;
  }
  const addresses = new Set(Object.values(matched).filter(Boolean).map((s) => s.address));
  if (addresses.size > 1) return { cargo: null, sf: null, ff: null, storesMismatch: true };
  return { cargo: matched.cargo, sf: readFuel(matched.sf, "SF", units), ff: readFuel(matched.ff, "FF", units), storesMismatch: false };
}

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
export function buildShips(ships, flights, storage) {
  const stores = storage?.status === 200 && Array.isArray(storage.data) ? storage.data.filter((s) => s && typeof s === "object") : [];
  const units = new Map();
  const conflicting = new Set();
  for (const s of stores) {
    const ticker = s.Type === "STL_FUEL_STORE" ? "SF" : s.Type === "FTL_FUEL_STORE" ? "FF" : null;
    if (!ticker) continue;
    for (const i of readStore(s).items || []) {
      if (i.ticker !== ticker || i.weight === null || i.volume === null) continue;
      const previous = units.get(ticker);
      if (previous && (previous.weight !== i.weight || previous.volume !== i.volume)) conflicting.add(ticker);
      units.set(ticker, i);
    }
  }
  for (const ticker of conflicting) units.delete(ticker);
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
              ...shipStores(s, stores, units),
            };
          })
      : [];
  return { syncedAt: new Date().toISOString(), shipsStatus: ships?.status ?? 0, flightsStatus: flights?.status ?? 0, storageStatus: storage?.status ?? 0, ships: list };
}

const clock = (t, now) => {
  const d = new Date(t);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  return d.toLocaleString("it-IT", sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
function span(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return `${d?d+" g ":""}${h} h ${String(m%60).padStart(2,"0")} min`;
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
  const arrival = f.arrival === null ? "dato non disponibile" : escapeHTML(clock(f.arrival,now));
  const left=f.arrival===null?"Dato non disponibile":f.arrival>now?span(f.arrival-now):"Orario previsto già passato";
  const dep=f.departure===null?"dato non disponibile":escapeHTML(clock(f.departure,now));
  const segmentName=type=>type==="TAKE_OFF"?"Decollo":type==="TRANSIT"?"Transito":type||"?";
  const seg = f.segments.length
    ? f.segments.map((s,i)=>`<li${i===f.segment?' class="seg-now"':""}>${i===f.segment?"▸ ":""}${escapeHTML(segmentName(s.type))} · carburante ${s.fuel===null?"n.d.":escapeHTML(money(s.fuel))} · danno ${s.damage===null?"n.d.":escapeHTML(money(s.damage*100)+"%")}</li>`).join("")
    : "";
  const cur=Number.isInteger(f.segment)&&f.segment>=0&&f.segment<f.segments.length?`${f.segment+1}/${f.segments.length} · ${escapeHTML(segmentName(f.segments[f.segment].type))}`:"dato non disponibile";
  return `<div class="ship-route"><b>${route}</b><div class="ship-flight-grid"><div><span class="mini">Partenza</span><strong>${dep}</strong></div><div><span class="mini">Arrivo previsto</span><strong>${arrival}</strong></div><div><span class="mini">All'arrivo</span><strong class="ship-countdown">${escapeHTML(left)}</strong></div><div><span class="mini">Tappa FIO</span><strong>${cur}</strong></div></div>${f.aborted?'<div class="neg">⚠ Volo interrotto</div>':""}${f.arrival!==null&&f.arrival<=now?'<div class="mini">Dati vecchi o nave già arrivata: controlla in gioco.</div>':""}</div>${seg?`<details class="info" data-ship-segments="${escapeHTML(ship.registration||"")}"><summary>Tappe (danno in %; carburante: valore grezzo di FIO)</summary><ul>${seg}</ul></details>`:""}`;
}

const quantity = (n) => n === null || n === undefined ? "—" : money(n).replace(/,00$/, "");
// Display one decimal conservatively near the limits: 499.98/500 is not full.
function percentage(pct) {
  if(pct>0&&pct<0.1)return "<0,1%";
  if(pct>99.9&&pct<100)return ">99,9%";
  return money(pct).replace(/,00$/,"")+"%";
}
function meter(label,pct,cls="") {
  const width=Math.max(0,Math.min(100,pct));
  return `<div class="queue-bar ${cls}" role="progressbar" aria-label="${label}" aria-valuenow="${width}" aria-valuemin="0" aria-valuemax="100"><div style="width:${width}%"></div></div>`;
}
function loadBar(label, amount, capacity, unit) {
  const pct=Number.isFinite(amount)&&amount>=0&&Number.isFinite(capacity)&&capacity>0&&Number.isFinite(amount/capacity*100)?amount/capacity*100:null;
  // Initial visual thresholds discussed in M70; no alerts, no persistence or automatic actions.
  const fuel=label==="SF"||label==="FF";
  const cls=fuel&&pct!==null?(pct===0?"neg":pct<20?"soon":""):"";
  return `<div class="ship-load"><div class="ship-load-label"><span>${label}</span><strong>${quantity(amount)}/${quantity(capacity)} ${unit}</strong></div>${pct===null?'<div class="mini">Dato non disponibile</div>':`<div class="mini ship-percent ${cls}">${escapeHTML(percentage(pct))}</div>${meter(label,pct,cls)}`}</div>`;
}

function storageHtml(ship, data, now) {
  const c = ship.cargo, sf = ship.sf, ff = ship.ff;
  const date = (store) => store?.seenAt ? `${escapeHTML(clock(store.seenAt, now))}${now - store.seenAt > OLD_MS ? " (vecchio)" : ""}` : "non disponibile";
  const items = c?.items;
  const cargo = Array.isArray(items)
    ? items.length
      ? "<ul>" + items.map((i) => `<li>${escapeHTML(isTicker(i.ticker) ? i.ticker : "Materiale non disponibile")} × ${quantity(i.amount)}</li>`).join("") + "</ul>"
      : '<div class="mini">Nessun materiale in stiva.</div>'
    : '<div class="mini">Elenco carico non disponibile.</div>';
  const why = ship.storesMismatch ? "ID delle stive incompatibili: dati non associati." : data.storageStatus !== 200 ? "Magazzini FIO non disponibili: re-importa l’azienda." : "";
  return `<div class="ship-storage"><b>Carico e carburante</b>
<div class="ship-load-grid">${loadBar("Peso", c?.weight, c?.weightCapacity, "t")}
${loadBar("Volume", c?.volume, c?.volumeCapacity, "m³")}
${loadBar("SF", sf?.amount, sf?.capacity, "unità")}
${loadBar("FF", ff?.amount, ff?.capacity, "unità")}</div>
<div class="mini">Dati FIO: carico ${date(c)} · SF ${date(sf)} · FF ${date(ff)}.</div>
${why ? `<div class="mini neg">${escapeHTML(why)}</div>` : ""}
<details class="info" data-ship-cargo="${escapeHTML(ship.registration || "")}"><summary>Elenco carico</summary>${cargo}</details></div>`;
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
  const openCargo = new Set([...target.querySelectorAll("[data-ship-cargo][open]")].map((el) => el.dataset.shipCargo));
  const openSegments = new Set([...target.querySelectorAll("[data-ship-segments][open]")].map(el=>el.dataset.shipSegments));
  target.innerHTML = data.ships.length
    ? data.ships
        .map((s) => {
          const age = ageOf(s, data, now);
          const old = age !== null && age > OLD_MS;
          const c=Number.isFinite(s.condition)&&s.condition>=0&&s.condition<=1?s.condition*100:null;
          const cls=c===null?"":c<50?"neg":c<80?"soon":"";
          return `<section class="recipe-section vh-tile ship-card"><div class="ship-head"><h3>${escapeHTML(s.registration||"Nave senza nome")}</h3><span>${s.flightId?"In viaggio":"A terra"}</span></div><div class="mini">Posizione riportata da FIO: ${s.location?escapeHTML(s.location):s.flightId?"posizione esatta non disponibile":"dato non disponibile"}</div><div class="ship-condition"><span>Condizione</span><strong class="${cls}">${c===null?"dato non disponibile":escapeHTML(percentage(c))}</strong></div>${c===null?"":meter("Condizione",c,cls)}${flightHtml(s,data,now)}${storageHtml(s,data,now)}<button type="button" class="secondary" data-inventory-ship="${escapeHTML(s.cargo?.id||"")}" data-nav="warehousesView">Pianifica carico/scarico</button><div class="mini${old?" neg":""}">Dato FIO di ${escapeHTML(ageText(age))}${old?": vecchio, controlla in gioco":""}</div></section>`;
        })
        .join("")
    : '<div class="recipe-empty">FIO non riporta navi.</div>';
  for (const el of target.querySelectorAll("[data-ship-cargo]")) if (openCargo.has(el.dataset.shipCargo)) el.open = true;
  for(const el of target.querySelectorAll("[data-ship-segments]"))if(openSegments.has(el.dataset.shipSegments))el.open=true;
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
  $("shipsFioRefresh").addEventListener("click", () => refreshFromFio($("shipsMeta"),renderShips));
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
