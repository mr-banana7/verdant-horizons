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

import { rankRecipes, recipesForMaterial } from "../js/recipe-ranking.js";
import { buildSnapshot, retainCollections, fioTime, readSatisfaction } from "../js/fio-snapshot.js";
import { reserveFor } from "../js/inventory.js";

test("normalizzazione FIO: timestamp, assenza e soddisfazione non dedotta",()=>{
  assert.equal(fioTime("2026-11-18T20:30:00"), Date.parse("2026-11-18T20:30:00Z"));
  assert.equal(fioTime("non-data"),null);
  assert.deepEqual(readSatisfaction(undefined),{value:null,status:"assente"});
  assert.deepEqual(readSatisfaction("1"),{value:null,status:"invalido"});
  assert.deepEqual(readSatisfaction(0),{value:0,status:"valido"});
  const snap=buildSnapshot([{siteId:"A",planet:"Alpha"}],{status:204},{status:200,data:[]},{status:204});
  assert.equal(snap.bases[0].stocksKnown,false);
  assert.equal(snap.bases[0].workers,null);
  assert.deepEqual(snap.bases[0].lines,[]);
  assert.equal(snap.storageStatus,204);
});
test("ricerca e ordinamento: produttori e consumatori separati",()=>{
  const rows=[
    {id:1,building:"FRM",name:"B",inputs:[{ticker:"H2O"}],outputs:[{ticker:"GRN"}],valid:true,perHour:2,complete:true},
    {id:2,building:"FP",name:"A",inputs:[{ticker:"GRN"}],outputs:[{ticker:"RAT"}],valid:true,perHour:5,complete:true},
    {id:3,building:"FRM",name:"C",inputs:[],outputs:[{ticker:"GRN"}],valid:true,perHour:7,complete:false}
  ];
  const by=rankRecipes(rows,new Map([["GRN","Grain"]]),"grn","","hour",x=>x);
  assert.deepEqual(by.producers.map(r=>r.id),[3,1]);
  assert.deepEqual(by.consumers.map(r=>r.id),[2]);
  assert.equal(by.complete,2);
  assert.deepEqual(recipesForMaterial("GRN",rows,x=>x).producers.map(r=>r.id),[3,1]);
});
test("riserva locale zero prevale su quella globale",()=>{
  const reserves=[{siteId:"",ticker:"RAT",amount:5},{siteId:"A",ticker:"RAT",amount:0}];
  assert.equal(reserveFor(reserves,"A","RAT"),0);
  assert.equal(reserveFor(reserves,"B","RAT"),5);
});

import { cleanHomePreferences, homeSettingsFor, validHomeHours } from "../js/home-preferences.js";
test("M70: default separati, valore libero, zero, override per base e migrazione",()=>{
  const d=homeSettingsFor(null,"A");
  assert.deepEqual([d.idle.hours,d.production.hours,d.workers.hours],[24,24,24]);
  const v=cleanHomePreferences({global:{idle:{hours:0},production:{hours:12.5},workers:{hours:-1}},bases:[{siteId:"A",settings:{production:{enabled:false,hours:3},luxury:false}},{siteId:"A",settings:{idle:{hours:9}}}]});
  assert.equal(homeSettingsFor(v,"A").idle.hours,0);
  assert.deepEqual(homeSettingsFor(v,"A").production,{enabled:false,hours:3});
  assert.equal(homeSettingsFor(v,"B").production.hours,12.5);
  assert.equal(homeSettingsFor(v,"A").workers.hours,24);
  assert.equal(homeSettingsFor(v,"A").luxury,false);
  assert.equal(homeSettingsFor(v,"B").luxury,true);
  assert.deepEqual(cleanHomePreferences(JSON.parse(JSON.stringify(v))),v);
  assert.equal(validHomeHours(Infinity),false);
  assert.equal(validHomeHours("24"),false);
});

import { operationalModel } from "../js/operational-model.js";
test("M69: capacità parallela senza lavoro, ricorrenze e carenza condivisa",()=>{
  const ready={...line,seenAt:now,capacity:2,orders:[line.orders[0]],fioOrders:1};
  const other={...line,building:"FP",seenAt:now};
  const base={siteId:"A",planet:"A",lines:[ready,other],stocks:{H2O:1},stocksKnown:true,stocksObservationComplete:true,stores:[{id:"s",siteVerified:true,seenAt:now}],workers:null};
  const snapshot={syncedAt:new Date(now).toISOString(),productionStatus:200,productionComplete:true,bases:[base]};
  let m=operationalModel(snapshot,undefined,now).bases[0];
  const w=m.warnings.find(x=>x.kind==="production");
  assert.deepEqual(w.lines,[0,1]);assert.equal(w.productionMissing,3);
  assert.equal(m.records[0].warnings[0].at,m.records[1].warnings[0].at);
  const prefs={global:{production:{enabled:false},idle:{hours:0}}};
  m=operationalModel(snapshot,prefs,now).bases[0];
  assert.equal(m.warnings.find(x=>x.kind==="idle").idleCount,1);
  assert.equal(m.complete,false);
  const recurring={...line,orders:[{...line.orders[0],recurring:true,recurrenceIdentity:"R",started:now-H/2,completion:now+H/2}],seenAt:now};
  const recurringBase={...base,lines:[recurring],stocks:{H2O:1000}};
  m=operationalModel({...snapshot,bases:[recurringBase]},prefs,now).bases[0];
  assert.equal(m.warnings.some(w=>w.kind==="idle"),false);
  const unknown={...line,ordersKnown:false,orders:[],fioOrders:null};
  m=operationalModel({...snapshot,bases:[{...base,lines:[unknown]}]},undefined,now).bases[0];
  assert.equal(m.warnings.some(w=>w.kind==="idle"),false);
  assert.equal(m.complete,false);
});

test("M69/M89 N94: carenze storiche risolte, nuovo deficit e prelievi successivi",()=>{
  const anchor=now-3*H;
  const first={...line.orders[0],durationMs:4*H};
  const consumer={...line,seenAt:anchor,fioOrders:2,orders:[first,{...line.orders[0]}]};
  const supply=n=>({...line,building:"RIG",seenAt:anchor,orders:[{...line.orders[0],inputs:[],outputs:[{ticker:"H2O",amount:n}],started:anchor-H,completion:now-H,durationMs:3*H}]});
  const mk=(n)=>({siteId:"A",planet:"A",lines:[consumer,supply(n)],stocks:{H2O:0},stocksKnown:true,stocksObservationComplete:true,stores:[{id:"s",siteVerified:true,seenAt:anchor}],workers:null});
  const project=b=>operationalModel({syncedAt:new Date(anchor).toISOString(),productionStatus:200,productionComplete:true,bases:[b]},undefined,now).bases[0];
  const resolved=project(mk(3));
  assert.equal(resolved.records[0].warnings.length,0);
  assert.equal(resolved.warnings.some(w=>w.kind==="production"),false);
  assert.equal(resolved.complete,false);
  assert.ok(resolved.issues.some(x=>x.startsWith("Carenze stimate precedenti")));
  const later=project(mk(1)), warning=later.records[0].warnings[0];
  assert.equal(warning.at,now+H);
  assert.equal(warning.missing,1);
  assert.equal(warning.available,1);
  assert.equal(warning.required,2);
  assert.equal(later.warnings.find(w=>w.kind==="production").at,warning.at);
  assert.equal(later.warnings.find(w=>w.kind==="production").productionMissing,warning.missing);
  const old=forecastBase(mk(1),now,anchor,{horizon:now+2*H,withWorkers:false});
  assert.equal(old.warnings[0].at,now+H);
  // Worker stock shortage at the earlier draw, then a confirmed scheduled output
  // before now; only subsequent draws matter to the current threshold.
  const needs=["DW","RAT","OVE","PWO","COF"].map(t=>({ticker:t,per100:t==="RAT"?2:0,perInterval:t==="RAT"?2:0,essential:true,essentialKnown:true}));
  const workerBase=n=>({...mk(n),lines:[{...supply(n),orders:[{...supply(n).orders[0],outputs:[{ticker:"RAT",amount:n}]}]}],
    workers:{seenAt:anchor,types:[{type:"PIONEER",population:100,needs}]}});
  const wk=project(workerBase(3));
  assert.equal(wk.warnings.some(w=>w.kind==="workers"),false);
  assert.ok(wk.issues.some(x=>x.startsWith("Carenze stimate precedenti")));
  const next=project(workerBase(1)).warnings.find(w=>w.kind==="workers");
  assert.equal(next.at,now+21*H);
  assert.equal(next.workerMissing,1);
});

import { inventoryScopes } from "../js/inventory-scope.js";
test("M91: depositi distinti, STORE non associato, stive senza serbatoi e duplicati",()=>{
  const stamp=new Date(now).toISOString();
  const raw=(id,site,n)=>({StorageId:id,AddressableId:site,Type:"STORE",Name:id,Timestamp:stamp,WeightLoad:n,WeightCapacity:20,VolumeLoad:n,VolumeCapacity:20,StorageItems:[{MaterialTicker:"RAT",MaterialAmount:n,MaterialWeight:1,MaterialVolume:1}]});
  const snap=buildSnapshot([{siteId:"A",planet:"A"},{siteId:"B",planet:"B"}],{status:200,data:[raw("a","A",3),raw("b","A",2),raw("c","B",4),raw("x","station",7)]},{status:200,data:[]});
  assert.equal(snap.bases.length,2);
  assert.equal(snap.bases[0].stocks.RAT,5);
  assert.equal(snap.bases[0].stores.length,2);
  assert.equal(snap.unassignedStores[0].id,"x");
  const cargo={id:"ship1",items:[{ticker:"RAT",amount:8,weight:1,volume:1}],weight:8,weightCapacity:20,volume:8,volumeCapacity:20};
  let scopes=inventoryScopes({fioSnapshot:snap,fioShips:{ships:[{registration:"A1",cargo,sf:{amount:4},ff:{amount:3}}]}});
  assert.deepEqual(scopes.map(e=>e.kind),["base","base","base","unknown","ship"]);
  assert.equal(scopes.filter(e=>e.kind==="ship").length,1);
  scopes=inventoryScopes({fioSnapshot:snap,fioShips:{ships:[{cargo},{cargo}]}});
  assert.equal(scopes.filter(e=>e.store.id==="ship1").length,1);
  assert.equal(scopes.find(e=>e.store.id==="ship1").kind,"unknown");
});

import { releasableSpace } from "../js/inventory.js";
test("M81 N85: spazio inizialmente liberabile, parzialità distinta per dimensione",()=>{
  const report={complete:true,base:{stores:[{units:[{ticker:"RAT",weight:2,volume:0.5},{ticker:"DW",weight:null,volume:1}]}]},rows:[{ticker:"RAT",excess:3,complete:true},{ticker:"DW",excess:2,complete:true}]};
  assert.deepEqual(releasableSpace(report),{weight:6,volume:3.5,weightPartial:true,volumePartial:false});
  assert.deepEqual(releasableSpace({...report,complete:false}),{weight:null,volume:null,weightPartial:true,volumePartial:true});
  assert.deepEqual(releasableSpace({...report,rows:[{ticker:"RAT",excess:0,complete:true}]}),{weight:0,volume:0,weightPartial:false,volumePartial:false});
});

import { shoppingList, allocateCargo } from "../js/shopping-list.js";
test("M92: ledger unico, orizzonti distinti, attivi esclusi, riserva e due vincoli navali",()=>{
  const base={siteId:"A",planet:"A",stocks:{H2O:3},stocksKnown:true,stocksObservationComplete:true,stores:[{id:"s",siteVerified:true,complete:true,seenAt:now,weight:3,volume:3,weightCapacity:20,volumeCapacity:20,units:[{ticker:"H2O",weight:1,volume:1},{ticker:"GRN",weight:1,volume:1}]}],
    lines:[{...line,seenAt:now,orders:[{...line.orders[0],started:now-H/2,completion:now+H/2},...Array.from({length:2},()=>({...line.orders[0]}))],fioOrders:3}],
    workers:{seenAt:now,types:[{population:100,type:"PIONEER",needs:[{ticker:"H2O",perInterval:2}]}]}};
  const p={fioSnapshot:{syncedAt:new Date(now).toISOString(),productionStatus:200,productionComplete:true,bases:[base]},inventory:{reserves:[{siteId:"A",ticker:"H2O",amount:1}],plans:[]}};
  const result=shoppingList(p,"A",now,{productionDays:1,workerDays:2,price:()=>10});
  const water=result.rows.find(x=>x.ticker==="H2O");assert.equal(water.quantity,6); // 4 pending + 4 workers + 1 reserve - 3 stock
  assert.equal(water.cost,60);
  assert.equal(shoppingList(p,"A",now,{productionDays:1,workerDays:0}).rows.find(x=>x.ticker==="H2O").quantity,2);
  assert.equal(shoppingList(p,"A",now,{productionDays:0,workerDays:2,useStock:false}).rows.find(x=>x.ticker==="H2O").quantity,5);
  const cargo=(id,w,v)=>({registration:id,cargo:{id,seenAt:now,weight:1,volume:1,weightCapacity:w+1,volumeCapacity:v+1}});
  const allocation=allocateCargo([{ticker:"RAT",quantity:5,unitWeight:2,unitVolume:1},{ticker:"DW",quantity:3,unitWeight:1,unitVolume:3}], [cargo("S1",6,4),cargo("S2",5,7)],now);
  assert.ok(allocation.ships.every(s=>s.weight>=0&&s.volume>=0));
  for(const [ticker,n] of [["RAT",5],["DW",3]])assert.equal(allocation.ships.flatMap(s=>s.items).filter(x=>x.ticker===ticker).reduce((t,x)=>t+x.quantity,0)+allocation.residual.filter(x=>x.ticker===ticker).reduce((t,x)=>t+x.quantity,0),n);
  assert.equal(allocateCargo([{ticker:"RAT",quantity:1,unitWeight:null,unitVolume:1}], [cargo("S1",6,4)],now).residual[0].quantity,1);
});


test("M107/M109/M113: tentativo parziale consultabile, code precedenti conservate",()=>{
  const sites=[{siteId:"A",planet:"Alpha"}], unavailable={status:204};
  const valid={StandardRecipeName:"FRM:test",DurationMs:H,Inputs:[],Outputs:[{MaterialTicker:"GRN",MaterialAmount:1}],Recurring:false};
  const production=Orders=>({status:200,data:[{SiteId:"A",Type:"FRM",Capacity:1,Efficiency:1,Timestamp:now,Orders}]});
  const prior=buildSnapshot(sites,unavailable,production([valid]));
  const partial=retainCollections(buildSnapshot(sites,unavailable,production([null,valid])),prior);
  assert.equal(partial.productionComplete,false);
  assert.equal(partial.bases[0].lines[0].stale,true);
  assert.equal(partial.bases[0].partialLineSources[0],0);
  assert.equal(partial.bases[0].partialLines[0].orders.length,1);
  assert.equal(Object.hasOwn(prior.bases[0].lines[0],"incompleteOrders"),false);
  assert.equal(Object.hasOwn(prior.bases[0].lines[0].orders[0],"sourceIndex"),false);
  assert.equal(partial.bases[0].partialLines[0].incompleteOrders[0].index,0);
  assert.equal(partial.productionDiagnostics.receivedLines,1);
  assert.equal(lineDeadlines(partial.bases[0].lines[0],scheduleLine(partial.bases[0].lines[0],now),now).first,null);
  const first=retainCollections(buildSnapshot(sites,unavailable,production([null,valid])),null);
  assert.equal(first.bases[0].lines[0].stale,true);
  const empty=buildSnapshot(sites,unavailable,{status:200,data:[]});
  assert.equal(retainCollections(buildSnapshot(sites,unavailable,production([null,valid])),empty).bases[0].lines.length,0);
  assert.equal(retainCollections(empty,prior).bases[0].lines.length,0);
});


test("Android export: exact bytes, cancellation and write failure",async()=>{
  const {saveBlob}=await import("../js/util.js");
  const oldCap=globalThis.Capacitor, oldWindow=globalThis.window;
  const messages=[]; let args, response={saved:true};
  try {
    globalThis.window={alert:m=>messages.push(m)};
    globalThis.Capacitor={isNativePlatform:()=>true,PluginHeaders:[{name:"VerdantNative"}],nativePromise:async(plugin,method,options)=>{args={plugin,method,options};if(response instanceof Error)throw response;return response;}};
    const blob=new Blob(["\ufeffMateriale;Quantità\nGRN;2\n"],{type:"text/csv;charset=utf-8"});
    assert.equal(await saveBlob(blob,"test.csv"),true);
    assert.equal(args.plugin,"VerdantNative");assert.equal(args.method,"saveExport");
    assert.equal(args.options.name,"test.csv");assert.equal(args.options.mime,"text/csv");
    assert.deepEqual(Buffer.from(args.options.data,"base64"),Buffer.from(await blob.arrayBuffer()));
    assert.equal(messages.length,1);
    response={cancelled:true};assert.equal(await saveBlob(blob,"test.csv"),false);assert.equal(messages.length,1);
    response=new Error("write failed");assert.equal(await saveBlob(blob,"test.csv"),false);assert.equal(messages.length,2);
    response={saved:true};const json=new Blob(['{"nome":"città"}'],{type:"application/json"});
    assert.equal(await saveBlob(json,"backup.json"),true);assert.equal(args.options.mime,"application/json");
    assert.deepEqual(Buffer.from(args.options.data,"base64"),Buffer.from(await json.arrayBuffer()));
  } finally {if(oldCap===undefined)delete globalThis.Capacitor;else globalThis.Capacitor=oldCap;if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});
