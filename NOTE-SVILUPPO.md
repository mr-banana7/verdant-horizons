# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N92 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Sviluppo cancella le note già lette (fino al numero scritto in `MODIFICHE.md`) a ogni "Addios".

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note

- N80 consegnata. Voce M77. Versione: v63. Cosa cambia: Magazzini per azienda/base/deposito, inventario, capacità FIO, ricerca e ordinamento. Da provare: più depositi reali, associazioni e timestamp, dati mancanti.
- N81 consegnata. Voce M78. Versione: v63. Cosa cambia: piani locali parziali, anteprima peso/volume, riconferma dopo import, backup o scadenza; con più depositi solo anteprima isolata, orario manuale entro 14 giorni, nessuna associazione volo-nave inferita. Da provare: carico/scarico reali, modifica e annullamento.
- N82 consegnata. Voce M80. Versione: v63. Cosa cambia: riserva globale per ogni base e override locale anche zero, persistenti e validate in backup. Da provare: cambio profilo, import precedente e riserva superiore alle scorte.
- N83 consegnata. Voce M81. Versione: v63. Cosa cambia: fabbisogno cronologico M71, riserve, carenze ed eccedenze potenziali, orizzonte iniziale 7 giorni; integrazioni nelle viste, riparazioni non impegnate automaticamente. Da provare: cronologia reale, carenze intermedie e scenari condizionali; con dati insufficienti eccedenze ignote.
- N84 consegnata. Voce M79. Versione: v63. Cosa cambia: valori Bid/Ask e subtotali parziali, ripartizione scorte per destinazione in unità, separati dal margine. Da provare: mercati, depositi e prezzi mancanti.
- N85 problema. Voce M81. La v63 mostra quantità eccedente e peso/volume dell'inventario, ma manca il riepilogo esplicito dello spazio potenzialmente liberabile (eccedenza × dimensioni unitarie, N/D se ignote). La consegna M81 resta parziale per questo punto; serve completarlo al prossimo passaggio autorizzato.
- N86 consegnata. Voce M83. Versione: v64. Cosa cambia: baseline v63, mappa e prove numeriche/visive in BASELINE-M83.md. Da provare: verifica indipendente Controllo.
- N87 consegnata. Voce M84. Versione: v64. Cosa cambia: motori ES separati, formule ed export compatibili. Da provare: parità con dati FIO reali e situazioni già pendenti.
- N88 consegnata. Voce M85. Versione: v64. Cosa cambia: servizi, cache e persistenza isolati; prova PWA v63 e backup precedenti. Da provare: aggiornamento APK sul dispositivo, Keystore e dati reali.
- N89 consegnata. Voce M86. Versione: v64. Cosa cambia: controller, rendering e CSS separati, parità pixel delle viste campione. Da provare: interazioni, countdown, notifiche, accessibilità sul telefono.
- N90 consegnata. Voce M87/M33. Versione: v64. Cosa cambia: matrice 77 controlli, test mirati, ARCHITETTURA.md e gate. Da provare: revisione Controllo dell'intero ciclo; roadmap sospesa, nessuna chiusura automatica.
- N91 proposta. M86/M87: confronto visivo non deterministico, consegna bloccata. Confronto PNG diretto (RGBA, digest ZIP verificati): due acquisizioni della stessa v63, script identico blob 2424ac6, artifact 16791838670 e 16820676023, differiscono di 102 pixel in Code desktop, max 1/255 RGB, alfa invariato; la v64 del secondo artifact coincide esattamente con la prima v63. Artifact 16819648648: 17 pixel in Bilancio mobile (x137–144, y15–44), max 1/255 RGB, alfa invariato, tutti e quattro i JSON con digest M83. Non è ancora dimostrata la riproducibilità dei 17 pixel con le ultime opzioni Chromium. Opzioni: mantenere confronto esatto singolo (instabile), oppure calibrare con tre acquisizioni indipendenti v63 predefinite, stessa CI e configurazione. Raccomandazione: decodifica PNG indipendente, dimensioni e struttura/layout/stili/testi invariati, pixel stabili identici, su pixel instabili accettare esclusivamente valori RGBA realmente osservati nella v63 alla medesima coordinata; nessuna soglia arbitraria, nessuna area mascherata, nessun tentativo fino al verde. Fallire per valori nuovi o variazioni strutturali; archiviare tutte le immagini, differenze e risultati di calibrazione. Validare anche con controlli negativi su modifiche grafiche intenzionali e mantenere tutti gli altri gate. Serve approvazione Discussione prima di cambiare criterio, nel rispetto di PROGETTO.md §4.10. Nessun merge/release; M87 non consegnata effettivamente.
- N92 consegnata (nota preparata, CI e pubblicazione ancora da verificare). Voce N91/M87. Versione: v64. Cosa cambia: confronto calibrato su tre v63 autorizzato dall'utente, decodifica PNG indipendente, parità esatta del rendering e tuple RGBA osservate, controlli negativi, evidenze archiviate. Da provare: CI finale, Controllo indipendente e dispositivo reale; nessuna chiusura automatica.
