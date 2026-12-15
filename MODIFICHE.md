# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), esclusa la sezione "Specifiche in corso", che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N95
> Archivio (`STORIA.md`): radice della repo

## Regole
Ruoli, passaggi di stato (In attesa → Accettate → In corso → Fatte), consegne, aggiunte datate e voci rapide: `PROGETTO.md`, sezione 5b. Qui solo come funziona la coda.
- "Accettate" = decise, in coda. Non vuol dire "da fare adesso".
- Voce troppo grande: si propone di spezzarla prima di iniziare.
- "Fatte": UNA riga per voce (numero, titolo, versione); il testo completo sta in `STORIA.md`. Quando sono troppe, le più vecchie si accorpano in una riga di intervallo ("M1…M40: fatte, vedi STORIA.md"). I riferimenti nei documenti restano validi.
- "Scartate": una riga con il motivo, così nessuno le ripropone.
- "Specifiche in corso" stanno in fondo, fuori dal tetto principale. Il testo lungo delle voci in altri stati (Accettate, In pausa, In attesa) sta in `STORIA.md`: qui la riga con il puntatore. Quando una voce passa a "In corso", la parte che serve a Sviluppo si copia nelle specifiche.
- Le righe "PROMEMORIA: ..." (es. package e chiave di firma) restano nella voce anche quando il resto passa in `STORIA.md` e non contano nei 300 caratteri. Mai il segreto stesso: solo il promemoria che esiste.

Formato di una voce: `[prefisso][n] [priorità A/B/C] Titolo breve. File: [...]. Decisione: [una riga]. Motivo: [una riga]`

## In corso
- M88 [A] Interfaccia comune: intestazioni, aggiornamenti contestuali, densità e navigazione; distinzione mercato/azienda. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M88. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M70 [B] Home: tre anticipi indipendenti, default 24h ciascuno, personalizzabili, categorie/preferenze persistenti; indipendenti da notifiche. Revisione approvata 15/12; ciclo 1. Dettagli: STORIA.md, M70 (15/12). Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M69 [B] Home operativa: code senza lavoro, carenze produttive/lavoratori, alert prezzo separati; selettore azienda. Motore condiviso M49/M71 con M89, soglie M70. Ciclo 1. Dettagli: STORIA.md, M69 (15/12), precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M89 [B] Code: filtri, ordini attivi/in attesa, dettagli e criticità per linea; stesso motore scadenze/avvisi di M69. Dipende M88/M69/M71. Ciclo 1. Dettagli: STORIA.md, 15/12, M89 e precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M101 [B] Altro: menu a due colonne per ambito, preferenze e aggiornamento versione. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M101. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M105 [B] Sospendere accesso a Pianificazione aziendale dal menu senza eliminare dati, scenari o codice. Ciclo 1. Dettagli: STORIA.md, 15/12/2026, M105. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M90 [B] Inventari: quattro schede, griglia adattiva e ripartizione peso/volume; completamento M81 coordinato. Ciclo 2. Dettagli: STORIA.md, 15/12/2026, M90. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M91 [A] Inventari di basi, depositi affittati e stive: identificazione FIO verificata, disponibilità locale. Ciclo 2. Dettagli: STORIA.md, 15/12/2026, M91. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M92 [A] Lista acquisti: orizzonti distinti sullo stesso motore/ledger; ripartizione navi con peso, volume e unità indivisibili. Dipende M81/M91. Ciclo 2. Dettagli: STORIA.md, 15/12, M92 e precisazioni Controllo. Passata a Sviluppo v65 il 15/12/2026, M106 approvata; specifica sotto.
- M77 [B] Magazzini in Altro: inventari, capacità peso/volume, filtri e ricerca per base. Passata a Sviluppo v63 il 14/12/2026; specifica sotto. Consegnata v63 (N80), da provare.
- M78 [B] Piani manuali di carico/scarico parziali per nave e magazzino; scenari condizionali M71. Passata a Sviluppo v63 il 14/12/2026; specifica sotto. Consegnata v63 (N81), da provare. Più depositi: sola anteprima.
- M80 [B] Riserve minime aggiuntive per materiale/base; persistenti, collegate M81. Passata a Sviluppo v63 il 14/12/2026; specifica sotto. Consegnata v63 (N82), da provare.
- M81 [A] Fabbisogni ed eccedenze temporali con riserve e rifornimenti; dipende M71/M78/M80. Passata a Sviluppo v63 il 14/12/2026; specifica sotto. Consegna parziale v63 (N83), da provare. N85: manca spazio liberabile; ripresa esplicitamente autorizzata per v65 (ciclo 2), solo N85.
- M79 [B] Valorizzazione inventari a Bid/Ask e ripartizione scorte; dipende M77/M81. Passata a Sviluppo v63 il 14/12/2026; specifica sotto. Consegnata v63 (N84), da provare.
- M71 [A] Estendere motore M49 a scorte, capacità peso/volume, consumi e trasferimenti; verificare dati e arresti. Passata a Sviluppo v62 il 14/12/2026; specifica sotto. Consegnata v62 (N77), da provare. Capacità parziale, riprese non inferite.
- M74 [A] Bilancio: distinguere regime, prossime 24 h e valore residuo code; margine operativo stimato. Passata a Sviluppo v62 il 14/12/2026; specifica sotto. Consegnata v62 (N78), da provare. Costo residuo lavoratori ignoto.
- M82 [C] Strutture: riquadri compatti per edifici con elenco riparazioni FIO validamente vuoto; preservare M66/M68. Approvata e passata a Sviluppo v62 il 14/12/2026; specifica sotto. Consegnata v62 (N79), da provare.
- M68 [B] Strutture: riquadri a due colonne, condizione, riparazioni e costo totale; preservare M66. Passata a Sviluppo v61 il 14/12/2026; specifica sotto. Consegnata v61 (N73), da provare.
- M72 [B] Produzione: ricetta compatta, tabella margini, input/output e dettagli espandibili; formule invariate. Passata a Sviluppo v61 il 14/12/2026; specifica sotto. Consegnata v61 (N74), da provare.
- M73 [B] Code: scadenze in riquadri, countdown e date leggibili, refresh FIO in alto; regole M56/M64 invariate. Passata a Sviluppo v61 il 14/12/2026; specifica sotto. Consegnata v61 (N75), da provare.
- M76 [B] Navi: riquadri distinti, rotta, countdown, condizione e quattro barre in griglia; preservare dati. Passata a Sviluppo v61 il 14/12/2026; specifica sotto. Consegnata v61 (N76), da provare. FlightId non verificato.
- M63 [B] Mercati: due colonne, variazioni giornaliere Bid e Ask. Approvata v60; specifica sotto. Consegnata v60 (N68), da provare.
- M64 [B] Code: scadenze compatte e selettore base. Approvata v60; specifica sotto. Consegnata v60 (N69), da provare.
- M65 [C] Selettore azienda senza Nessun profilo, anche con una sola azienda. Approvata v60; specifica sotto. Consegnata v60 (N70), da provare.
- M66 [B] Strutture: selettore base, costo totale riparazione e ordinamento. Approvata v60; specifica sotto. Consegnata v60 (N71), da provare.
- M67 [C] Notifiche: quattro anticipi predefiniti e personalizzato. Approvata v60; specifica sotto. Consegnata v60 (N72), da provare.
- M56 [B] Prima e ultima disponibilità edifici. Approvata v59; specifica sotto. Consegnata v59 (N64), da provare.
- M60 [B] Margini giornalieri, unitari e per ordine. Approvata v59; specifica sotto. Consegnata v59 (N65), da provare.
- M61 [A] Verifica intervalli e arrotondamenti prelievi. Approvata v59; specifica sotto. Consegnata v59 (N66), da provare. Verifica reale ancora aperta.
- M62 [B] Separazione Bilancio e Pianificazione. Approvata v59; specifica sotto. Consegnata v59 (N67), da provare.
- M57 [A] Acquisire soddisfazione FIO per base, categoria e bene; distinguere zero da ignoto. Approvata 12/12; specifica sotto. Consegnata v58 (N61), da provare dopo reimport FIO.
- M58 [B] Avvisi per bisogni non soddisfatti e rischi da scorte locali, con distinzione fra dato FIO e stima. Approvata 12/12; specifica sotto. Consegnata v58 (N62), da provare dopo reimport FIO.
- M59 [A] Costi lavoratori stimati secondo soddisfazione rilevata, coerenti tra Produzione e Bilancio. Approvata 12/12; specifica sotto. Consegnata v58 (N63), da provare dopo reimport FIO.
- M35 [B] Test browser permanenti in CI prima dell'APK, inclusi test economici v56. Prima attività v57. Specifica sotto. Consegnata v57 (N53): CI permanente 53/53, build verde; da confermare.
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

Roadmap approvata dall'utente 15/12/2026: v65 = cicli 1–2 (M88/M70/M69/M89/M101/M105; M90/M91/M81-N85/M92), autorizzata; v66 = cicli 3–4 (M93/M75/M94; M95/M96/M97), Accettate; v67 = cicli 5–6 (M98/M99/M100; M102/M103/M104), Accettate. M106/N93 verificata e approvata il 15/12/2026: via libera ai cicli 1–2; workflow semplificato da v65, vedi mandato sotto. Una PR per versione, commit distinti per voce, verifiche intermedie mirate, CI completa verde prima e dopo merge, evitare APK intermedi non necessari senza indebolire i controlli. Specifiche e precisazioni: STORIA.md, 15/12/2026. Verifiche pregresse invariate; M31 sospesa.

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

## Specifiche in corso (fuori dal tetto)
> Solo cosa provare. Il testo completo delle specifiche è in `STORIA.md`, sezione «Specifiche delle voci consegnate» (9/12).
Prima di tutto: i test del browser (si chiedono a Sviluppo) devono dare 30 ok.

- **M1:** su BMP «In coda … finisce» dà lun 22:33, non lun 23:16.
- **M5:** Home dopo «Importa azienda da FIO»: un blocco per base. In gioco le scorte di RAT calano di circa 22 al giorno (conferma che l'intervallo è un giorno; finché non c'è, le ore di fine sono stima).
- **M6:** Produzione, dopo import azienda e prezzi: Lordo e Netto affiancati. L'`Efficiency` grezza di FIO, mostrata sotto, coincide con quella del gioco (es. 1,03 = 103%)? Se sì, si applica.
- **M32:** nel pulsante diagnostico copiare «Basi», «Navi» e «Voli» e incollare la risposta in chat, senza chiave. I voli possono richiedere il permesso «flight» sulla chiave FIO. Serve a scrivere M27 e M28 sui campi veri.

> Specifiche storiche v50–v55: STORIA.md, archivio del 10/12/2026. Le specifiche v56 e v57 prevalgono.
- **M29:** notifiche delle code con anticipo scritto a mano (minuti o ore), oltre ai preimpostati. Fatta quando: un anticipo libero programma la notifica.
- **M34:** `paths-ignore` per i `*.md` nel workflow, senza impedire la build quando cambia altro.

**v56–v57:** specifiche integrali archiviate in STORIA.md, «14/12/2026 — archivio specifiche v56–v57 (consegne ancora da provare)»; stati e verifiche invariati.

**v58 — M57–M59:** consegnate, prove pendenti; specifiche integrali conservate in STORIA.md, archivio specifiche v58 (12/12).

**v59–v61:** consegnate, prove pendenti. Specifiche integrali conservate in STORIA.md, «Archivio specifiche v59–v61 (14/12/2026)»; M61 rimane aperta:
- **M61:** verificare fonti ufficiali su intervalli e arrotondamenti prelievi e confrontare evidenze reali; correggere modello/testi solo dove dimostrato. Fabbisogno giornaliero non prova quantità effettiva prelevata; fase ignota. Se evidenza insufficiente documentare limite e lasciare verifica aperta senza bloccare altre voci. Test regole confermate.

**v62–v63:** consegne e verifiche pregresse invariate; specifiche integrali conservate in STORIA.md, «15/12/2026 — archivio specifiche v62–v63 (prove pendenti)». M81/N85 ripresa limitatamente all'integrazione v65.

**v65 — passaggio autorizzato 15/12/2026 (cicli 1 e 2).** M106/N93 approvata; ciclo 1 M88/M70/M69/M89/M101/M105, ciclo 2 M90/M91/M81-N85/M92 (M91 prima delle funzionalità dipendenti). Conservare specifiche e precisazioni funzionali STORIA.md, test e invarianti, prove pregresse, M50/M61 aperte, M81 ripresa solo N85. Nuovi campi FIO solo verificati su dati reali, limiti espliciti. Applicare il mandato workflow in fondo; niente APK intermedi inutili. v66/v67 non autorizzate.
- **M88 [A] Intestazioni e convenzioni comuni.** Stile scuro esistente, gerarchia e riquadri compatti, dettagli al tocco, griglie adattive a larghezza effettiva senza testo tagliato o overflow (smartphone e desktop). Selettore azienda facilmente accessibile dove pertinente, in Home sempre; filtri base/deposito e mercato nei contesti utili, mantenere selezione coerente. Una freccia in alto aggiorna i dati pertinenti, animazione durante richiesta, esito e timestamp separati. Entrambe le fonti sono FIO REST: mercato pubblico senza chiave vs azienda privata con chiave (PROGETTO.md/ARCHITETTURA.md). Home, Code, Inventari, Navi: azienda; Mercati/Materiale: mercato; Produzione/Bilancio: entrambi; Strutture: azienda e quotazioni necessarie alla valorizzazione, distinguere i due aggiornamenti (nessun selettore mercato dove non serve; quello per costi resta accessibile); Altro/Profili/Notifiche/Cambi: niente refresh di mercato estraneo, import e controlli dedicati restano disponibili. Etichette/accessibilità «Aggiorna mercato», «Aggiorna azienda», «Aggiorna tutto» secondo contesto; eventuale errore di un servizio non deve far risultare aggiornato l'altro. Non confondere download FIO con rilevazione in gioco. Spiegazioni lunghe espandibili, informazioni essenziali visibili. Fatta: interazioni, filtri, aggiornamenti distinti, errori e responsive verificati.
- **M70 [B] Impostazioni Home aggiornate.** Solo tre categorie operative M69; anticipo di base 24 ore ciascuna, personalizzabile separatamente, anche valore libero, ripristino default; categorie configurabili per azienda/base secondo specifica precedente compatibile. Le soglie Home sono indipendenti dagli anticipi Android. Le soglie 48h/72h e le categorie carburante/condizione/capacità della vecchia proposta non si applicano alla Home. Test valori, override, migrazione, persistenza/backup, categorie e indipendenza notifiche.
- **M69 [B] Home operativa aggiornata.** Selettore azienda sempre accessibile, base/e e timestamp FIO, refresh azienda in alto; via elenco edifici, scadenze ordinarie, preferiti (M95), selettore mercato superfluo e lunghi testi tecnici. Solo avvisi di produzione senza successivo ordine entro soglia (anche edifici già inattivi senza ordini), materiali mancanti che impediscono un avvio entro soglia, beni lavoratori essenziali/lusso in esaurimento entro soglia; ricorrenti che possono continuare normalmente non generano avviso. Evidenziare capacità che resta senza lavoro anche se altri edifici continuano; usare motore M49/M71, non semplice fine ultimo ordine; stato ricorrente/allocazione incerti non equivalgono a nessun ordine. Unificare causa comune e conseguenze senza duplicare, indicare quantità, tempo, base e linea pertinenti, stato rilevato/previsto/condizionale/ignoto. Raggruppare per base, ordinare per urgenza, collegare vista pertinente. Alert di prezzo scattati in sezione separata, non lista dei configurati. Nessun intervento necessario solo con dati sufficientemente completi e aggiornati; altrimenti limite esplicito. Test singoli/ricorrenti, paralleli, pending, carenze, già inattivi, risoluzione, soglie, FIO incompleto e multibase.
- **M89 [B] Code.** Refresh azienda in alto, selettore base, timestamp import e ultima rilevazione gioco/linea distinti; niente mercato e riepilogo globale fabbisogni. Per base/linea: numero edifici, prima disponibilità e completamento (un riquadro se coincidenti), countdown e data/orario; distinguere stime/FIO, ricorrenze senza fine e ignoto. Separare ordini attivi (ticker/quantità, countdown e barra, dettaglio avvio/fine) da pending (avvio/fine stimati). Carenze e capacità a rischio sulla linea interessata, coerenti con Home M69, dettagli toccabili per materiali disponibili/mancanti, ricorrenza, impedimenti, rilevazione; preservare progressi e notifiche. Non inferire da pending vuoto una coda senza lavoro se ricorrente o dati ambigui. Test UI/ordini reali vs stimati, multibase, ricorrenze e avvisi coerenti.
- **M101 [B] Altro.** Griglia a due colonne, gruppo gestione aziendale (Bilancio, Inventari, Navi, Strutture), impostazioni/strumenti (Profili e FIO, Notifiche, Cambi, Preferenze Home/interfaccia). Versione, controllo aggiornamenti, fonte FIO e strumento non ufficiale in fondo; niente selettore mercato o refresh nel menu. M105 nasconde Pianificazione. Test navigazione e accesso a tutte le funzioni restanti.
- **M105 [B] Sospendere Pianificazione aziendale.** Nascondere dal menu e dai collegamenti ordinari la pianificazione manuale; non eliminare codice, dati/scenari, import/export e compatibilità backup. M62 resta aperta per prove pregresse, Bilancio automatico e Simulazione ricette restano indipendenti. Nessun simulatore avanzato in questo ciclo. Fatta: accessi coerenti, nessuna perdita di scenari dopo aggiornamento/backup.
- **M69/M89 — integrazione vincolante.** Un solo motore condiviso per scadenze, disponibilità, ricorrenze, capacità senza lavoro e carenze (M49/M71 e componenti v64 pertinenti); Home e Code sono proiezioni dello stesso risultato, filtrate/ordinate per contesto e soglie, non due calcoli indipendenti. Riutilizzare modelli/formatter appropriati senza spostare logica nei renderer. Verificare a parità di snapshot, orizzonte e scenario gli stessi eventi, quantità, date, stati di incertezza e assenza di doppio conteggio; mantenere indipendenti le impostazioni notifiche.
- **M90 [B] Inventari UI.** Rinominare Magazzini in Inventari; quattro schede Inventario, Fabbisogni, Riserve, Trasferimenti. Selettori azienda/base/deposito e tipo (M91) compatti e pertinenti. Capacità peso/volume con percentuali, valore Bid/Ask parziale esplicito e selettore mercato vicino ai valori. Materiali in rettangoli ticker/quantità, quattro colonne come riferimento mobile adattivo, densità 2–5 e più se spazio, senza decimali superflui né nomi lunghi; ricerca ticker/nome, ordinamenti esistenti, dettaglio con nome, peso, volume, Bid/Ask, fabbisogno, riserva, eccedenza/carenza. Fabbisogni: orizzonte esplicito, scenario senza/con piani, mancanze ed eccedenze distinte con scorte/necessari/mancanti, ripartizione per peso o volume (non unità eterogenee), riepilogo liberabile M81/N85. Riserve e trasferimenti in schede dedicate, preservare regole M78/M80, riconferma, anteprima e limiti. Test responsive, ricerca, filtri, scenari, prezzi mancanti, nessun cambio formule.
- **M91 [A] Perimetro inventari.** Verificare su risposte FIO reali se una base ha uno o più depositi logici, inventari affittati (anche stazioni), identificativi/associazioni e stive navi. Distinguere tipi, luogo, capacità/timestamp e selettori Basi/Affitto/Stive/Tutti; nessun deposito fittizio, non duplicare stive/serbatoi o capacità condivise; aggregare solo dati disgiunti e comparabili. Consultazione aggregata non significa scorta disponibile per produzione: solo locale, trasferimenti condizionali espliciti, arrivo non è scarico. Più depositi senza allocazione verificata restano sola anteprima. Diagnostica temporanea se necessario; non introdurre campi non verificati. Fatta: prove reali dei tipi disponibili, test fixture più basi/depositi, affitto, stive, dati ignoti e no doppio conteggio; parte non verificabile resta aperta.
- **M81 (integrazione N85, ciclo 2).** Completare il riepilogo peso e volume potenzialmente liberabili, eccedenza prelevabile inizialmente × peso/volume unitari verificati, scenario/perimetro espliciti, subtotale parziale o N/D se ignoti. Non chiudere prove reali o altre parti M81 automaticamente. Alla futura autorizzazione Sviluppo deve riprendere esplicitamente N85 nonostante consegna parziale N83.
- **M92 [A] Lista acquisti.** Da Fabbisogni per base/destinazione: orizzonti distinti lavoratori e produzione (es. 10 e 7 giorni, modificabili; esempio non default vincolante), considera scorte locali con scelta esplicita, piani opzionali condizionali; riserve, cronologia e prelievi secondo M71/M81, ordini attivi già impegnati esclusi dai nuovi acquisti, niente doppio conteggio tra utilizzi comuni. Lista copiabile ticker/quantità, Ask di mercato selezionato e costo parziale quando prezzo assente (M97 poi profondità), peso e volume totali, capacità residua base/magazzino nel tempo, una o più navi selezionate con carico già presente, proposta ripartizione rispettando entrambi i vincoli e indivisibilità delle unità; mostra impossibilità, residui, dati mancanti o allocazione ignota, niente garanzia di trasporto. Nessuna azione nel gioco. Test cronologia con carenza intermedia, materiali comuni, riserve, attivi, 2 navi con vincoli diversi, spazio insufficiente, prezzi/dimensioni ignoti, piani e più depositi.
- **M92 — integrazione vincolante.** Orizzonti distinti per produzione e lavoratori, sul medesimo motore temporale e un solo ledger di scorte per base/materiale; eventi dei due domini limitati ai rispettivi orizzonti e aggregati cronologicamente, riserve e trasferimenti secondo regole già approvate. Non sommare fabbisogni calcolati indipendentemente partendo ciascuno dall'intera scorta. Assegnazione navale di quantità intere non negative per materiale, capacità residua peso e volume simultanee per ciascuna nave, carico preesistente, quantità non duplicata fra navi; residui espliciti, N/D se dati mancanti. Una soluzione euristica non ottima non dimostra impossibilità globale: distinguere allocazione trovata, non allocato e impossibilità dimostrata. Test con materiale condiviso, orizzonti diversi, vincoli incrociati e indivisibilità.

**M106/N93 — integrazione v65 (aggiornata 15/12/2026).** Criterio esatto N91/N92 e strumenti M106 conservati; obbligo PR/approvazione separata superato dal mandato sotto. Negativo CSS contestuale #homeFioRefresh N94/N95 tecnicamente approvato da Controllo, #exchange storico conservato; preservare evidenze e copertura dei nuovi casi. Nessuna chiusura implicita delle prove pregresse.

**Aggiunta 15/12/2026 — mandato approvato: workflow semplificato da v65.** Sviluppo, autore di PROGETTO.md, aggiorni subito §§2b/4b/5b/6 e riferimenti pertinenti: una PR applicativa per versione, commit distinti per voce, verifiche intermedie mirate, autonomia fino a CI completa verde pre/post merge e release verificata. Eliminare l'obbligo di PR/approvazioni separate delle baseline dei redesign; confronto esatto mirato (parità richiesta, regressioni sospette, refactoring conservativo), mantenere strumenti, riferimenti immutabili, criterio N91/N92, negativi ed evidenze; niente tolleranze arbitrarie o autocertificazione. Adeguare GATE-GRAFICO.md, CI e policy nella #91: separare confronto visivo facoltativo per redesign da test obbligatori funzionali, numerici, architetturali, responsive, persistenza/migrazione, compatibilità PWA/Android/Java e packaging; preservare copertura e invarianti, motivare adattamenti, nessun bypass di fallimenti obbligatori. Controllo indipendente a fine versione, anticipato solo per alto rischio (motori/formule, dati/migrazioni, sicurezza, nativo/notifiche, nuovi campi FIO). Ridurre duplicazioni: regole solo PROGETTO.md, specifiche/stati MODIFICHE.md, note sintetiche per consegne/blocchi/decisioni, evidenze nei report pertinenti, STORIA archivio; niente passaggi di chat obbligatori fra cicli autorizzati. N94/N95 ricevute come proposte, non consegne. Mantenere #91 e correzioni, adeguare policy, completare ciclo 2 e pubblicare autonomamente v65. Non approvare retroattivamente baseline né dichiarare verde la CI storica rossa. Prove reali pregresse e N85 fino a completamento aperte.
