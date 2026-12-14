import { activeProfile, commitProfiles } from "./store.js";
import { buildSnapshot } from "./fio-snapshot.js";

/**
 * Production read by the background check while the app was closed: rebuild the snapshot with it,
 * keeping bases and stocks from the last import.
 */
export function applyBackgroundProduction(raw, at) {
  const p = activeProfile();
  const snap = p?.fioSnapshot;
  if (!snap || !Array.isArray(raw) || !(at > new Date(snap.syncedAt).getTime())) return false;
  const next = buildSnapshot(p.fioSites || [], { status: 0 }, { status: 200, data: raw });
  for(const b of next.bases) for(const line of b.lines) line.observedAt=at;
  for (const b of next.bases) {
    const old = snap.bases.find(x=>b.siteId&&x.siteId?x.siteId===b.siteId:!!b.planet&&x.planet===b.planet);
    if (old) Object.assign(b, { stocks: old.stocks, stocksKnown: old.stocksKnown, stocksObservationComplete:old.stocksObservationComplete, stores:old.stores, workers: old.workers ?? null });
  }
  next.bases.push(...snap.bases.filter((o) => o.stocksKnown && !next.bases.some(b=>b.siteId&&o.siteId?b.siteId===o.siteId:b.planet===o.planet)));
  p.fioSnapshot = { ...next, syncedAt: new Date(at).toISOString(), storageStatus: snap.storageStatus, workforceStatus: snap.workforceStatus };
  commitProfiles();
  return true;
}
