# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N72 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Sviluppo cancella le note già lette (fino al numero scritto in `MODIFICHE.md`) a ogni "Addios".

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note
- N53 consegnata. M35 v57: test permanenti prima della build; baseline v56 30+14 verde (48592080500), finale 30 standard + 23 regressioni, test Java e APK verdi (48594233349, 47c64bb). Runner bloccante anche per crash/errori pagina; firma, pubblicazione e paths-ignore invariati.
- N54 consegnata (solo diagnostica e gestione prudenziale). M50 v57: copia linea /production integra, senza chiave; fixture di legami certi/distinti/ambigui verdi. Verifica FIO reale SOSPESA e voce non risolta: servono estratti /production, /workforce e screenshot (anche attivo a 0%, se disponibile); identità e forniture effettive non dimostrate, nessun link dedotto da ricetta/durata.
- N55 consegnata. M49 v57: eventi condivisi Code/Bilancio/avvisi, riaccodamento all'avvio, attivi a 0% incerti, nessun nuovo avvio. Test misti/paralleli, scorte e notifiche verdi; regressione temporale risolta con fallback all'ora di import. Identità ambigue: proiezione prudenziale, non certezza.
- N56 consegnata. M51 v57: HTTP 200 invalido, Orders assente/vuoto, bisogni uniformemente incompleti e prezzi mancanti verificati; parzialità esplicita, vecchie snapshot senza provenienza richiedono reimport.
- N57 consegnata. M52 v57: popolazione zero verificata, fabbisogno zero noto e dato assente/invalido distinti; autonomia a lotti preservata, test verdi.
- N58 consegnata. M53 v57: riordino effettivo dopo spunte, filtri, ricette e dettagli aperti per ID; test inversione di posizione e Bilancio invariato verdi.
- N59 consegnata. M54 v57: orizzonte 24 h, ciclo 30 h senza completamenti e normalizzazione finite verificati; disponibilità materiali ipotetica e fabbisogni teorici inclusi lussi dichiarati, nessun rendimento a regime aggiunto.
- N60 consegnata. Voce rapida: spunte selezionabili/deselezionabili in Simulazione, griglia rettangolare mobile a due colonne, legenda, dettaglio e ricetta aperta. Test Chromium a 320/390/540 px verdi; checkbox native esplicite, causa sul telefono non confermata, prova reale ancora necessaria.
- N61 consegnata. M57 v58: soddisfazione e timestamp per base/categoria/bene, zero/ignoto/invalido distinti; reimportare e confrontare Katoa, intermedi solo fixture.
- N62 consegnata. M58 v58: soddisfazione FIO distinta da rischio scorte locali, etichette anche testuali e dettaglio Home; rischio a 2 giorni come modello precedente. Da provare su FIO reale.
- N63 consegnata. M59 v58: costo condiviso all'Ask, pieno fabbisogno solo con bisogni al 100%; netto non determinabile se parziale, teorico e subtotal espliciti. Da provare dopo reimport; simulazione invariata, consumi effettivi non verificati.
- N64 consegnata. M56 v59: prima disponibilità e fine coda condividono gli eventi; ricorrenti/ignoti distinti. Da provare Home e Code reali.
- N65 consegnata. M60 v59: lordo/netto al giorno a regime, unità singola e ordine ipotetico, multiplo intero, durata e costi scalati; Bilancio invariato. Da provare 10 RAT ×3.
- N66 consegnata (verifica reale aperta). M61 v59: molp 6/5/2024 conferma prelievo intero per eccesso e intervallo prolungato (https://com.prosperousuniverse.com/t/displaying-consumables-in-inventory-with-decimals/6376/2). Scenario rischio prudenziale ceil per categoria ogni 24 h; costi/autonomia teorici frazionari invariati. Katoa conferma solo fabbisogni: fase, raggruppamento, ritardo e quantità effettive da verificare con storico scorte, eventi eccezionali esclusi.
- N67 consegnata. M62 v59: Bilancio FIO e Pianificazione aziendale separati, totale solo multibase; scenario e profilo reale indipendenti, dati salvati mantenuti. Da provare navigazione e persistenza sul telefono.
- N68 consegnata. M63 v60: due colonne, delta Bid/Ask locali UTC, N/D senza riferimento; CXPC non dimostra chiusure separate. Da provare dopo due giorni con rilevazioni.
- N69 consegnata. M64 v60: filtro base solo Code, disponibilità e completamento uniti alla precisione del minuto; notifiche invariate. Da provare più basi.
- N70 consegnata. M65 v60: selettori solo aziende, fallback profilo valido; scenario indipendente, dati locali precedenti accessibili separatamente. Da provare una/multiple aziende.
- N71 consegnata. M66 v60: riparabili per condizione, produttivi, HB raggruppati, CM ultimo salvo riparazione indicata; filtro base, totale Ask o N/D. Elenco vuoto non prova esenzione. Da provare cambio Exchange e basi reali.
- N72 consegnata. M67 v60: 1440/120/60/0 predefiniti, anticipi validi precedenti conservati come personalizzati, default precedente 15 min mantenuto. Da provare ricezione su telefono.
