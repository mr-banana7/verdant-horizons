import { WORKER_INTERVAL_MS } from "./workforce-domain.js";

// ---- Scheduling ----

/** Shared production events: same observation, slots and chronology in all views.
 * Durations already include FIO efficiency. No material-availability simulation.
 * For an observed running recurrence its next copy may already be visible.
 * recurrenceIdentity is an internal, VERIFIED linkage only, never inferred from
 * matching recipes or raw unverified FIO fields. With no link and pending
 * recurring orders, keep every visible order, do not add a speculative copy;
 * mark the forecast uncertain (one conservative scenario, not an identity claim).
 */
export function productionEvents(line, now, horizon = now + 14 * WORKER_INTERVAL_MS, observedAt = null) {
  const active = line.orders.filter(o => !o.halted);
  const rec = o => o.recurringKnown === true && o.recurring === true;
  const flags = { yes:active.filter(rec).length, no:active.filter(o=>o.recurringKnown===true&&o.recurring===false).length, unknown:active.filter(o=>o.recurringKnown!==true).length };
  const recurring = flags.yes > 0;
  const anchor = [line.seenAt,line.observedAt,observedAt].find(t=>Number.isFinite(t)&&t<=now) ?? now;
  const running=active.filter(o=>o.started), pending=active.filter(o=>!o.started);
  const queue=pending.map(order=>({order,again:false}));
  const slots=Math.max(line.capacity||1,running.length,1);
  const busy=Array(slots).fill(null), idle=Array(slots).fill(anchor), items=[];
  let ambiguous=false,truncated=false, uncertainActive=false;
  const stopped=line.efficiency===0;
  for(let i=0;i<running.length;i++){
    const order=running[i],end=order.completion??order.started+order.durationMs;
    const it={order,slot:i,start:order.started,end,fio:true,again:false,uncertain:stopped};
    items.push(it);busy[i]=it;
    if(it.uncertain) uncertainActive=true;
    if(!stopped&&rec(order)){
      const key=order.recurrenceIdentity;
      const candidates=pending.filter(rec);
      const linked=key!=null&&candidates.some(o=>o.recurrenceIdentity===key);
      const unknown=candidates.some(o=>key==null||o.recurrenceIdentity==null);
      if(!linked&&unknown) ambiguous=true;
      else if(!linked) { queue.push({order,again:true}); if(key==null) ambiguous=true; }
    }
  }
  function start(slot,t){
    if(stopped||!queue.length||t>horizon){busy[slot]=null;idle[slot]=t;return;}
    const {order,again}=queue.shift();
    const it={order,slot,start:t,end:t+order.durationMs,fio:false,again};
    items.push(it);busy[slot]=it;
    if(rec(order)) queue.push({order,again:true});
  }
  for(let i=running.length;i<slots;i++) start(i,anchor);
  let steps=0;
  while(true){
    let i=-1;
    for(let k=0;k<slots;k++) if(busy[k]&&!busy[k].uncertain&&(i<0||busy[k].end<busy[i].end)) i=k;
    if(i<0||busy[i].end>horizon)break;
    if(++steps>10000){truncated=true;break;}
    start(i,Math.max(anchor,busy[i].end));
  }
  return {items:items.sort((a,b)=>a.end-b.end||a.start-b.start||a.slot-b.slot),flags,recurring,slots,idle,ambiguous,truncated,uncertainActive,stopped,running:running.length,queued:pending.length,halted:line.orders.length-active.length};
}

/** Scheduling summary for notifications, based on the same production events. */
export function scheduleLine(line, now, observedAt = null) {
  const p=productionEvents(line,now,line.orders.some(o=>!o.halted&&o.recurringKnown===true&&o.recurring===true)?now+14*WORKER_INTERVAL_MS:Infinity,observedAt);
  const future=p.items.filter(it=>!it.uncertain&&it.end>now);
  const firstIdle=p.stopped?now:p.recurring?Infinity:Math.min(...p.idle);
  const lastEnd=future.length?Math.max(...future.map(it=>it.end)):now;
  return {...p,plan:p.items,firstIdle,lastEnd,recurring:p.recurring&&!p.stopped};
}
export function simulateLine(line, now, observedAt = null) {return productionEvents(line,now,now+14*WORKER_INTERVAL_MS,observedAt).items; }

/** M56: two distinct dates from the shared event engine; never change notification timing.
 * Recurring lines can have spare capacity, but their final completion is not finite.
 */
export function lineDeadlines(line, s, now) {
  const unknown = {first:null,last:null,recurring:false};
  if (line.stale === true || line.ordersKnown !== true || (Number.isFinite(line.fioOrders) && line.fioOrders !== line.orders.length) ||
      line.capacityKnown !== true || !Number.isInteger(line.capacity) || line.capacity <= 0 ||
      s.truncated || s.uncertainActive) return {...unknown,recurring:s.recurring};
  if (s.halted || s.flags.unknown || (line.orders.length && !Number.isFinite(line.efficiency))) return {...unknown,recurring:s.recurring};
  if (s.stopped && s.queued) return unknown;
  const ends = Array(s.slots).fill(now);
  for (const event of s.items) {
    if (!Number.isFinite(event.end) || event.uncertain) return unknown;
    ends[event.slot] = Math.max(ends[event.slot],event.end);
  }
  if (!s.recurring) return {first:Math.min(...ends),last:Math.max(...ends),recurring:false};
  // Every slot that still runs beyond the engine horizon has no proven idle date.
  const horizon = now + 14 * WORKER_INTERVAL_MS;
  const finite = ends.filter(end=>end<=horizon);
  // A genuinely unused slot can be reported even when recurring identity is uncertain.
  const first = finite.length ? Math.min(...finite) : null;
  return {first:s.ambiguous && first!==null && first>now?null:first,last:null,recurring:true};
}
