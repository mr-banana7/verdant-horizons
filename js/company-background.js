import { activeProfile, commitProfiles } from "./store.js";
import { buildSnapshot, retainCollections } from "./fio-snapshot.js";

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
  next.collections.production.attemptedAt=at;
  if(next.collections.production.importedAt!==null)next.collections.production.importedAt=at;
  p.fioSnapshot=retainCollections(next,snap,{background:true});
  p.fioSnapshot.syncedAt=new Date(at).toISOString();
  p.fioSyncedAt=p.fioSnapshot.syncedAt;
  p.inventoryRevision=(Number.isSafeInteger(p.inventoryRevision)&&p.inventoryRevision>=0?p.inventoryRevision:0)+1;
  commitProfiles();
  return true;
}
