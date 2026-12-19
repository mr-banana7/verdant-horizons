# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), escluso SPECIFICHE-IN-CORSO.md, che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N106
> Archivio (`STORIA.md`): radice della repo

## Regole
Ruoli, passaggi di stato (In attesa → Accettate → In corso → Fatte), consegne, aggiunte datate e voci rapide: `PROGETTO.md`, sezione 5b. Qui solo come funziona la coda.
- "Accettate" = decise, in coda. Non vuol dire "da fare adesso".
- Voce troppo grande: si propone di spezzarla prima di iniziare.
- "Fatte": UNA riga per voce (numero, titolo, versione); il testo completo sta in `STORIA.md`. Quando sono troppe, le più vecchie si accorpano in una riga di intervallo ("M1…M40: fatte, vedi STORIA.md"). I riferimenti nei documenti restano validi.
- "Scartate": una riga con il motivo, così nessuno le ripropone.
- "Specifiche in corso" stanno in SPECIFICHE-IN-CORSO.md, fuori dal tetto principale. Il testo lungo delle voci in altri stati (Accettate, In pausa, In attesa) sta in `STORIA.md`: qui la riga con il puntatore. Quando una voce passa a "In corso", la parte che serve a Sviluppo si copia in SPECIFICHE-IN-CORSO.md.
- Le righe "PROMEMORIA: ..." (es. package e chiave di firma) restano nella voce anche quando il resto passa in `STORIA.md` e non contano nei 300 caratteri. Mai il segreto stesso: solo il promemoria che esiste.

Formato di una voce: `[prefisso][n] [priorità A/B/C] Titolo breve. File: [...]. Decisione: [una riga]. Motivo: [una riga]`

## In corso
- M107 [A] Conservazione ultime code valide. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M107. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M108 [A] Refresh Produzione. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M108. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M109 [A] Ordini incompleti. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M109. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M110 [A] Carico SHIPMENT. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M110. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M111 [A] Completezza scorte. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M111. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M112 [A] Timestamp FIO per raccolta. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M112. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M113 [B] Diagnostica ordini. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M113. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M114 [A] Coerenza revisioni. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M114. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M115 [B] Consumi lavoratori leggibili. v66 correttiva, approvata 19/12/2026; dettagli: STORIA.md, 19/12/2026, M115. Passata a Sviluppo v66 il 19/12/2026; specifica in SPECIFICHE-IN-CORSO.md.
- M88 [A] Interfaccia comune: intestazioni, aggiornamenti contestuali, densità e navigazione; distinzione mercato/azienda. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M88. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N96), da provare su Android.
- M70 [B] Home: tre anticipi indipendenti, default 24h ciascuno, personalizzabili, categorie/preferenze persistenti; indipendenti da notifiche. Revisione approvata 15/12; ciclo 1. Dettagli: STORIA.md, M70 (15/12). Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N97), da provare preferenze e separazione notifiche.
- M69 [B] Home operativa: code senza lavoro, carenze produttive/lavoratori, alert prezzo separati; selettore azienda. Motore condiviso M49/M71 con M89, soglie M70. Ciclo 1. Dettagli: STORIA.md, M69 (15/12), precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N98), da provare su dati reali.
- M89 [B] Code: filtri, ordini attivi/in attesa, dettagli e criticità per linea; stesso motore scadenze/avvisi di M69. Dipende M88/M69/M71. Ciclo 1. Dettagli: STORIA.md, 15/12, M89 e precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N99), da provare scadenze e ricorrenze.
- M101 [B] Altro: menu a due colonne per ambito, preferenze e aggiornamento versione. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M101. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N100), da provare navigazione.
- M105 [B] Sospendere accesso a Pianificazione aziendale dal menu senza eliminare dati, scenari o codice. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M105. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N101), da provare; dati e scenari conservati.
- M90 [B] Inventari: quattro schede, griglia adattiva e ripartizione peso/volume; completamento M81 coordinato. Ciclo 2. Dettagli: STORIA.md, 15/12/2026, M90. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N102), da provare filtri e capacità.
- M91 [A] Inventari di basi, depositi affittati e stive: identificazione FIO verificata, disponibilità locale. Ciclo 2. Dettagli: STORIA.md, 15/12/2026, M91. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegna parziale v65 (N103), da provare; affitti FIO non verificati, non associati isolati.
- M92 [A] Lista acquisti: orizzonti distinti sullo stesso motore/ledger; ripartizione navi con peso, volume e unità indivisibili. Dipende M81/M91. Ciclo 2. Dettagli: STORIA.md, 15/12, M92 e precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v65 (N105), da provare su dati reali.
- M77 [B] Magazzini in Altro: inventari, capacità peso/volume, filtri e ricerca per base. Passata a Sviluppo v63 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v63 (N80), da provare.
- M78 [B] Piani manuali di carico/scarico parziali per nave e magazzino; scenari condizionali M71. Passata a Sviluppo v63 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v63 (N81), da provare. Più depositi: sola anteprima.
- M80 [B] Riserve minime aggiuntive per materiale/base; persistenti, collegate M81. Passata a Sviluppo v63 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v63 (N82), da provare.
- M81 [A] Fabbisogni ed eccedenze temporali con riserve e rifornimenti; dipende M71/M78/M80. Passata a Sviluppo v63 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegna parziale v63 (N83), da provare. N85: manca spazio liberabile; ripresa esplicitamente autorizzata per v65 (ciclo 2), solo N85. N104: consegnato riepilogo peso/volume liberabili v65, da provare; altre prove M81 invariate.
- M79 [B] Valorizzazione inventari a Bid/Ask e ripartizione scorte; dipende M77/M81. Passata a Sviluppo v63 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v63 (N84), da provare.
- M71 [A] Estendere motore M49 a scorte, capacità peso/volume, consumi e trasferimenti; verificare dati e arresti. Passata a Sviluppo v62 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v62 (N77), da provare. Capacità parziale, riprese non inferite.
- M74 [A] Bilancio: distinguere regime, prossime 24 h e valore residuo code; margine operativo stimato. Passata a Sviluppo v62 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v62 (N78), da provare. Costo residuo lavoratori ignoto.
- M82 [C] Strutture: riquadri compatti per edifici con elenco riparazioni FIO validamente vuoto; preservare M66/M68. Approvata e passata a Sviluppo v62 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v62 (N79), da provare.
- M68 [B] Strutture: riquadri a due colonne, condizione, riparazioni e costo totale; preservare M66. Passata a Sviluppo v61 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v61 (N73), da provare.
- M72 [B] Produzione: ricetta compatta, tabella margini, input/output e dettagli espandibili; formule invariate. Passata a Sviluppo v61 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v61 (N74), da provare.
- M73 [B] Code: scadenze in riquadri, countdown e date leggibili, refresh FIO in alto; regole M56/M64 invariate. Passata a Sviluppo v61 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v61 (N75), da provare.
- M76 [B] Navi: riquadri distinti, rotta, countdown, condizione e quattro barre in griglia; preservare dati. Passata a Sviluppo v61 il 14/12/2026; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v61 (N76), da provare. FlightId non verificato.
- M63 [B] Mercati: due colonne, variazioni giornaliere Bid e Ask. Approvata v60; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v60 (N68), da provare.
- M64 [B] Code: scadenze compatte e selettore base. Approvata v60; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v60 (N69), da provare.
- M65 [C] Selettore azienda senza Nessun profilo, anche con una sola azienda. Approvata v60; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v60 (N70), da provare.
- M66 [B] Strutture: selettore base, costo totale riparazione e ordinamento. Approvata v60; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v60 (N71), da provare.
- M67 [C] Notifiche: quattro anticipi predefiniti e personalizzato. Approvata v60; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v60 (N72), da provare.
- M56 [B] Prima e ultima disponibilità edifici. Approvata v59; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v59 (N64), da provare.
- M60 [B] Margini giornalieri, unitari e per ordine. Approvata v59; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v59 (N65), da provare.
- M61 [A] Verifica intervalli e arrotondamenti prelievi. Approvata v59; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v59 (N66), da provare. Verifica reale ancora aperta.
- M62 [B] Separazione Bilancio e Pianificazione. Approvata v59; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v59 (N67), da provare.
- M57 [A] Acquisire soddisfazione FIO per base, categoria e bene; distinguere zero da ignoto. Approvata 12/12; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v58 (N61), da provare dopo reimport FIO.
- M58 [B] Avvisi per bisogni non soddisfatti e rischi da scorte locali, con distinzione fra dato FIO e stima. Approvata 12/12; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v58 (N62), da provare dopo reimport FIO.
- M59 [A] Costi lavoratori stimati secondo soddisfazione rilevata, coerenti tra Produzione e Bilancio. Approvata 12/12; specifica in SPECIFICHE-IN-CORSO.md. Consegnata v58 (N63), da provare dopo reimport FIO.
- M35 [B] Test browser permanenti in CI prima dell'APK, inclusi test economici v56. Prima attività v57. Specifica in SPECIFICHE-IN-CORSO.md. Consegnata v57 (N53): CI permanente 53/53, build verde; da confermare.
- M49 [A] Motore unico per Bilancio, Code e avvisi scorte; ricorrenti riaccodati all'avvio. Specifica v57. Consegnata v57 (N55), da provare su FIO reale.
- M50 [A] Diagnostica v57 (N54). Soddisfazione e fabbisogni WF verificati su Katoa (STORIA.md, 12/12); consumi effettivi, identità ricorrenze e attivi a 0% ancora non verificati. Servono /production e screenshot pertinenti; non risolta.
- M51 [B] Validare completezza produzione e fabbisogni; dati invalidi non equivalgono a zero. Specifica v57. Consegnata v57 (N56), reimport FIO e prova necessari.
- M52 [B] Home: distinguere consumi sconosciuti da consumi nulli. Specifica v57. Consegnata v57 (N57), da provare.
- M53 [B] Riordinare ricette dopo modifica dei margini senza chiuderle. Specifica v57. Consegnata v57 (N58), da provare.
- M54 [C] Esplicitare orizzonte, disponibilità materiali e costi teorici del Bilancio. Specifica v57. Consegnata v57 (N59), da provare.

- M41 [A] Simulazione economica con soddisfazione ed efficienza. Distinguere dati FIO da ipotesi e non applicare due volte i bonus. Specifica v56. Consegnata v56 (N43), da provare.
- M42 [A] Bilancio: escludere ordini non ricorrenti già terminati dalla previsione. Specifica v56. Consegnata v56 (N44), da provare.
- M43 [A] Efficienza zero: non sostituirla con 100%. Specifica v56. Consegnata v56 (N45), da provare.
- M44 [B] Bisogni da tutte le basi, senza usare solo la prima. Specifica v56. Consegnata v56 (N46), da provare.
- M45 [B] Efficienza media ponderata per numero di edifici. Specifica v56. Consegnata v56 (N47), da provare.
- M46 [B] Bilancio: code ricorrenti, miste e parallele. Specifica v56. Consegnata v56 (N48), da provare.
- M47 [B] Bilancio parziale esplicito quando mancano dati o prezzi. Specifica v56. Consegnata v56 (N49), da provare.
- M48 [C] Consumi ogni 24 ore: correggere testi e distinguere tempi di prelievo stimati. Specifica v56. Consegnata v56 (N50), da provare.

- M25 [B] Bisogni pertinenti e spunte. Consegnata v56 (N51), controllo positivo salvo ordinamento (M53); utente segnala spunte non visibili in screenshot Situazione FIO, correzione UI consegnata v57 (M55/N60); da provare in Simulazione.

- M29 [C] Anticipo personalizzato notifiche. Impostazione verificata; notifiche ad app chiusa funzionanti (conferma utente 9/12), ma anticipo personalizzato effettivo ancora da confermare.
- M34 [C] `paths-ignore` per i `*.md` nel workflow. File: `.github/workflows/android.yml`. Motivo: i commit di soli documenti non devono rifare la build. Stato: consegnata v50, da provare.
- M32 [B] Diagnostica estesa: copiare la risposta grezza di `/sites`, delle navi e dei voli di FIO. File: `js/fio.js`, `index.html`. Decisione: stesso pulsante di v47, più risposte; serve a verificare M27 e M28 su dati reali (regola 4b). Motivo: non si sa quali campi dia FIO. Temporanea, come M23. Stato: consegnata v49 (N14), da provare.

- M5 [B] Home per base con scorte dei lavoratori. File: `js/queues.js`, `js/fio.js`, `js/balance.js`, `index.html`. Decisione: un blocco per base, con code in scadenza e giorni di scorte (da `/storage` e `/workforce`). Motivo: con più basi la Home mista confonde. Dettagli: STORIA.md, M5. Aggiunta del 7/12: qui entrano anche i materiali «dati ai lavoratori» di M2 (campi `/workforce`, da verificare su dati reali). Stato: consegnata v48 (N9), da provare. Prova 9/12: una base coerente; separazione multibase ancora non verificabile.

## Accettate (decise, in coda)

- M93 [B] Produzione: griglia due colonne, dettaglio a schede, filtri e ordinamento netto. Ciclo 3. Dettagli: STORIA.md, 15/12/2026, M93.
- M94 [B] Storico stimato 7/30/90 giorni; definire/approvare cadenza, conservazione, deduplica e identità serie prima di sviluppo. Dipende M75. Ciclo 3. Dettagli: STORIA.md, 15/12, M94 e precisazioni Controllo.
- M95 [B] Mercati: categorie, preferiti, eccedenze, densità e ordinamenti. Ciclo 4. Dettagli: STORIA.md, 15/12/2026, M95.
- M96 [B] Materiale: schede prezzi, ordini, storico, alert, ricette e comandi APEX. Ciclo 4. Dettagli: STORIA.md, 15/12/2026, M96.
- M97 [A] Simulatore per quantità sull'intera profondità disponibile, indipendente dalle 5 migliori offerte visualizzate; cambi e M92. Ciclo 4. Dettagli: STORIA.md, 15/12, M97 e precisazioni Controllo.
- M98 [B] Navi: riquadri compatti, ordinamento arrivi, filtri e collegamenti a stive e trasferimenti. Ciclo 5. Dettagli: STORIA.md, 15/12/2026, M98.
- M99 [B] Strutture: griglia adattiva, filtri, ordinamenti e dettagli. Ciclo 5. Dettagli: STORIA.md, 15/12/2026, M99.
- M100 [A] Riparazioni: selezione edifici, fabbisogno cumulativo e lista acquisti; dipende M92/M99. Ciclo 5. Dettagli: STORIA.md, 15/12/2026, M100.
- M102 [B] Profili e FIO: schede aziende, collegamento, backup, diagnostica e stati coerenti. Ciclo 6. Dettagli: STORIA.md, 15/12/2026, M102.
- M103 [B] Anticipi separati code/navi; migrazione, compatibilità bridge e nativo Android, test JS/Java e prova reale. Ciclo 6. Dettagli: STORIA.md, 15/12, M103 e precisazioni Controllo.
- M104 [C] Cambi: convertitore in alto, tassi manuali compatti, data modifica e comandi APEX. Ciclo 6. Dettagli: STORIA.md, 15/12/2026, M104.
- M22 [B] Uscite in 2 versioni. Decisione: gruppo 1 = M1-M4; gruppo 2 = M5-M6 (v48; la v47 è solo il pulsante diagnostico, N7-N8), poi M7. Motivo: meno aggiornamenti; M5-M6 leggono campi FIO non verificati e non devono bloccare il resto. M9 uscita a parte (N1). Approvata il 7/12/2026.

- M75 [B] Bilancio: Rendimento/Previsioni/Code residue, grafici e linee compatte; dipende M74. Revisione approvata 15/12; ciclo 3. Dettagli: STORIA.md, M75 (15/12).

Roadmap approvata dall'utente 15/12/2026: v65 = cicli 1–2 (M88/M70/M69/M89/M101/M105; M90/M91/M81-N85/M92), autorizzata; v66 = M107–M115, correzioni dedicate approvate e autorizzate 19/12/2026, In corso; v67 = cicli 3–4 (M93/M75/M94; M95/M96/M97), Accettate; v68 = cicli 5–6 (M98/M99/M100; M102/M103/M104), Accettate. M106/N93 verificata e approvata il 15/12/2026: via libera ai cicli 1–2; workflow semplificato da v65, vedi mandato in SPECIFICHE-IN-CORSO.md. Una PR per versione, commit distinti per voce, verifiche intermedie mirate, CI completa verde prima e dopo merge, evitare APK intermedi non necessari senza indebolire i controlli. Specifiche e precisazioni: STORIA.md, 15/12/2026. Verifiche pregresse invariate; M31 sospesa.

## In pausa (con motivo e cosa la sblocca)
- M31 [C] Simulatore avanzato di basi (stile PRUNplanner), possibile futuro ciclo; sospeso, non autorizzato. M16 resta valido. M105 nasconde pianificazione attuale senza cancellarla. Dettagli: STORIA.md, 15/12/2026.

## In attesa (proposte, da approvare)
- M10 [B] Tutorial mobile dei comandi del gioco, dai base agli avanzati (navi, nuova base). File: nuova vista. Motivo: richiesta iniziale dell'utente. Servono le sue indicazioni d'uso da telefono; comandi da verificare sul manuale APEX. Include spiegare le voci dell'app e che per usare FIO si devono aprire certe schermate (appunto dell'utente, 8/12).
- M11 [C] Analisi delle sezioni non ancora riviste: Profili e FIO, Notifiche, Home. Motivo: stessa discussione fatta per le altre (a cosa serve, sistemare o togliere).
- M23 [C] Togliere il pulsante diagnostico «Copia risposta /workforce» (v47). File: `js/fio.js`, `index.html`. Motivo: era temporaneo, serviva a verificare i campi (fatto per `/workforce`). Quando: dopo la prova di M5-M6 e se `/building` non serve più.
- M30 [B] Scadenze dei materiali seguendo la produzione impostata dall'utente, in Home o altrove. Si appoggia a M5 e M24: da rivedere dopo la prova della v48.
- M12 [C] Licenza per la repo (MIT proposta). File: `LICENSE`.

## Fatte
- M106 Gate grafico permanente riutilizzabile — prerequisito v65, v64 invariata, N93; verificata e approvata da Controllo e confermata dall'utente 15/12/2026. Procedura GATE-GRAFICO.md; dettagli STORIA.md.
- M83 Baseline v63 e mappa dipendenze — v64, N86; confermata 15/12.
- M84 Motori produttivi, previsionali ed economici modulari — v64, N87; confermata 15/12.
- M85 Servizi dati, FIO e cache separati — v64, N88; confermata 15/12.
- M86 Rendering e CSS separati — v64, N89/N91/N92; confermata 15/12.
- M87 Test e matrice B01–B77, confronto visivo calibrato — v64, N90/N91/N92; confermata 15/12.
- M33 Documentazione dei flussi in ARCHITETTURA.md — v64, N90; confermata 15/12.
- M55 Checkbox e griglia mobile a due colonne in Simulazione, v57; prova positiva 12/12 (STORIA.md).
- M7 Bilancio automatico da FIO — v54, prova 9/12 (ricorrenza FIO letta: 0 sì, 7 no; eventuale discrepanza col gioco da verificare separatamente).
- M28 Navi, carico e carburante — v54, prova 9/12 (FF 300/300 su entrambe).
- M1 Fine ultimo ordine in coda — v46; prova 9/12
- M6 Lordo e netto affiancati — v48; prova 9/12
- M24 Avvisi materiali e lavoratori — v51; prova 9/12
- M27 Strutture e indicazione elenco FIO vuoto — v51; prova 9/12
- M36 Autonomia scorte leggibile — v51; prova 9/12
- M37 Danno tappe in percentuale — v51; prova 9/12
- M38 Diagnostica magazzini — v51; prova 9/12
- M39 Efficienza FIO — v51; prova 9/12
- M40 Righe Mercati ridotte — v51; prova 9/12
- M2 Mercati: «I miei materiali» (con quelli dei lavoratori) — v46/v48, provata il 9/12 (icone un po' troppo grandi: M40)
- M3 Via la simulazione manuale; avvisi di materiali mancanti in Code — v46, provata il 9/12
- M4 Cambi: comandi APEX `FX` e `FXP` accanto ai tassi — v46, provata il 9/12
- M8 La chiave FIO salvata resta dopo aver chiuso l'app — verificata dall'utente il 9/12
- M26 Produzione: elenco ricette nascosto con tasto «Mostra elenco completo» — v49, provata il 9/12
- M9 Test del browser nella repo (30 controlli, `python3 tests/run.py`): 30 ok, 0 falliti sulla v46, 8/12
- M13 Code che avanzano da sole (stima distinta dai dati FIO) e ordini visti da FIO, per edificio — v45
- M14 Ordini in coda elencati uno per uno — v44
- M15 Chiave FIO nel Keystore, controllo ad app chiusa, anticipi multipli — v43
- M16 Gestionale e non planner (esiste PrUn Planner) — decisione
- M17 App Android nativa, non solo PWA (notifiche ad app chiusa) — decisione
- M18 L'aggiornamento FIO resta manuale, base per base: FIO riceve i dati solo quando si apre la scheda nel gioco — decisione

## Scartate
- M19 Compravendite eseguite dall'app: FIO è in sola lettura e automatizzare il gioco rischia l'account. Resta il comando APEX da copiare.
- M20 Stima automatica dei cambi: FIO non li fornisce e non sono verificabili.
- M21 Aggiornamento FIO in automatico: FIO riceve i dati solo quando si apre la scheda nel gioco.

## Specifiche in corso
Testo vincolante integralmente trasferito in [SPECIFICHE-IN-CORSO.md](SPECIFICHE-IN-CORSO.md); conservate tutte le aggiunte datate e il mandato #96. Snapshot originario: [694f68b](https://github.com/mr-banana7/verdant-horizons/blob/694f68b469b60a1d44125bd4c87962aa23f82507/MODIFICHE.md). Nessun cambiamento di ID, stato, priorità o ricevuta N95.
