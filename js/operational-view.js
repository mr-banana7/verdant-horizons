// M69: presentation only. Home and Code read the same operational model.
import { escapeHTML, money } from "./util.js";
import { clock,span,ago } from "./queue-format.js";
const esc=escapeHTML, fmt=n=>money(n).replace(/,00$/,"");
const when=(t,now)=>t<=now?"ora o già possibile":clock(t,now)+" · fra "+span(t-now);
export function homeWarnings(model,snapshot,now) {
  if(!snapshot)return "Importa l'azienda da FIO per vedere le criticità.";
  if(!model.bases.length)return '<p class="hint">Dati FIO insufficienti: nessuna base verificabile.</p>';
  const blocks=model.bases.map(b=>{
    const cards=b.warnings.map(w=>{
      const names=w.lines.map(i=>b.records[i]?.line.building).filter(Boolean).join(", ");
      const date=esc(when(w.at,now));
      let label,detail,view;
      if(w.kind==="idle"){
        label=fmt(w.idleCount)+" edifici senza lavoro · "+names;
        detail="Nessun ordine successivo nella cronologia nota.";
        view="plannerView";
      } else {
        label=w.ticker+" · "+(w.kinds.includes("production")?"Avvio a rischio":"Scorte lavoratori");
        const parts=[];
        if(w.productionMissing!==null)parts.push("Produzione: "+fmt(w.productionMissing)+" mancanti"+(names?" · "+names:""));
        if(w.workerMissing!==null)parts.push("Lavoratori: "+fmt(w.workerMissing)+" mancanti · "+(w.workerKinds||[]).join("/"));
        if(w.available!==null)parts.push("Disponibili nello scenario: "+fmt(w.available));
        detail=parts.join(" · ");
        view=w.kinds.includes("production")?"plannerView":"warehousesView";
      }
      return `<button type="button" class="secondary operational-warning ${esc(w.classification)}" data-nav="${view}" data-operational="${esc(w.kind)}" data-at="${w.at}" data-ticker="${esc(w.ticker||"")}" data-base="${esc(b.base.siteId)}"><strong>${esc(label)}</strong><span>${date} · ${esc(w.classification)}</span><small>${esc(detail)}</small></button>`;
    }).join("");
    const scope=b.settings.idle.enabled||b.settings.production.enabled||b.settings.workers.enabled;
    const empty=!scope?"Categorie operative disattivate.":b.complete?"Nessun intervento necessario nelle categorie e soglie attive.":"Nessuna criticità determinabile dai dati disponibili.";
    return `<section class="home-base"><b>${esc(b.base.planet||"Base")}</b>${cards||'<div class="hint">'+empty+'</div>'}${b.issues.length?'<details class="info"><summary>Dati incompleti o incerti</summary><p>'+esc(b.issues.join(" · "))+'</p></details>':""}</section>`;
  }).join("");
  return blocks+`<div class="mini">Import FIO: ${esc(Number.isFinite(Date.parse(snapshot.syncedAt))?ago(snapshot.syncedAt,now):"non disponibile")}.</div>`;
}
