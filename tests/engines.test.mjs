import test from "node:test";
import assert from "node:assert/strict";
import { productionEvents, scheduleLine, lineDeadlines } from "../js/production-events.js";
import { forecastBase, workerSupply } from "../js/stock-forecast.js";
import { orderEconomics, fioEfficiency, calcRecipe } from "../js/recipe-economics.js";
const H = 3600000, now = 1795033800000;
const line = { building:"FRM", capacity:1, capacityKnown:true, efficiency:1, ordersKnown:true, fioOrders:1, seenAt:now,
  orders:[{ recipe:"FRM", durationMs:H, recurring:false, recurringKnown:true, halted:false, inputs:[{ticker:"H2O",amount:2}], outputs:[{ticker:"GRN",amount:4}]}] };
test("eventi produttivi, fine e stop a efficienza zero",()=>{
  const p=productionEvents(line,now,now+2*H);
  assert.equal(p.items.length,1); assert.equal(p.items[0].start,now); assert.equal(p.items[0].end,now+H);
  assert.deepEqual(lineDeadlines(line,scheduleLine(line,now),now),{first:now+H,last:now+H,recurring:false});
  assert.equal(productionEvents({...line,efficiency:0},now,now+2*H).items.length,0);
});
test("scorte: avvio programmato e vincolo di carenza",()=>{
  const b={lines:[line],stocks:{H2O:1},stocksKnown:true,stocksObservationComplete:true,stores:[],workers:null};
  const a=forecastBase(b,now,now,{horizon:now+2*H,withWorkers:false});
  const c=forecastBase(b,now,now,{horizon:now+2*H,withWorkers:false,constrained:true});
  assert.equal(a.started.length,1); assert.equal(a.stocks.GRN,4); assert.equal(a.stocks.H2O,0);
  assert.equal(c.started.length,0); assert.equal(c.stocks.H2O,1); assert.equal(c.blocked.length,1);
  assert.equal(workerSupply(b,now),null);
});
test("economia: input espliciti, efficienza ponderata e ordine M60",()=>{
  const bases=[{lines:[line,{...line,capacity:3,efficiency:2}]}];
  assert.equal(fioEfficiency("FRM",bases),1.75);
  const x=orderEconomics({outputs:[{ticker:"GRN",amount:4}],inputs:[{ticker:"H2O",amount:1}],margin:260,net:200,perHour:260/12,netPerHour:200/12,workerCycleHours:12,workerHour:5},3);
  assert.equal(x.gross,780); assert.equal(x.net,600); assert.equal(x.duration,36);
  const r={building:"FRM",hours:7,inputs:[{ticker:"H2O",amount:2}],outputs:[{ticker:"GRN",amount:4}]};
  const y=calcRecipe(r,{mode:"fio",fee:0,count:1,cycles:1},{bases,staff:{},choices:{},price:(t,s)=>s==="ask"?10:20});
  assert.equal(y.eff,1.75); assert.equal(y.workerCycleHours,4); assert.equal(y.margin,60); assert.equal(y.perHour,15); assert.equal(y.net,60);
});
