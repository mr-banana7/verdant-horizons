// Magazzini UI. All calculations are shared with inventory.js and M71.
import { activeProfile, db, setActiveProfile, commitProfiles, cleanInventory } from "./store.js";
import { market, price, CURRENCY, on } from "./state.js";
import { currentView } from "./nav.js";
import { refreshFromFio } from "./queues.js";
import { $, escapeHTML as esc, fillSelect, isTicker, money, code } from "./util.js";
import { inventoryReport, inventoryValues, baseItems, previewPlans, snapshotToken, releasableSpace } from "./inventory.js";
import { inventoryScopes } from "./inventory-scope.js";
import { renderShopping, initShopping } from "./shopping-view.js";

const fmt=x=>Number.isFinite(x)?money(x):"N/D";
const date=t=>Number.isFinite(t)?new Date(t).toLocaleString("it-IT"):"N/D";
const currency=()=>esc(CURRENCY[market.loadedMarket]||market.loadedMarket||"");
const tickerButton=t=>'<button type="button" class="tk" data-material="'+esc(t)+'">'+esc(t)+'</button>';
const link='<button type="button" class="secondary" data-nav="warehousesView">Inventari · scorte e fabbisogni</button>';
let editing=null, editingProfile=null, pendingShip=null, activeTab="stock";
function setTab(tab){
  activeTab=tab;
  for(const [key,id] of [["stock","inventoryStockPanel"],["needs","inventoryNeedsPanel"],["reserves","warehouseReservesPanel"],["plans","warehousePlansPanel"]])$(id).hidden=key!==tab;
  $("inventoryScopeFilters").hidden=tab==="reserves"||tab==="plans";
  $("warehouseTypeRow").hidden=tab!=="stock";
  $("warehouseStoreRow").hidden=tab!=="stock";
  for(const b of document.querySelectorAll("[data-inventory-tab]")){b.setAttribute("aria-pressed",String(b.dataset.inventoryTab===tab));b.classList.toggle("active",b.dataset.inventoryTab===tab);}
}
const prefs=()=>cleanInventory(activeProfile()?.inventory);
const bases=()=>activeProfile()?.fioSnapshot?.bases||[];
const storeOptions=()=>bases().flatMap(b=>(b.stores||[]).filter(s=>s.id&&b.siteId).map(s=>[JSON.stringify([b.siteId,s.id]),(b.planet||"Base")+" · "+(s.name||s.id)]));
const localTime=ms=>{const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
function bar(label,value,cap,unit){
  const pct=Number.isFinite(value)&&value>=0&&Number.isFinite(cap)&&cap>0?value/cap*100:null;
  return '<div class="vh-tile"><div class="mini">'+label+'</div><strong>'+fmt(value)+' / '+fmt(cap)+' '+unit+'</strong><div class="mini">'+(pct===null?"N/D":fmt(pct)+"%"+(pct>100?" · oltre capacità":pct>=75?" · attenzione (75%)":""))+'</div>'+(pct===null?"":'<div class="queue-bar" role="progressbar" aria-label="'+label+'" aria-valuenow="'+Math.min(100,pct)+'" aria-valuemin="0" aria-valuemax="100"><div style="width:'+Math.min(100,pct)+'%"></div></div>')+'</div>';
}
const valuesHtml=v=>'<div class="mini">Valore Bid: <b>'+fmt(v.bid)+' '+currency()+'</b>'+(v.bidPartial?' · parziale':'')+' · Riacquisto Ask: <b>'+fmt(v.ask)+' '+currency()+'</b>'+(v.askPartial?' · parziale':'')+'</div>';
function allocations(rows,units){
  const k=$("warehouseDimension").value,unit=k==="weight"?"t":"m³";
  const keys=[["production","Produzione"],["workers","Lavoratori"],["transfer","Carichi pianificati"],["reserve","Riserva"],["excess","Eccedenza potenziale"],["unknown","Ignoto"]];
  let partial=false;
  const sums=keys.map(([key,label])=>({key,label,n:rows.reduce((s,r)=>{
    if(!r.allocation[key])return s;
    const values=units.filter(u=>u.ticker===r.ticker).map(u=>u[k]);
    if(!values.length||values.some(v=>!Number.isFinite(v)||v<0||v!==values[0])){partial=true;return s;}
    return s+r.allocation[key]*values[0];
  },0)}));
  const total=sums.reduce((s,x)=>s+x.n,0);
  return '<details class="info"><summary>Ripartizione per '+(k==="weight"?"peso":"volume")+(partial?' · parziale':'')+'</summary>'+ (total>0?'<div class="inventory-stack" role="img" aria-label="Ripartizione '+unit+'">'+sums.filter(x=>x.n>0).map(x=>'<span class="alloc-'+x.key+'" style="width:'+x.n/total*100+'%"></span>').join("")+'</div>':'')+sums.map(x=>'<div class="mini"><span class="alloc-dot alloc-'+x.key+'"></span> '+x.label+': '+fmt(x.n)+' '+unit+'</div>').join("")+(partial?'<p class="hint">Dimensioni mancanti: subtotale dei materiali noti, non totale della base.</p>':'')+'</details>';
}
const compact=n=>Number.isFinite(n)?n.toLocaleString("it-IT",{maximumFractionDigits:8}):"N/D";
function inventoryItems(items,units,rows,baseScope){
  const q=$("warehouseFilter").value.trim().toLowerCase(),sort=$("warehouseSort").value;
  const byTicker=new Map(rows.map(r=>[r.ticker,r]));
  const list=new Map();
  for(const x of items){const old=list.get(x.ticker);list.set(x.ticker,{ticker:x.ticker,amount:old?old.amount+x.amount:x.amount});}
  if(baseScope)for(const r of rows)if(!list.has(r.ticker))list.set(r.ticker,{ticker:r.ticker,amount:r.stock});
  const all=[...list.values()].map(x=>{
    const candidates=units.filter(u=>u.ticker===x.ticker);
    const u=candidates.length&&candidates.every(v=>v.weight===candidates[0].weight&&v.volume===candidates[0].volume)?candidates[0]:null;
    const multiply=v=>x.amount===0?0:Number.isFinite(v)&&Number.isFinite(x.amount)?v*x.amount:null;
    return {...x,weight:multiply(u?.weight),volume:multiply(u?.volume),bid:multiply(price(x.ticker,"bid")),ask:multiply(price(x.ticker,"ask")),r:byTicker.get(x.ticker)};
  }).filter(x=>(x.ticker+" "+(market.materials.get(x.ticker)||"")).toLowerCase().includes(q));
  all.sort((a,b)=>sort==="ticker"?a.ticker.localeCompare(b.ticker):(b[sort]??-Infinity)-(a[sort]??-Infinity)||a.ticker.localeCompare(b.ticker));
  return '<div class="inventory-material-grid">'+all.map(x=>'<details class="vh-tile inventory-row" data-ticker="'+esc(x.ticker)+'" data-amount="'+esc(String(x.amount))+'"><summary><b>'+esc(x.ticker)+'</b><span>'+compact(x.amount)+'</span></summary><div class="mini">'+esc(market.materials.get(x.ticker)||"Nome N/D")+' · '+tickerButton(x.ticker)+'</div><div class="mini">Peso '+fmt(x.weight)+' t · Volume '+fmt(x.volume)+' m³ · Bid '+fmt(x.bid)+' · Ask '+fmt(x.ask)+' '+currency()+'</div>'+(x.r?'<div class="mini">'+(baseScope?'':'Intera base: ')+'Fabbisogno iniziale + riserva '+fmt(x.r.required)+' · Riserva '+fmt(x.r.reserve)+' · '+(x.r.complete?'Eccedenza potenziale '+fmt(x.r.excess??0):'Eccedenza non determinabile')+' · Carenza '+fmt(x.r.shortage)+'</div>':'')+'</details>').join("")+'</div>'+(all.length?'':'<div class="hint">Nessun materiale leggibile o corrispondente alla ricerca.</div>');
}
function renderReserves(p){
  fillSelect($("reserveBase"),[["","Globale (ogni base)"],...bases().filter(b=>b.siteId).map(b=>[b.siteId,b.planet||b.siteId])]);
  $("reserveSave").disabled=!p;
  $("reserveList").innerHTML=prefs().reserves.map((r,i)=>'<div class="plan-entry"><span>'+esc(r.siteId?(bases().find(b=>b.siteId===r.siteId)?.planet||r.siteId):"Globale")+' · '+tickerButton(r.ticker)+' · '+fmt(r.amount)+' unità</span><button type="button" class="secondary" data-reserve-edit="'+i+'">Modifica</button><button type="button" class="secondary" data-reserve-remove="'+i+'">Rimuovi</button></div>').join("");
}
function planPreviewHtml(row){
  if(!row)return "";
  const d=(v)=>v?fmt(v.weight)+' t / '+fmt(v.volume)+' m³':"N/D";
  return '<div class="mini">'+esc(row.reason)+'</div>'+(row.before?'<div class="mini">Magazzino prima: '+d(row.before.store)+' · dopo: '+d(row.after?.store)+' · capacità: '+d(row.capacity?.store)+'</div><div class="mini">Nave prima: '+d(row.before.ship)+' · dopo: '+d(row.after?.ship)+' · capacità: '+d(row.capacity?.ship)+'</div>':"");
}
function renderPlans(p){
  const ships=(p?.fioShips?.ships||[]).filter(s=>s.cargo?.id);
  fillSelect($("transferShip"),[["","Seleziona nave"],...ships.map(s=>[s.cargo.id,s.registration||s.cargo.id])],pendingShip||$("transferShip").value);pendingShip=null;
  fillSelect($("transferStore"),[["","Seleziona magazzino"],...storeOptions()]);
  const ship=ships.find(s=>s.cargo.id===$("transferShip").value);
  $("transferFlight").textContent=ship?.flight?.arrival?"Arrivo riportato da FIO: "+date(ship.flight.arrival)+" (associazione non verificata; orario del piano manuale).":ship?.location?"Posizione riportata: "+ship.location+"; confermare in gioco.":"Destinazione/volo non verificabili; orario manuale.";
  $("transferSave").disabled=!p||!ships.length||!storeOptions().length;
  $("transferPreview").disabled=$("transferSave").disabled;
  const result=previewPlans(p,Date.now());
  $("transferList").innerHTML=result.results.map(row=>{const x=row.plan;return '<article class="vh-tile inventory-row"><b>'+esc(x.direction==="load"?"Carico":"Scarico")+' '+fmt(x.amount)+' '+esc(x.ticker)+'</b><div class="mini">'+esc(ships.find(s=>s.cargo.id===x.shipId)?.registration||x.shipId)+' ↔ '+esc(bases().find(b=>b.siteId===x.siteId)?.planet||x.siteId)+' · '+esc(date(x.at))+' · '+esc(row.status)+'</div>'+planPreviewHtml(row)+'<div class="row"><button type="button" class="secondary" data-plan-edit="'+esc(x.id)+'">Modifica / riconferma</button><button type="button" class="secondary" data-plan-remove="'+esc(x.id)+'">Annulla piano</button></div></article>';}).join("");
}
function renderWarehouses(){
  const p=activeProfile(),all=bases(),now=Date.now();
  if(editingProfile!==p?.name){editing=null;editingProfile=p?.name;}
  fillSelect($("warehouseProfile"),db.profiles.map(x=>[x.name,x.name]),db.activeProfile);
  fillSelect($("warehouseBase"),[["","Tutte le basi"],...all.filter(b=>b.siteId).map(b=>[b.siteId,b.planet||b.siteId])]);
  const chosen=$("warehouseBase").value?all.find(b=>b.siteId===$("warehouseBase").value):null,scope=chosen?[chosen]:all;
  const type=$("warehouseType").value;
  const physical=inventoryScopes(p);
  const options=type==="ship"?physical.filter(e=>e.kind==="ship").map(e=>[e.store.id,e.ship||e.store.id]):type==="rent"?[]:(chosen?.stores||[]).filter(s=>s.id).map(s=>[s.id,s.name||s.id]);
  fillSelect($("warehouseStore"),[["","Tutti i depositi"],...options]);
  $("warehouseStore").disabled=!options.length;
  const store=chosen?.stores?.find(s=>s.id===$("warehouseStore").value);
  const reports=inventoryReport(p,now,{days:Number($("warehouseDays").value),withPlans:$("warehouseScenario").value==="plans"});
  $("warehouseMeta").textContent=p?.fioSnapshot?"Rilevazioni FIO: ogni magazzino ha un proprio timestamp. "+(reports.some(r=>!r.complete)?"Fabbisogni/eccedenze incompleti: reimporta o verifica i dati.":"Previsione condizionata alla cronologia nota."):"Importa l'azienda da FIO in Profili.";
  $("warehouseBase").disabled=activeTab==="stock"&&type!=="base"&&type!=="all";
  const entries=physical.filter(e=>{
    if(type==="rent")return false; // no verified rental type yet
    if(type==="ship")return e.kind==="ship"&&(!$("warehouseStore").value||e.store.id===$("warehouseStore").value);
    if(type==="base")return e.kind==="base"&&scope.some(b=>b.siteId===e.siteId)&&(!store||store.id===e.store.id);
    return !chosen||e.siteId===chosen.siteId&&(!store||store.id===e.store.id);
  });
  const title=e=>e.kind==="ship"?"Stiva "+(e.ship||e.store.id||"N/D")+" · "+(e.place||"luogo N/D"):e.kind==="base"?(e.place||"Base")+" · "+(e.store.name||e.store.id||"Deposito"):"Deposito non associato · "+(e.place||e.store.name||e.store.id||"N/D");
  const unavailable=type==="rent"?"Affitti: tipo e associazione non verificati su dati reali FIO. I depositi non associati sono in Tutti.":"Nessun inventario verificabile in questo perimetro.";
  $("warehouseLoads").innerHTML=entries.map(e=>{const s=e.store;return '<article class="recipe-section"><b>'+esc(title(e))+'</b><div class="mini">Rilevato '+esc(date(s.seenAt))+(Number.isFinite(s.seenAt)&&now-s.seenAt>6*3600e3?' · dato vecchio':'')+(e.kind==="unknown"?' · associazione/tipo non verificati; escluso dalla disponibilità produttiva':'')+'</div><div class="inventory-grid">'+bar("Peso",s.weight,s.weightCapacity,"t")+bar("Volume",s.volume,s.volumeCapacity,"m³")+'</div></article>';}).join("")||'<div class="hint">'+unavailable+'</div>';
  const verified=entries.filter(e=>e.kind!=="unknown"&&!e.ambiguous&&e.store.id);
  // Aggregate values only for a single verified physical inventory; multiple
  // stores remain individually valued until shared capacity/disjointness is verified.
  $("warehouseValue").innerHTML=verified.length===1&&entries.length===1?valuesHtml(inventoryValues(verified[0].store.items||[],price,verified[0].store.complete===true)):'<div class="hint">Valori per deposito sotto; nessun totale aggregato non verificato.</div>';
  fillSelect($("inventoryExchange"),[...$("exchange").options].map(o=>[o.value,o.textContent]),$("exchange").value);
  $("warehouseItems").innerHTML=entries.map(e=>{
    const s=e.store,r=reports.find(r=>e.kind==="base"&&r.base.siteId===e.siteId);
    return '<section class="recipe-section"><h3>'+esc(title(e))+'</h3>'+valuesHtml(inventoryValues(s.items||[],price,s.complete===true&&e.kind!=="unknown"))+inventoryItems((s.items||[]).filter(x=>isTicker(x.ticker)&&Number.isFinite(x.amount)&&x.amount>=0),s.units||[],r?.rows||[],false)+(s.shipments?.length?'<div class="mini"><b>Spedizioni (non disponibili alla produzione)</b></div>'+s.shipments.map((x,i)=>'<div class="mini">Spedizione '+(i+1)+' · Peso '+fmt(x.weight)+' t · Volume '+fmt(x.volume)+' m³</div>').join("")+'<div class="hint">Il carico aggregato FIO è mostrato sopra senza sommare di nuovo le spedizioni.</div>':"")+'</section>';
  }).join("");
  const selectedReports=reports.filter(r=>scope.includes(r.base));
  $("warehouseAllocation").innerHTML=selectedReports.map(r=>'<div class="mini"><b>'+esc(r.base.planet||"Base")+'</b> · '+(r.complete?'scenario condizionale':'parziale, eccedenze non determinabili')+'</div>'+allocations(r.rows,(r.base.stores||[]).flatMap(s=>s.units||[]))).join("");
  $("warehouseNeeds").innerHTML=selectedReports.map(r=>{
    const row=x=>'<div class="vh-tile inventory-row"><b>'+esc(x.ticker)+'</b> · scorta '+fmt(x.stock)+' · necessari '+fmt(x.required)+' · mancanti '+fmt(x.shortage)+' · eccedenza '+fmt(x.excess)+'</div>';
    const space=releasableSpace(r);
    const summary='<div class="vh-tile"><b>Spazio potenzialmente liberabile all\'inizio</b><div>Peso '+fmt(space.weight)+' t'+(space.weightPartial?' · parziale':'')+' · Volume '+fmt(space.volume)+' m³'+(space.volumePartial?' · parziale':'')+'</div><small>Solo questa base · fino a '+esc(date(r.horizon))+' · '+(r.withPlans?'con piani condizionali':'senza piani')+' · non è spazio garantito.</small></div>';
    return '<section class="recipe-section"><h3>'+esc(r.base.planet||"Base")+'</h3><div class="mini">Solo scorte locali; '+(r.complete?'scenario condizionale':'dati incompleti')+'</div>'+summary+'<b>Mancanze</b>'+ (r.rows.filter(x=>x.shortage===null||x.shortage>0).map(row).join("")||'<p class="hint">'+(r.complete?'Nessuna mancanza nello scenario.':'Mancanze non determinabili.')+'</p>')+'<b>Eccedenze</b>'+(r.rows.filter(x=>x.complete&&x.excess>0).map(row).join("")||'<p class="hint">Nessuna eccedenza determinabile.</p>')+'</section>';
  }).join("");
  renderReserves(p);renderPlans(p);renderShopping();
}
function renderIntegration(){
  const p=activeProfile(),view=currentView();
  if(view==="warehousesView"){renderWarehouses();return;}
  if(!p?.fioSnapshot){for(const id of ["marketInventory","balanceInventory"])$(id).innerHTML="";return;}
  if(view==="bilancioView"){
    const b=bases(),complete=b.length>0&&b.every(x=>x.stocksKnown&&x.stocksObservationComplete===true);
    $("balanceInventory").innerHTML='<details class="info"><summary>Valore scorte separato dal margine</summary>'+valuesHtml(inventoryValues(b.flatMap(baseItems),price,complete))+link+'</details>';
  }else if(view==="marketsView"){
    const reports=inventoryReport(p,Date.now());
    const all=reports.flatMap(r=>r.rows.map(x=>({...x,planet:r.base.planet})));
    const excess=all.filter(x=>x.complete&&x.excess>0).slice(0,8);
    $("marketInventory").innerHTML='<details class="info"><summary>Eccedenze potenziali · 7 giorni (senza piani)</summary>'+(excess.length?excess.map(x=>'<div class="mini">'+tickerButton(x.ticker)+' '+fmt(x.excess)+' unità · '+esc(x.planet||"Base")+'</div>').join(""):'<div class="mini">Nessuna eccedenza determinabile.</div>')+link+'</details>';
  }
}
function savePrefs(value){const p=activeProfile();if(!p)return;p.inventory=cleanInventory(value);commitProfiles();}
function readPlan(){
  let pair;try{pair=JSON.parse($("transferStore").value);}catch{return null;}
  const t=code($("transferTicker").value),n=Number($("transferAmount").value),at=Date.parse($("transferAt").value),shipId=$("transferShip").value;
  if(!Array.isArray(pair)||pair.length!==2||!shipId||!isTicker(t)||!Number.isFinite(n)||n<=0||n>1e12||!Number.isFinite(at)||at<Date.now()||at>Date.now()+14*86400e3)return null;
  return {id:editing||("p"+Date.now()+"-"+Math.random().toString(36).slice(2,8)),siteId:pair[0],storeId:pair[1],shipId,direction:$("transferDirection").value,ticker:t,amount:n,at,snapshot:snapshotToken(activeProfile())};
}
export function initWarehouses(){
  $("transferAt").value=localTime(Date.now()+3600e3);
  $("warehouseRefresh").addEventListener("click",()=>refreshFromFio($("warehouseMeta"),renderWarehouses));
  $("warehouseProfile").addEventListener("change",()=>setActiveProfile($("warehouseProfile").value));
  for(const b of document.querySelectorAll("[data-inventory-tab]"))b.addEventListener("click",()=>{setTab(b.dataset.inventoryTab);renderWarehouses();});
  $("inventoryExchange").addEventListener("change",()=>{$("exchange").value=$("inventoryExchange").value;$("exchange").dispatchEvent(new Event("change"));});
  for(const id of ["warehouseBase","warehouseStore","warehouseDays","warehouseScenario","warehouseSort","warehouseType","warehouseDimension"])$(id).addEventListener("change",renderWarehouses);
  $("warehouseFilter").addEventListener("input",renderWarehouses);
  $("transferShip").addEventListener("change",()=>renderPlans(activeProfile()));
  $("reserveSave").addEventListener("click",()=>{
    const t=code($("reserveTicker").value),raw=$("reserveAmount").value,n=Number(raw),siteId=$("reserveBase").value;
    if(!isTicker(t)||raw===""||!Number.isFinite(n)||n<0||n>1e12){$("reserveMessage").textContent="Inserisci ticker e quantità valida (anche zero).";return;}
    const v=prefs();v.reserves=v.reserves.filter(r=>!(r.siteId===siteId&&r.ticker===t));v.reserves.push({siteId,ticker:t,amount:n});savePrefs(v);$("reserveMessage").textContent="Riserva locale salvata.";
  });
  $("reserveList").addEventListener("click",e=>{
    const edit=e.target.closest("[data-reserve-edit]"),remove=e.target.closest("[data-reserve-remove]"),v=prefs();
    if(edit){const r=v.reserves[Number(edit.dataset.reserveEdit)];if(r){$("reserveBase").value=r.siteId;$("reserveTicker").value=r.ticker;$("reserveAmount").value=r.amount;}}
    if(remove){v.reserves.splice(Number(remove.dataset.reserveRemove),1);savePrefs(v);}
  });
  const planAction=save=>{
    const x=readPlan(),p=activeProfile();
    if(!x||!p){$("transferMessage").textContent="Compila nave, magazzino, materiale, quantità positiva e orario futuro entro 14 giorni.";return;}
    const v=prefs();v.plans=v.plans.filter(a=>a.id!==x.id);v.plans.push(x);
    const row=previewPlans(p,Date.now(),v.plans).results.find(r=>r.plan.id===x.id);
    if(save){if(v.plans.length>100){$("transferMessage").textContent="Limite 100 piani.";return;}editing=null;savePrefs(v);}
    $("transferMessage").innerHTML=(save?"Piano locale salvato. ":"")+planPreviewHtml(row);
  };
  $("transferPreview").addEventListener("click",()=>planAction(false));$("transferSave").addEventListener("click",()=>planAction(true));
  $("transferCancel").addEventListener("click",()=>{editing=null;$("transferMessage").textContent="Modifica annullata.";});
  $("transferList").addEventListener("click",e=>{
    const edit=e.target.closest("[data-plan-edit]"),remove=e.target.closest("[data-plan-remove]"),v=prefs();
    if(edit){const x=v.plans.find(p=>p.id===edit.dataset.planEdit);if(!x)return;editing=x.id;$("transferShip").value=x.shipId;$("transferStore").value=JSON.stringify([x.siteId,x.storeId]);$("transferDirection").value=x.direction;$("transferTicker").value=x.ticker;$("transferAmount").value=x.amount;$("transferAt").value=localTime(Math.max(x.at,Date.now()+60000));$("transferMessage").textContent="Modifica o riconferma: controlla l'orario prima di salvare.";}
    if(remove){v.plans=v.plans.filter(x=>x.id!==remove.dataset.planRemove);editing=null;savePrefs(v);}
  });
  // Capture before the navigation listener: a ship button selects that specific stiva.
  document.addEventListener("click",e=>{const b=e.target.closest("[data-inventory-ship]");if(b){pendingShip=b.dataset.inventoryShip;setTab("plans");}},true);
  for(const event of ["profiles","market","view"])on(event,renderIntegration);
  initShopping();setTab("stock");renderIntegration();
}
