// M7: automatic balance per base from the real FIO queues. Pure calculation, no DOM.
// ESTIMATE: orders as FIO sees them (running and queued), outputs at Bid, inputs at Ask, workers' needs at Ask.
// Excluded: fuel, trips, repairs, fees. Missing price: the order stays out of the totals and is listed.
// The duration of each order is the one FIO sends (already the real one, efficiency included): the
// efficiency is NOT applied again (answer of the user, 9 Dec 2026).
import { WORKER_INTERVAL_MS, productionEvents, demandComplete } from "./queues.js";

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

/** Ledger view of the shared events, with its own horizon and day normalization. */
export function projectLine(line, now, observedAt = null) {
  const recurring=line.orders.some(o=>!o.halted&&o.recurringKnown===true&&o.recurring===true);
  const p=productionEvents(line,now,recurring?now+DAY:Infinity,observedAt);
  const done=p.items.filter(it=>!it.uncertain&&it.end>now&&(!recurring||it.end<=now+DAY));
  const last=done.reduce((t,it)=>Math.max(t,it.end),now);
  const past=p.items.filter(it=>!it.uncertain&&it.end<=now&&!(it.order.recurringKnown===true&&it.order.recurring===true)).length;
  return {...p,done,past,horizon:recurring?DAY:last-now,period:recurring?DAY:Math.max(DAY,last-now)};
}

export function lineLedger(line, now, price, observedAt = null) {
  const ordersComplete=line.ordersKnown===true&&line.fioOrders===line.orders.length;
  if (ordersComplete && line.efficiency === 0 && !line.orders.some(o=>!o.halted&&o.started))
    return { building: line.building, state: "ferma", stoppedEfficiency: true, revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded: 0 };
  // No active orders and no unreadable orders: zero production is known independently of efficiency/capacity.
  if (ordersComplete && !line.orders.some(o => !o.halted))
    return { building: line.building, state: "ferma", revenue: 0, materials: 0, orders: 0, excluded: [], finishedExcluded: 0 };
  const p = projectLine(line, now, observedAt);
  let revenue=0,materials=0,counted=0,runningCounted=0;
  const excluded=[];
  for(const item of p.done) {
    const v=orderValue(item.order,price);
    if(v.missing) excluded.push({recipe:item.order.recipe,missing:v.missing,reason:v.reason});
    else {revenue+=v.revenue;materials+=v.materials;counted++;if(item.fio)runningCounted++;}
  }
  const k=DAY/p.period;
  const noKnownValues = counted === 0 && (excluded.length || p.truncated || p.flags.unknown || p.ambiguous || p.uncertainActive || !ordersComplete || (!Number.isFinite(line.efficiency) || line.efficiency < 0) || line.capacityKnown !== true);
  return {
    building:line.building,
    state:p.uncertainActive?"attivi FIO a efficienza zero: completamento non verificabile":p.recurring?p.done.length?"previsione ricorrente nelle prossime 24 h":"previsione prossime 24 h: nessun completamento, non redditività a regime":p.flags.unknown?"ricorrenza non disponibile: periodo non ricorrente (stima)":p.done.length?"fino alla fine degli ordini":"ferma",
    recurring:p.recurring, recurringFlags:p.flags,
    mixed:p.recurring && (p.flags.no>0 || p.flags.unknown>0),
    period:p.period, horizon:p.horizon, revenue:noKnownValues ? null : revenue*k, materials:noKnownValues ? null : materials*k,orders:counted,running:runningCounted,excluded,
    finishedExcluded:p.past, ambiguous:p.ambiguous,truncated:p.truncated,
    partial: !!(excluded.length || p.truncated || p.flags.unknown || p.ambiguous || p.uncertainActive || !ordersComplete || (!Number.isFinite(line.efficiency) || line.efficiency < 0) || line.capacityKnown !== true),
    issues: [
      ...(p.flags.unknown ? ["ricorrenza non disponibile"] : []),
      ...(p.ambiguous ? ["identità delle copie ricorrenti non verificabile; nessuna copia aggiunta se altre ricorrenze sono visibili"] : []),
      ...(p.uncertainActive ? ["ordine attivo con efficienza 0%: esito e durata non verificati"] : []),
      ...(p.truncated ? ["limite simulazione raggiunto"] : []),
      ...(!ordersComplete ? ["lista ordini FIO assente o incompleta: reimporta"] : []),
      ...((!Number.isFinite(line.efficiency) || line.efficiency < 0) ? ["efficienza FIO mancante; durata da ordini"] : []),
      ...(line.capacityKnown !== true ? ["capacità FIO non verificabile: reimporta"] : []),
    ],
  };
}

/** M59: shared cost assumption for one type in one base.
 * quantity(n) is theoretical daily demand, per population or per building.
 * Only 100% observed needs are included at their full theoretical amount.
 * A 0% or intermediate satisfaction does not prove consumption, even if stock is known.
 */
export function estimateWorkerType(t, quantity, price, {complete = true, eligible = true, observationComplete = true, counts = () => true} = {}) {
  const details = [], missing = [], invalid = [], uncertain = [], counted = [];
  let theoretical = 0, subtotal = 0, known = 0;
  for (const n of t?.needs || []) {
    if (!counts(n)) continue;
    const raw = quantity(n);
    const amount = Number.isFinite(raw) && raw >= 0 ? raw : null;
    const ask = amount > 0 ? price(n.ticker, "ask") : null;
    const full = amount === null ? null : amount === 0 ? 0 : Number.isFinite(ask) && ask >= 0 ? amount * ask : null;
    const satisfied = eligible && n.satisfaction?.status === "valido" && n.satisfaction.value === 1;
    const cost = amount === 0 || satisfied ? full : null;
    const reason = amount === null ? "fabbisogno FIO mancante o incoerente" :
      full === null ? "prezzo Ask mancante" : amount === 0 ? "fabbisogno zero noto" :
      satisfied ? "100% FIO: ipotesi di fabbisogno pieno" : "soddisfazione non piena o ignota: consumo non determinabile";
    if (amount === null) invalid.push(n.ticker);
    else if (full === null) missing.push(n.ticker);
    else theoretical += full;
    if (amount > 0 && !satisfied) uncertain.push(n.ticker);
    if (cost !== null) {
      subtotal += cost; known++;
      if (amount > 0) counted.push(n.ticker);
    }
    details.push({ticker:n.ticker,type:t.type,amount,cost,theoretical:full,reason,relevant:true,chosen:true});
  }
  const theoryKnown = complete && !missing.length && !invalid.length;
  const costKnown = theoryKnown && eligible && observationComplete && !uncertain.length;
  return {cost:costKnown ? subtotal : null, theoretical:theoryKnown ? theoretical : null,
    subtotal:known || costKnown ? subtotal : null, missing, invalid, uncertain, counted, details,
    incomplete:!complete || !eligible || !observationComplete};
}

/** Combine categories inside one base, without inventing costs for an absent category. */
export function combineWorkerCosts(parts, incomplete = false) {
  const distinct = key => [...new Set(parts.flatMap(p => p[key] || []))].sort();
  const sumComplete = key => incomplete || parts.some(p => p[key] === null) ? null : parts.reduce((s,p) => s + p[key],0);
  const known = parts.filter(p => p.subtotal !== null);
  return {cost:sumComplete("cost"), theoretical:sumComplete("theoretical"),
    subtotal:known.length ? known.reduce((s,p) => s+p.subtotal,0) : parts.length || incomplete ? null : 0,
    missing:distinct("missing"), invalid:distinct("invalid"), uncertain:distinct("uncertain"), counted:distinct("counted"),
    details:parts.flatMap(p=>p.details || []), incomplete:incomplete || parts.some(p=>p.incomplete)};
}

/** Daily estimate per actual population. No simulation preferences enter automatic balance. */
export function workersCost(base, price, counts = () => true) {
  if (!Array.isArray(base.workers?.types) || !base.workers.types.length) return null;
  let incomplete = !!base.workers.incomplete;
  const parts = [];
  let available = 0, selected = 0;
  for (const t of base.workers.types) {
    if (!Number.isFinite(t.population) || t.population < 0 || !Array.isArray(t.needs)) { incomplete = true; continue; }
    if (t.population === 0) continue;
    available += t.needs.length;
    selected += t.needs.filter(counts).length;
    parts.push(estimateWorkerType(t, n => Number.isFinite(n.perInterval) && n.perInterval >= 0 &&
      !(n.perInterval === 0 && n.per100 > 0) ? n.perInterval * (DAY / WORKER_INTERVAL_MS) : null,
      price, {complete:demandComplete(t), counts}));
  }
  return {...combineWorkerCosts(parts,incomplete), noneSelected:available > 0 && selected === 0};
}

/** The whole company: net is unknown if any required worker cost is unknown. */
export function autoBalance(snapshot, now, price) {
  const bases = (snapshot?.bases || []).map((b) => {
    const lines = b.lines.map((l) => lineLedger(l, now, price, Date.parse(snapshot.syncedAt)));
    const w = workersCost(b, price, () => true);
    const productionUnknown = snapshot.productionStatus !== 200 || snapshot.productionComplete !== true;
    const subtotal = key => (!lines.length && productionUnknown || lines.length && lines.every(l => l[key] === null)) ? null : lines.reduce((a,l) => a + (l[key] ?? 0),0);
    const revenue = subtotal("revenue");
    const materials = subtotal("materials");
    const workers = w?.cost ?? null;
    const partial = workers === null || lines.some(l => l.partial) || productionUnknown;
    return {
      planet: b.planet,
      lines,
      revenue,
      materials,
      workers,
      workersSeenAt: b.workers?.seenAt ?? null,
      workersTheoretical: w?.theoretical ?? null,
      workersSubtotal: w?.subtotal ?? null,
      workersUncertain: w?.uncertain || [],
      workersMissing: w?.missing || [],
      workersInvalid: w?.invalid || [],
      workersCounted: w?.counted || [],
      workersIncomplete: !w || w.incomplete,
      workersNoneSelected: !!w?.noneSelected,
      partial,
      productionIncomplete: productionUnknown,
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
      workersTheoretical: bases.some(b=>b.workersTheoretical===null) ? null : sum("workersTheoretical"),
      workersSubtotal: sum("workersSubtotal"),
      workersUncertain: [...new Set(bases.flatMap(b=>b.workersUncertain))].sort(),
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
