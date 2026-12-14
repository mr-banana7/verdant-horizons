import { demandComplete } from "./workforce-domain.js";
import { scheduleLine, lineDeadlines } from "./production-events.js";
import { stockWarnings } from "./stock-forecast.js";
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

export function allLines(snap, now) {
  if (!snap) return [];
  const since = new Date(snap.syncedAt).getTime();
  return snap.bases.flatMap((b) => {
    const warnings = stockWarnings(b, now, since);
    return b.lines.map((line) => {
      const s = scheduleLine(line, now, since);
      return { base: b, line, s, deadlines: lineDeadlines(line,s,now), state: line.ordersKnown!==true ? {kind:"idle",label:"ordini non disponibili",sortKey:Infinity} : lineState(s, now), title: line.building + (b.planet ? " · " + b.planet : ""), warnings: warnings.filter((w) => w.line === line), hasWorkers: !!b.workers && !b.workers.incomplete && !!b.workers.types?.length && b.workers.types.every(demandComplete) };
    });
  });
}

