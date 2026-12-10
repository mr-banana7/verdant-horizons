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
  if (line.efficiency === 0) return { building: line.building, state: "ferma", stoppedEfficiency: true, revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded: 0 };
  // Only definite or estimated future work belongs in the forecast. Keep unknown recurrence explicit.
  const active = line.orders.filter((o) => !o.halted && !(o.recurringKnown === true && o.recurring === false && o.started && (o.completion ?? o.started + o.durationMs) <= now));
  const finishedExcluded = line.orders.filter((o) => !o.halted && o.recurringKnown === true && o.recurring === false && o.started && (o.completion ?? o.started + o.durationMs) <= now).length;
  if (!active.length) return { building: line.building, state: "ferma", revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded };
  const s = scheduleLine({ ...line, orders: active }, now);
  const recurringFlags = {
    yes: active.filter((o) => o.recurringKnown === true && o.recurring === true).length,
    no: active.filter((o) => o.recurringKnown === true && o.recurring === false).length,
    unknown: active.filter((o) => o.recurringKnown !== true).length,
  };
  // Incomplete recurrence data cannot establish the full round: use the finite period as an estimate.
  const recurring = recurringFlags.unknown === 0 && recurringFlags.yes > 0;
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
    state: recurring ? "giro" : recurringFlags.unknown ? "ricorrenza non disponibile: periodo non ricorrente (stima)" : "fino alla fine degli ordini",
    recurring,
    recurringFlags,
    finishedExcluded,
    mixed: recurring && active.some((o) => !o.recurring), // the round counts also orders that in the game run once
    period,
    revenue: revenue * k,
    materials: materials * k,
    orders: counted,
    running: runningCounted, // in progress orders are counted whole (also the materials already spent)
    excluded,
  };
}

/** Workers of a base, per day: selected needs at Ask. Never present incomplete costs as zero. */
export function workersCost(base, price, counts) {
  if (!Array.isArray(base.workers?.types) || !base.workers.types.length) return null;
  let cost = 0;
  const missing = new Set();
  const invalid = new Set();
  const per = new Map();
  let incomplete = !!base.workers.incomplete;
  let available = 0;
  let selected = 0;
  for (const t of base.workers.types) {
    if (!Array.isArray(t.needs) || !Number.isFinite(t.population) || t.population < 0) {
      incomplete = true;
      continue;
    }
    if (t.population > 0 && (t.needsIncomplete || !t.needs.length)) incomplete = true;
    if (t.population === 0) continue;
    for (const n of t.needs) {
      available++;
      if (!counts(n)) continue;
      selected++;
      // A reported zero with positive per-100 demand and population is inconsistent, not a free need.
      if (!Number.isFinite(n.perInterval) || n.perInterval < 0 ||
          (n.perInterval === 0 && n.per100 > 0)) {
        invalid.add(n.ticker);
        continue;
      }
      if (n.perInterval > 0) per.set(n.ticker, (per.get(n.ticker) || 0) + n.perInterval);
    }
  }
  const counted = [];
  for (const [ticker, perInterval] of per) {
    const v = price(ticker, "ask");
    if (v === null || v === undefined || !Number.isFinite(v)) missing.add(ticker);
    else {
      cost += perInterval * (DAY / WORKER_INTERVAL_MS) * v;
      counted.push(ticker);
    }
  }
  return {
    cost: incomplete || missing.size || invalid.size ? null : cost,
    missing: [...missing].sort(),
    invalid: [...invalid].sort(),
    counted: counted.sort(),
    incomplete,
    noneSelected: available > 0 && selected === 0,
  };
}

/** The whole company: net is unknown if any required worker cost is unknown. */
export function autoBalance(snapshot, now, price, counts) {
  const bases = (snapshot?.bases || []).map((b) => {
    const lines = b.lines.map((l) => lineLedger(l, now, price));
    const w = workersCost(b, price, counts);
    const revenue = lines.reduce((a, l) => a + l.revenue, 0);
    const materials = lines.reduce((a, l) => a + l.materials, 0);
    const workers = w?.cost ?? null;
    return {
      planet: b.planet,
      lines,
      revenue,
      materials,
      workers,
      workersMissing: w?.missing || [],
      workersInvalid: w?.invalid || [],
      workersCounted: w?.counted || [],
      workersIncomplete: !w || w.incomplete,
      workersNoneSelected: !!w?.noneSelected,
      net: workers === null ? null : revenue - materials - workers,
    };
  });
  const sum = (k) => bases.reduce((a, b) => a + (b[k] ?? 0), 0);
  const basesWithoutWorkers = bases.filter((b) => b.workers === null).length;
  return {
    bases,
    total: {
      revenue: sum("revenue"),
      materials: sum("materials"),
      workers: basesWithoutWorkers ? null : sum("workers"),
      net: basesWithoutWorkers ? null : sum("net"),
      basesWithoutWorkers,
      workersCounted: [...new Set(bases.flatMap((b) => b.workersCounted))].sort(),
      workersNoneSelected: bases.length > 0 && bases.every((b) => b.workersNoneSelected),
    },
  };
}
