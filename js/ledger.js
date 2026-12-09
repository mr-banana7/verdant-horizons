// M7: automatic balance per base from the real FIO queues. Pure calculation, no DOM.
// ESTIMATE: orders as FIO sees them (running and queued), outputs at Bid, inputs at Ask, workers' needs at Ask.
// Excluded: fuel, trips, repairs, fees. Missing price: the order stays out of the totals and is listed.
// The duration of each order is the one FIO sends (already the real one, efficiency included): the
// efficiency is NOT applied again (answer of the user, 9 Dec 2026).
import { scheduleLine, WORKER_INTERVAL_MS } from "./queues.js";

const DAY = 86400e3;
export const MIN_PERIOD_MS = DAY; // lines without recurring orders: shorter periods are diluted over 24 h, not stretched

/** Revenue and materials of one order (one run), or {missing: [tickers]} when a price is missing. */
function orderValue(order, price) {
  const missing = new Set();
  let revenue = 0, materials = 0;
  for (const p of order.outputs) {
    const v = price(p.ticker, "bid");
    if (v === null || v === undefined || !Number.isFinite(v)) missing.add(p.ticker);
    else revenue += p.amount * v;
  }
  for (const p of order.inputs) {
    const v = price(p.ticker, "ask");
    if (v === null || v === undefined || !Number.isFinite(v)) missing.add(p.ticker);
    else materials += p.amount * v;
  }
  return missing.size ? { missing: [...missing] } : { revenue, materials };
}

/**
 * One line. With recurring orders the line never ends: the period is one full round of its orders
 * (sum of durations / buildings, never shorter than the longest order) and the figures are those of
 * one round. Without recurring orders the period goes from now to the end of the last order (at
 * least 24 h: a line ending in 30 minutes is worth its revenue / 24 h) and every order, running or
 * queued, counts whole. Per day = total / days of the period.
 */
export function lineLedger(line, now, price) {
  const active = line.orders.filter((o) => !o.halted);
  if (!active.length) return { building: line.building, state: "ferma", revenue: 0, materials: 0, orders: 0, excluded: [] };
  const s = scheduleLine(line, now);
  const recurring = active.some((o) => o.recurring);
  const sum = active.reduce((a, o) => a + o.durationMs, 0);
  const period = recurring ? Math.max(sum / s.slots, ...active.map((o) => o.durationMs)) : Math.max(s.lastEnd - now, MIN_PERIOD_MS);
  if (!(period > 0)) return { building: line.building, state: "ferma", revenue: 0, materials: 0, orders: 0, excluded: [] };
  let revenue = 0, materials = 0, counted = 0, runningCounted = 0;
  const excluded = [];
  for (const o of active) {
    const v = orderValue(o, price);
    if (v.missing) excluded.push({ recipe: o.recipe, missing: v.missing });
    else {
      revenue += v.revenue;
      materials += v.materials;
      counted++;
      if (o.started) runningCounted++;
    }
  }
  const k = DAY / period;
  return {
    building: line.building,
    state: recurring ? "giro" : "fino alla fine degli ordini",
    recurring,
    mixed: recurring && active.some((o) => !o.recurring), // the round counts also orders that in the game run once
    period,
    revenue: revenue * k,
    materials: materials * k,
    orders: counted,
    running: runningCounted, // in progress orders are counted whole (also the materials already spent)
    excluded,
  };
}

/** Workers of a base, per day: the needs the user chose to count (counts(need)), at Ask. null = no workers data. */
export function workersCost(base, price, counts) {
  if (!base.workers) return null;
  let cost = 0;
  const missing = new Set();
  const per = new Map();
  for (const t of base.workers.types)
    for (const n of t.needs) {
      if (!(n.perInterval > 0) || !counts(n)) continue;
      per.set(n.ticker, (per.get(n.ticker) || 0) + n.perInterval);
    }
  for (const [ticker, perInterval] of per) {
    const v = price(ticker, "ask");
    if (v === null || v === undefined || !Number.isFinite(v)) missing.add(ticker);
    else cost += perInterval * (DAY / WORKER_INTERVAL_MS) * v;
  }
  return { cost, missing: [...missing] };
}

/** The whole company: {bases: [...], total}. Net = revenue - materials - workers (null without workers data). */
export function autoBalance(snapshot, now, price, counts) {
  const bases = (snapshot?.bases || []).map((b) => {
    const lines = b.lines.map((l) => lineLedger(l, now, price));
    const w = workersCost(b, price, counts);
    const revenue = lines.reduce((a, l) => a + l.revenue, 0);
    const materials = lines.reduce((a, l) => a + l.materials, 0);
    return {
      planet: b.planet,
      lines,
      revenue,
      materials,
      workers: w ? w.cost : null,
      workersMissing: w ? w.missing : [],
      net: w ? revenue - materials - w.cost : null,
    };
  });
  const sum = (k) => bases.reduce((a, b) => a + (b[k] ?? 0), 0);
  return {
    bases,
    total: { revenue: sum("revenue"), materials: sum("materials"), workers: sum("workers"), net: bases.filter((b) => b.net !== null).reduce((a, b) => a + b.net, 0), basesWithoutWorkers: bases.filter((b) => b.workers === null).length },
  };
}
