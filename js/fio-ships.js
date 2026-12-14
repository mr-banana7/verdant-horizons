import { code } from "./data-values.js";
import { fioTime } from "./fio-snapshot.js";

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
