import { activeProfile } from "./store.js";
import { price,market,CURRENCY } from "./state.js";
import { $,fillSelect,escapeHTML as esc,money } from "./util.js";
import { shoppingList,allocateCargo } from "./shopping-list.js";
import { inventoryScopes } from "./inventory-scope.js";
const fmt=x=>Number.isFinite(x)?money(x):"N/D";
let owner=null;
export function renderShopping(){
  const p=activeProfile();
  const selected=new Set(owner===p?[...$("shoppingShips").querySelectorAll("input:checked")].map(e=>e.value):[]);
  owner=p;
  const verified=inventoryScopes(p).filter(e=>e.kind==="ship"&&!e.ambiguous);
  $("shoppingShips").innerHTML='<b>Navi da includere nella proposta</b>'+verified.map(e=>'<label class="check-row"><input type="checkbox" value="'+esc(e.store.id)+'" '+(selected.has(e.store.id)?"checked":"")+'> '+esc(e.ship||e.store.id)+' · '+esc(e.place||"luogo N/D")+'</label>').join("");
  fillSelect($("shoppingExchange"),[...$("exchange").options].map(o=>[o.value,o.textContent]),$("exchange").value);
  invalidate();
}
function invalidate(){
  $("shoppingResult").textContent="Seleziona una base e calcola lo scenario."; $("shoppingText").value=""; $("shoppingCopy").disabled=true;
}
export function initShopping(){
  $("shoppingExchange").addEventListener("change",()=>{$("exchange").value=$("shoppingExchange").value;$("exchange").dispatchEvent(new Event("change"));});
  for(const id of ["shoppingProduction","shoppingWorkers","shoppingStock","shoppingShips"])$(id).addEventListener("change",invalidate);
  $("shoppingCalculate").addEventListener("click",()=>{
    const p=activeProfile(), now=Date.now();
    const result=shoppingList(p,$("warehouseBase").value,now,{productionDays:$("shoppingProduction").valueAsNumber,workerDays:$("shoppingWorkers").valueAsNumber,useStock:$("shoppingStock").value==="local",withPlans:$("warehouseScenario").value==="plans",price});
    if(result.error){invalidate();$("shoppingResult").textContent=result.error;return;}
    const selected=new Set([...$("shoppingShips").querySelectorAll("input:checked")].map(e=>e.value));
    const ships=(p?.fioShips?.ships||[]).filter(s=>selected.has(s.cargo?.id)), allocation=allocateCargo(result.rows,ships,now);
    const tot=(k,unit)=>fmt(result.totals[k].value)+" "+unit+(result.totals[k].partial?" · parziale":"");
    const cap=result.capacity;
    const capacity=cap?'<div>'+((cap.minimum.weight!==null&&cap.minimum.weight<0)||(cap.minimum.volume!==null&&cap.minimum.volume<0)?'<strong class="warning">Superamento capacità nello scenario. </strong>':'')+'Peso residuo minimo nello scenario: '+fmt(cap.minimum.weight)+' t · Volume residuo minimo: '+fmt(cap.minimum.volume)+' m³</div><div>Subito dopo consegna ipotetica: '+fmt(cap.receipt.weight)+' t / '+fmt(cap.receipt.volume)+' m³</div>':'<div>Capacità destinazione N/D: serve deposito locale unico e verificato.</div>';
    $("shoppingResult").innerHTML='<p>Stima condizionale · produzione '+result.productionDays+' gg, lavoratori '+result.workerDays+' gg · '+(result.useStock?"scorte locali":"senza scorte")+' · '+(result.withPlans?"con piani":"senza piani")+'</p><div>'+result.rows.map(x=>'<div>'+esc(x.ticker)+' · '+x.quantity+' · Ask '+fmt(x.cost)+' '+esc(CURRENCY[market.loadedMarket]||"")+'</div>').join("")+'</div><p>Totali: '+tot("weight","t")+' · '+tot("volume","m³")+' · '+tot("cost",esc(CURRENCY[market.loadedMarket]||""))+'</p>'+capacity+
      '<b>Proposta di carico (non ottima né garantita)</b>'+allocation.ships.map(s=>'<div>'+esc(s.name)+': '+(s.known?s.items.map(x=>esc(x.ticker)+' '+x.quantity).join(", ")+' · residuo '+fmt(s.weight)+' t / '+fmt(s.volume)+' m³':"capacità N/D o dato vecchio")+'</div>').join("")+
      allocation.residual.map(x=>'<div class="warning">'+esc(x.ticker)+' '+x.quantity+': '+esc(x.reason)+'</div>').join("")+
      '<details class="info"><summary>Limiti dello scenario</summary><p>'+esc(result.issues.join(" · ")||"Stima condizionale, non ordini di acquisto.")+' Nessun trasferimento automatico; verifica posizione, carico e capacità in gioco.</p></details>';
    $("shoppingText").value=result.rows.map(x=>x.ticker+"\t"+x.quantity).join("\n");
    $("shoppingCopy").disabled=!result.rows.length;
  });
  $("shoppingCopy").addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText($("shoppingText").value);$("shoppingMessage").textContent="Lista copiata.";}catch{$("shoppingText").select();$("shoppingMessage").textContent="Seleziona e copia il testo.";}
  });
}
