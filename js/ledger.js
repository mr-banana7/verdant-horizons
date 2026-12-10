// M7: automatic balance per base from the real FIO queues. Pure calculation, no DOM.
// ESTIMATE: orders as FIO sees them (running and queued), outputs at Bid, inputs at Ask, workers' needs at Ask.
// Excluded: fuel, trips, repairs, fees. Missing price: the order stays out of the totals and is listed.
// The duration of each order is the one FIO sends (already the real one, efficiency included): the
// efficiency is NOT applied again (answer of the user, 9 Dec 2026).
import { WORKER_INTERVAL_MS } from "./queues.js";

const DAY = 86400e3;
export const MIN_PERIOD_MS = DAY; // lines without recurring orders: shorter periods are diluted over 24 h, not stretched

/** Revenue and materials of one order (one run), or {missing: [tickers]} when a price is missing. */
function orderValue(order, price) {
  if (order.partsIncomplete) return {missing:[],reason:"materiali FIO non leggibili"};
  const missing = new Set();
  let revenue = 0, materials = 0;
  for (const p of order.outputs) {
    const v = price(p.ticker, "bid");
    if (v === null || v === undefined || (!Number.isFinite(v) || v < 0)) missing.add(p.ticker);
    else revenue += p.amount * v;
  }
  for (const p of order.inputs) {
    const v = price(p.ticker, "ask");
    if (v === null || v === undefined || (!Number.isFinite(v) || v < 0)) missing.add(p.ticker);
    else materials += p.amount * v;
  }
  return missing.size ? { missing: [...missing] } : { revenue, materials };
}

/** Forecast whole completions from the FIO observation, without reapplying efficiency.
 * Recurring horizon: 24h. Finite queue: until last completion, min 24h.
 * Recurring templates are appended on start (APEX FAQ), not after completion.
 * A matching visible pending template is not duplicated; identity is unavailable.
 */
export function projectLine(line, now) {
  const active = line.orders.filter(o => !o.halted);
  const knownRecurring = o => o.recurringKnown === true && o.recurring === true;
  const flags = {
    yes: active.filter(knownRecurring).length,
    no: active.filter(o => o.recurringKnown === true && o.recurring === false).length,
    unknown: active.filter(o => o.recurringKnown !== true).length,
  };
  const recurring = flags.yes > 0;
  const anchor = Number.isFinite(line.seenAt) && line.seenAt <= now ? line.seenAt : now;
  const running = active.filter(o => o.started);
  const pending = active.filter(o => !o.started).slice();
  const slots = Math.max(line.capacity || 1, running.length, 1);
  const busy = Array(slots).fill(null), done = [];
  let ambiguous = false, truncated = false, past = 0, last = now;
  const signature = o => JSON.stringify([o.recipe, o.durationMs, o.inputs, o.outputs]);
  const hasCopy = new Set(pending.filter(knownRecurring).map(signature));
  const seeded = new Set();
  for (let i=0;i<running.length;i++) {
    const order=running[i], end=order.completion ?? order.started + order.durationMs;
    busy[i]={order,start:order.started,end,fio:true};
    if (knownRecurring(order)) {
      const key=signature(order);
      if (!seeded.has(key) && !hasCopy.has(key)) pending.push(order);
      if (seeded.has(key) || hasCopy.has(key)) ambiguous=true;
      seeded.add(key);
    }
  }
  const cutoff = recurring ? now + DAY : Infinity;
  function start(slot,t) {
    const order=pending.shift();
    if (!order) {busy[slot]=null;return;}
    busy[slot]={order,start:t,end:t+order.durationMs,fio:false};
    if (knownRecurring(order)) pending.push(order);
  }
  for(let i=running.length;i<slots;i++) start(i,anchor);
  let steps=0;
  while(true) {
    let i=-1;
    for(let k=0;k<slots;k++) if(busy[k] && (i<0 || busy[k].end<busy[i].end)) i=k;
    if(i<0 || busy[i].end>cutoff) break;
    if(++steps>10000){truncated=true;break;}
    const item=busy[i];
    if(item.end>now){done.push(item);last=Math.max(last,item.end);}
    else if(!knownRecurring(item.order)) past++;
    start(i,Math.max(anchor,item.end));
  }
  return {done,flags,recurring,period:recurring?DAY:Math.max(DAY,last-now),past,ambiguous,truncated};
}

export function lineLedger(line, now, price) {
  if (line.efficiency === 0) return { building: line.building, state: "ferma", stoppedEfficiency: true, revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded: 0 };
  // No active orders and no unreadable orders: zero production is known independently of efficiency/capacity.
  if (!line.orders.some(o => !o.halted) && line.fioOrders === line.orders.length)
    return { building: line.building, state: "ferma", revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded: 0 };
  const p = projectLine(line, now);
  let revenue=0,materials=0,counted=0,runningCounted=0;
  const excluded=[];
  for(const item of p.done) {
    const v=orderValue(item.order,price);
    if(v.missing) excluded.push({recipe:item.order.recipe,missing:v.missing,reason:v.reason});
    else {revenue+=v.revenue;materials+=v.materials;counted++;if(item.fio)runningCounted++;}
  }
  const k=DAY/p.period;
  const noKnownValues = counted === 0 && (excluded.length || p.truncated || p.flags.unknown || p.ambiguous || (line.fioOrders != null && line.fioOrders !== line.orders.length) || !Number.isFinite(line.efficiency) || line.capacityKnown !== true);
  return {
    building:line.building,
    state:p.recurring?"previsione ricorrente nelle prossime 24 h":p.flags.unknown?"ricorrenza non disponibile: periodo non ricorrente (stima)":p.done.length?"fino alla fine degli ordini":"ferma",
    recurring:p.recurring, recurringFlags:p.flags,
    mixed:p.recurring && (p.flags.no>0 || p.flags.unknown>0),
    period:p.period, revenue:noKnownValues ? null : revenue*k, materials:noKnownValues ? null : materials*k,orders:counted,running:runningCounted,excluded,
    finishedExcluded:p.past, ambiguous:p.ambiguous,truncated:p.truncated,
    partial: !!(excluded.length || p.truncated || p.flags.unknown || p.ambiguous || (line.fioOrders != null && line.fioOrders !== line.orders.length) || !Number.isFinite(line.efficiency) || line.capacityKnown !== true),
    issues: [
      ...(p.flags.unknown ? ["ricorrenza non disponibile"] : []),
      ...(p.ambiguous ? ["identità delle copie ricorrenti non verificabile"] : []),
      ...(p.truncated ? ["limite simulazione raggiunto"] : []),
      ...(line.fioOrders != null && line.fioOrders !== line.orders.length ? ["ordini FIO non leggibili"] : []),
      ...(!Number.isFinite(line.efficiency) ? ["efficienza FIO mancante; durata da ordini"] : []),
      ...(line.capacityKnown !== true ? ["capacità FIO non verificabile: reimporta"] : []),
    ],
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
    if (v === null || v === undefined || (!Number.isFinite(v) || v < 0)) missing.add(ticker);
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
export function autoBalance(snapshot, now, price) {
  const bases = (snapshot?.bases || []).map((b) => {
    const lines = b.lines.map((l) => lineLedger(l, now, price));
    const w = workersCost(b, price, () => true);
    const productionUnknown = snapshot.productionStatus !== undefined && snapshot.productionStatus !== 200;
    const subtotal = key => (!lines.length && productionUnknown || lines.length && lines.every(l => l[key] === null)) ? null : lines.reduce((a,l) => a + (l[key] ?? 0),0);
    const revenue = subtotal("revenue");
    const materials = subtotal("materials");
    const workers = w?.cost ?? null;
    const partial = workers === null || lines.some(l => l.partial) || (snapshot.productionStatus !== undefined && snapshot.productionStatus !== 200);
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
      partial,
      productionIncomplete: snapshot.productionStatus !== undefined && snapshot.productionStatus !== 200,
      net: partial ? null : revenue - materials - workers,
    };
  });
  const sum = (k) => !bases.length || bases.every(b => b[k] === null) ? null : bases.reduce((a,b) => a + (b[k] ?? 0),0);
  const basesWithoutWorkers = bases.filter((b) => b.workers === null).length;
  const partial = bases.some(b => b.partial) || !bases.length;
  return {
    bases,
    total: {
      revenue: sum("revenue"),
      materials: sum("materials"),
      workers: basesWithoutWorkers ? null : sum("workers"),
      net: partial ? null : sum("net"),
      partial,
      productionIncomplete: bases.some(b => b.productionIncomplete),
      partialBases: bases.filter(b => b.partial).map(b => b.planet || "Base"),
      basesWithoutWorkers,
      workersCounted: [...new Set(bases.flatMap((b) => b.workersCounted))].sort(),
      workersNoneSelected: bases.length > 0 && bases.every((b) => b.workersNoneSelected),
    },
  };
}
