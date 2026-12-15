// M91. Only identifiers and types verified on actual FIO responses (M28/M38).
// Unmatched STORE is neither a base nor a verified rental. Never infer unloading.
import { isTicker } from "./ticker.js";
const finite=x=>Number.isFinite(x)&&x>=0;
export function inventoryScopes(profile){
  const entries=[];
  for(const b of profile?.fioSnapshot?.bases||[])
    for(const s of b.stores||[])entries.push({kind:s.siteVerified===true?"base":"unknown",siteId:b.siteId,place:b.planet,store:s});
  for(const s of profile?.fioSnapshot?.unassignedStores||[])entries.push({kind:"unknown",siteId:null,place:s.name,store:s});
  for(const ship of profile?.fioShips?.ships||[])if(ship.cargo)
    entries.push({kind:"ship",siteId:null,place:ship.location,ship:ship.registration,store:{...ship.cargo,units:ship.cargo.items||[],complete:Array.isArray(ship.cargo.items)&&ship.cargo.items.every(x=>isTicker(x.ticker)&&finite(x.amount))}});
  const count=new Map();for(const e of entries)if(e.store.id)count.set(e.store.id,(count.get(e.store.id)||0)+1);
  // A repeated physical id may be a conflicting association. Display only
  // once and never use its capacity or stock as a verified aggregate.
  const seen=new Set(), result=[];
  for(const e of entries){
    const id=e.store.id;
    if(id&&seen.has(id))continue;
    if(id)seen.add(id);
    const ambiguous=!id||count.get(id)>1;
    result.push({...e,kind:ambiguous?"unknown":e.kind,ambiguous,store:{...e.store,complete:!ambiguous&&e.store.complete===true}});
  }
  return result;
}
