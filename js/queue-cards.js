import { escapeHTML, money } from "./util.js";
import { OLD_SNAPSHOT_MS, workerSupply } from "./stock-forecast.js";
import { span, clock, ago } from "./queue-format.js";

const productText = (o) =>
  o.outputs.map((p) => `${money(p.amount).replace(/,00$/, "")} <button type="button" class="tk" data-material="${escapeHTML(p.ticker)}">${escapeHTML(p.ticker)}</button>`).join(" + ");

/** Status of a line for colours and sorting. */
export function deadlineText(d, now) {
  const date = t => t===null ? "ignota" : t<=now ? "già libero (stima FIO)" : clock(t,now)+" (fra "+span(t-now)+"; stima)";
  if (d.first!==null && d.last!==null && (d.first===d.last || (d.first>now&&d.last>now&&Math.floor(d.first/60000)===Math.floor(d.last/60000)))) return d.first<=now ?
    "Disponibilità e completamento: già libero (stima FIO)" : "Disponibilità e completamento: "+clock(d.first,now)+" (libera fra "+span(d.first-now)+"; stima)";
  return "Disponibilità: "+date(d.first)+" · Completamento: "+(d.recurring?"ricorrente, non determinabile":d.last!==null&&d.last<=now?"già finita":date(d.last));
}

// M73: presentation only; the engine, sorting and notification deadlines stay unchanged.
function queueCountdown(ms) {
  if(ms>0&&ms<60000)return "< 1 min";
  const min=Math.max(0,Math.floor(ms/60000)),d=Math.floor(min/1440),h=Math.floor((min%1440)/60),m=min%60;
  return `${d?d+" g ":""}${h} h ${String(m).padStart(2,"0")} min`;
}

function deadlineCards(d,now) {
  const same=d.first!==null && d.last!==null && (d.first===d.last || (d.first>now&&d.last>now&&Math.floor(d.first/60000)===Math.floor(d.last/60000)));
  const card=(label,t,kind)=> {
    const recurring=kind==="last"&&d.recurring;
    const value=recurring?"Ricorrente":t===null?"Ignota":t<=now?(kind==="last"?"Già finita":"Già libero"):queueCountdown(t-now);
    const date=recurring?"Fine non determinabile":t===null?"Dato non determinabile":t<=now?"Stima da FIO":new Date(t).toLocaleString("it-IT",{weekday:"short",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})+" · stima";
    return `<div class="queue-deadline"><span>${label}</span><strong>${escapeHTML(value)}</strong><small class="mini">${escapeHTML(date)}</small></div>`;
  };
  return `<div class="queue-deadlines${same?" single":""}" data-deadline>${same?card("Disponibilità e completamento",d.first,"both"):card("Disponibilità",d.first,"first")+card("Completamento",d.last,"last")}</div>`;
}

function orderDiagnostic(o,index,excluded,visible,sourceIndex) {
  const number=Number.isInteger(sourceIndex)?sourceIndex+1:Number.isInteger(o.index)?o.index+1:null;
  const materials=items=>(items||[]).map(p=>`${money(p.amount)} ${p.ticker}`).join(", ")||"N/D";
  const date=t=>Number.isFinite(t)&&t>0?new Date(t).toLocaleString("it-IT"):"N/D";
  const reason=excluded?o.reason||"Non interpretabile":o.partsIncomplete?"Materiali incompleti":o.halted?"Sospeso":o.recurringKnown===false||o.recurring===null?"Ricorrenza ignota":"Interpretato";
  return `<div class="mini">${escapeHTML(`Ordine ${number??"N/D (indice importato "+(index+1)+")"} · ${o.recipe||"Ricetta ignota"} · ${reason} · ${visible?"in vista": "non in vista principale"} · input ${materials(o.inputs)} · output ${materials(o.outputs)} · avvio ${date(o.started)} · fine ${date(o.completion)} · durata ${Number.isFinite(o.durationMs)?span(o.durationMs):"N/D"}`)}</div>`;
}

export function lineDiagnostics(line,visible=new Set(),sourceIndex=null) {
  const read=line.orders||[], excluded=line.incompleteOrders||[], received=Number.isInteger(line.fioOrders)?line.fioOrders:null;
  const omitted=received===null?null:Math.max(0,received-read.length-excluded.length);
  const rejected=new Set(excluded.map(o=>o.index));
  const sourcePositions=Number.isInteger(sourceIndex)?Array.from({length:Math.min(received??0,200)},(_,i)=>i).filter(i=>!rejected.has(i)):[];
  return `<details class="queue-order"><summary>Diagnostica ordini · linea FIO ${Number.isInteger(sourceIndex)?sourceIndex+1:"N/D"}</summary><div class="mini">Ricevuti ${received??"N/D"} · interpretati ${read.length} · esclusi ${received===null?"N/D":Math.max(0,received-read.length)} · non acquisiti ${omitted??"N/D"} · visualizzati nella cronologia ${visible.size}</div>${read.map((o,i)=>orderDiagnostic(o,i,false,visible.has(o),sourcePositions[i])).join("")}${excluded.map((o,i)=>orderDiagnostic(o,i,true,false)).join("")}</details>`;
}

export function lineCard({ line, base, s, state, title, warnings, hasWorkers, deadlines, idle=[], detailKey, openDetails }, now) {
  // Reality (FIO) vs estimate (the app moves the queue on from the FIO data).
  const sim = s.items;
  const done = sim.filter((p) => !p.uncertain && p.end <= now);
  const current = sim.filter((p) => p.uncertain || p.start <= now && p.end > now);
  // Future repeats of recurring orders are not listed: the ↻ on the order says it.
  const waiting = sim.filter((p) => p.start > now && !p.again).sort((a, b) => a.start - b.start);
  // «finisce» riguarda solo gli ordini in coda: quelli già in corso non contano (M1).
  const lastEnd = waiting.length ? Math.max(...waiting.map((p) => p.end)) : null;
  const bar = (p) => {
    const pct = Math.max(0, Math.min(100, ((now - p.start) / (p.end - p.start)) * 100));
    return `<div class="queue-bar${p.fio ? "" : " sim"}"><div style="width:${pct.toFixed(1)}%"></div></div>`;
  };
  const doneHtml = done.length
    ? `<div class="queue-order done">✓ Finiti (stima): ${done
        .slice(-6)
        .map((p) => `${productText(p.order)} alle ${escapeHTML(clock(p.end, now))}`)
        .join(", ")}${done.length > 6 ? ` e altri ${done.length - 6}` : ""}</div>`
    : "";
  const currentHtml = current
    .map((p) =>
      p.fio
        ? p.uncertain ? `<div class="queue-order queue-warn">▸ ${productText(p.order)} · attivo FIO, efficienza 0%: completamento non verificabile</div>` : `<div class="queue-order">▸ ${productText(p.order)} · ${Number.isFinite(p.start)?"iniziato "+escapeHTML(clock(p.start,now))+" · ":""}fine ${escapeHTML(clock(p.end, now))} (fra ${queueCountdown(p.end - now)})${bar(p)}</div>`
        : `<div class="queue-order sim">▹ ${productText(p.order)}${p.order.recurring ? " · ↻" : ""} · iniziato ${escapeHTML(clock(p.start, now))} (stima), fine ${escapeHTML(clock(p.end, now))} (fra ${queueCountdown(p.end - now)})${bar(p)}</div>`,
    )
    .join("");
  const SHOWN = 8;
  const queuedHtml =
    waiting
      .slice(0, SHOWN)
      .map(
        (p) =>
          `<div class="queue-order queued">⋯ ${productText(p.order)}${p.order.recurring ? " · ↻" : ""} · parte ${escapeHTML(clock(p.start, now))}, fine ${escapeHTML(clock(p.end, now))}</div>`,
      )
      .join("") + (waiting.length > SHOWN ? `<div class="queue-order queued">… e altri ${waiting.length - SHOWN}</div>` : "");
  const warnHtml = (warnings || []).map((w,n)=>{
    const key=detailKey+":warning:"+w.ticker;
    const label=w.at<now?"rischio precedente, esito attuale non verificabile":"avvio a rischio";
    const qty=v=>Number.isFinite(v)?money(v).replace(/,00$/,""):"N/D";
    return `<details class="queue-order queue-warn" data-queue-detail="${escapeHTML(key)}" data-warning-ticker="${escapeHTML(w.ticker)}" data-warning-at="${w.at}" data-warning-base="${escapeHTML(base?.siteId)}"${openDetails?.has(key)?" open":""}><summary>⚠ ${escapeHTML(w.ticker)} · ${qty(w.missing)} mancanti · ${escapeHTML(clock(w.at,now))} · ${escapeHTML(w.classification)}</summary><div>${escapeHTML(label)}: ${productText(w.order)}. Disponibili nello scenario: ${qty(w.available)}; necessari agli avvii simultanei: ${qty(w.required)}.</div><small>${!hasWorkers?"Fabbisogni lavoratori incompleti. ":w.workerNeed?(w.byWorkers?"Rischio con il consumo dei lavoratori. ":"Include il consumo dei lavoratori. "):""}Stima condizionata alla cronologia nota; prelievi a lotti ogni 24 h, fase e ripresa effettiva non verificabili.</small></details>`;
  }).join("");
  const idleGroups=new Map();
  for(const item of idle)if(!(warnings||[]).some(w=>w.at<=item.at))idleGroups.set(item.at,(idleGroups.get(item.at)||0)+1);
  const idleHtml=[...idleGroups].sort((a,b)=>a[0]-b[0]).map(([at,count])=>`<div class="queue-order queue-warn" data-idle-at="${at}">${count} ${count===1?"edificio":"edifici"} senza lavoro ${at<=now?"ora (stima)":escapeHTML("da "+clock(at,now)+" · stima")}</div>`).join("");
  const idleSlots=idle.filter(x=>x.at<=now).length;
  const orders = doneHtml + '<div class="queue-group-title">Attivi</div>' + (currentHtml||'<div class="mini">Nessun attivo determinabile.</div>') +
    '<div class="queue-group-title">In attesa (stima)</div>' + (queuedHtml||'<div class="mini">Nessun ordine in attesa nella cronologia nota.</div>');
  const more = [
    line.ordersKnown!==true ? "Coda FIO non disponibile" : waiting.length ? `In coda: ${waiting.length === 1 ? "1 ordine, finisce" : waiting.length + " ordini, l'ultimo finisce"} ${clock(lastEnd, now)}` : s.recurring ? "Nessun ordine distinto in attesa · ricorrenza" : s.ambiguous || s.flags.unknown ? "Successivo ordine non determinabile" : "Nessun ordine in coda",
    idleSlots > 0 && !s.queued ? `${idleSlots} di ${s.slots} edifici senza ordini nella cronologia nota` : "",
    s.ambiguous ? "⚠ Identità ricorrenze incerta: proiezione prudenziale" : "",
    s.stopped ? "Efficienza 0%: nessun nuovo avvio previsto" : "",
    s.truncated ? "Limite della proiezione raggiunto" : "",
    s.halted ? `⚠ ${s.halted === 1 ? "1 ordine sospeso" : s.halted + " ordini sospesi"}` : "",
    line.stale===true ? "⚠ Ultima coda conservata: aggiornamento incompleto o fallito, disponibilità ignota" : "",
    line.ordersKnown !== true ? "⚠ Lista ordini FIO non disponibile: reimporta" : "",
    line.fioOrders - line.orders.length === 1 ? "⚠ 1 ordine di FIO non leggibile" : line.fioOrders > line.orders.length ? `⚠ ${line.fioOrders - line.orders.length} ordini di FIO non leggibili` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const capacity=line.capacityKnown===true&&Number.isInteger(line.capacity)&&line.capacity>0?line.capacity+" "+(line.capacity===1?"edificio":"edifici"):"Numero edifici non disponibile";
  return `<div class="queue-line ${state.kind}"><div class="queue-head"><strong>${escapeHTML(title)}</strong><span class="mini">${capacity}</span></div>${deadlineCards(deadlines,now)}${orders}${(line.incompleteOrders||[]).map(o=>`<div class="queue-order queue-warn">Ordine ${o.index+1} · ${escapeHTML(o.recipe||"Ricetta ignota")} · ${escapeHTML(o.reason)}${o.halted?" · sospeso":""}${o.recurring===null?" · ricorrenza ignota":o.recurring?" · ricorrente":""} · ${productText(o)}</div>`).join("")}${warnHtml}${idleHtml}<div class="queue-more">${escapeHTML(more)}</div>${seenText(line, now)}${lineDiagnostics(line,new Set([...done.slice(-6),...current,...waiting.slice(0,SHOWN)].map(p=>p.order)),base?.lineSources?.[base.lines.indexOf(line)])}</div>`;
}

/** When FIO saw the line: anything changed in the game after that is not here. */
function seenText(line, now) {
  if (!line.seenAt) return "";
  const old = now - line.seenAt > OLD_SNAPSHOT_MS;
  return (
    `<div class="queue-seen${old ? " old" : ""}">FIO ha visto questa linea ${escapeHTML(clock(line.seenAt, now))} (${escapeHTML(ago(line.seenAt, now))}) con ${line.fioOrders ?? line.orders.length} ordini` +
    (old ? ". Gli ordini aggiunti dopo non compaiono: apri PROD nel gioco con FIO Client attivo." : "") +
    "</div>"
  );
}

/** Workers' supplies of a base for the Home: FIO figures plus the estimated end, or why there is no figure. */
export function supplyHtml(b, snap, since, now) {
  const note = (t) => `<div class="hint home-supply">${t}</div>`;
  if (!b.workers) {
    const st = snap.workforceStatus;
    return note(
      st === 204 ? "Lavoratori: FIO non ha ancora i dati (apri la schermata nel gioco con FIO Client attivo)." :
      st === 200 ? "Lavoratori: FIO non ha dati per questa base." :
      st > 0 ? `Lavoratori: dato non disponibile (HTTP ${st}).` : "Lavoratori: dato non disponibile, aggiorna da FIO.",
    );
  }
  if (!b.stocksKnown) return note("Lavoratori: le scorte della base non sono disponibili da FIO.");
  const supply = workerSupply(b, since);
  if (supply === null) return note("Lavoratori: consumo non disponibile o incompleto; autonomia non calcolabile. Reimporta FIO.");
  if (!supply.length) return note(b.workers.types.every(t=>t.population===0)?"Lavoratori: popolazione 0 verificata.":"Lavoratori: fabbisogno zero noto.");
  const row = (s) => {
    const left = s.runsOut - now;
    return `<div class="home-queue home-supply${left <= 0 ? " idle" : left <= 2 * 86400e3 ? " soon" : ""}"><span><button type="button" class="tk" data-material="${escapeHTML(s.ticker)}">${escapeHTML(s.ticker)}</button> ${escapeHTML(money(s.stock).replace(/,00$/, ""))}${s.essential ? "" : " · lusso"} · ${money(s.autonomyDays)} g</span><span class="home-queue-when">${left <= 0 ? "carenza possibile (stima)" : escapeHTML("carenza da " + clock(s.runsOut, now) + " (fra " + span(left) + ") · stima")}</span></div>`;
  };
  return `<div class="mini home-supply">Scorte per i lavoratori (prime carenze possibili; autonomia teorica)</div>${supply.slice(0, 3).map(row).join("")}`;
}

