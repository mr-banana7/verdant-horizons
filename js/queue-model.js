import { operationalModel } from "./operational-model.js";
import { span } from "./queue-format.js";

const SOON_MS = 2 * 3600e3; // a line free within 2 h is highlighted
function lineState(s, now) {
  if (s.uncertainActive) return {kind:"idle",label:"attivo FIO a 0%: esito incerto",sortKey:Infinity};
  if (s.recurring) return { kind: "", label: "↻ ricorrente", sortKey: Infinity };
  if (s.lastEnd <= now) return { kind: "idle", label: "ferma", sortKey: s.firstIdle };
  if (s.firstIdle <= now) return { kind: "idle", label: "edificio senza ordini", sortKey: s.firstIdle };
  const left = s.firstIdle - now;
  return { kind: left <= SOON_MS ? "soon" : "", label: "libera fra " + span(left), sortKey: s.firstIdle };
}

export const oldestSeen = (snap) => {
  const t = snap.bases.flatMap((b) => b.lines.map((l) => l.seenAt)).filter(Boolean);
  return t.length ? Math.min(...t) : null;
};

export function allLines(snap, now, preferences, model=operationalModel(snap,preferences,now)) {
  return model.bases.flatMap(b=>b.records.map((r,lineIndex)=>({
    base:b.base,line:r.line,s:r.s,deadlines:r.deadlines,
    state:r.line.stale===true?{kind:"",label:"ultima coda conservata, disponibilità ignota",sortKey:Infinity}:r.line.ordersKnown!==true?{kind:"idle",label:"ordini non disponibili",sortKey:Infinity}:r.line.fioOrders!==r.line.orders.length?{kind:"",label:"coda incompleta: disponibilità ignota",sortKey:Infinity}:lineState(r.s,now),
    title:r.line.building+(b.base.planet?" · "+b.base.planet:""),
    warnings:r.warnings,hasWorkers:b.hasWorkers,idle:r.idle,operational:b,
    detailKey:JSON.stringify([b.base.siteId,b.base.planet,lineIndex])
  })));
}
