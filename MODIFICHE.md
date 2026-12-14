# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), esclusa la sezione "Specifiche in corso", che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N76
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
- M22 [B] Uscite in 2 versioni. Decisione: gruppo 1 = M1-M4; gruppo 2 = M5-M6 (v48; la v47 è solo il pulsante diagnostico, N7-N8), poi M7. Motivo: meno aggiornamenti; M5-M6 leggono campi FIO non verificati e non devono bloccare il resto. M9 uscita a parte (N1). Approvata il 7/12/2026.

- M69 [B] Home operativa: sole criticità rilevate/previste/condizionali, per base e urgenza; indipendente dalle notifiche. Dipende M70/M71. Approvata 14/12/2026; dettagli: STORIA.md, M69.
- M70 [B] Impostazioni soglie e categorie Home per azienda/base, orizzonte e riserve; notifiche separate. Approvata 14/12/2026; dettagli: STORIA.md, M70.
- M71 [A] Estendere motore M49 a scorte, capacità peso/volume, consumi e trasferimenti; verificare dati e arresti. Approvata 14/12/2026; dettagli: STORIA.md, M71.
- M74 [A] Bilancio: distinguere regime, prossime 24 h e valore residuo code; margine operativo stimato. Approvata 14/12/2026; dettagli: STORIA.md, M74.
- M75 [B] Bilancio: grafici ricavi/costi/netto e contributi linee, dettagli compatti; dipende M74. Approvata 14/12/2026; dettagli: STORIA.md, M75.
- M77 [B] Magazzini in Altro: inventari, capacità peso/volume, filtri e ricerca per base. Approvata 14/12/2026; dettagli: STORIA.md, M77.
- M78 [B] Piani manuali di carico/scarico parziali per nave e magazzino; scenari condizionali M71. Approvata 14/12/2026; dettagli: STORIA.md, M78.
- M79 [B] Valorizzazione inventari a Bid/Ask e ripartizione scorte; dipende M77/M81. Approvata 14/12/2026; dettagli: STORIA.md, M79.
- M80 [B] Riserve minime aggiuntive per materiale/base; persistenti, collegate M81. Approvata 14/12/2026; dettagli: STORIA.md, M80.
- M81 [A] Fabbisogni ed eccedenze temporali con riserve e rifornimenti; dipende M71/M78/M80. Approvata 14/12/2026; dettagli: STORIA.md, M81.

Roadmap: v61 autorizzata e in corso (M68/M72/M73/M76); successive versioni proposte, non autorizzate: v62 M71/M74; v63 M77–M81; v64 M69/M70/M75. Dettagli: STORIA.md, 14/12/2026.

## In pausa (con motivo e cosa la sblocca)
- M31 [C] Progettazione di base (strutture, guadagno possibile, materiali e costo di costruzione). Fuori per ora: è un planner e va contro M16 (esiste PrUn Planner). Si riapre solo se l'utente lo chiede, magari ridotta al costo di costruzione.

## In attesa (proposte, da approvare)
- M10 [B] Tutorial mobile dei comandi del gioco, dai base agli avanzati (navi, nuova base). File: nuova vista. Motivo: richiesta iniziale dell'utente. Servono le sue indicazioni d'uso da telefono; comandi da verificare sul manuale APEX. Include spiegare le voci dell'app e che per usare FIO si devono aprire certe schermate (appunto dell'utente, 8/12).
- M11 [C] Analisi delle sezioni non ancora riviste: Profili e FIO, Notifiche, Home. Motivo: stessa discussione fatta per le altre (a cosa serve, sistemare o togliere).
- M23 [C] Togliere il pulsante diagnostico «Copia risposta /workforce» (v47). File: `js/fio.js`, `index.html`. Motivo: era temporaneo, serviva a verificare i campi (fatto per `/workforce`). Quando: dopo la prova di M5-M6 e se `/building` non serve più.
- M30 [B] Scadenze dei materiali seguendo la produzione impostata dall'utente, in Home o altrove. Si appoggia a M5 e M24: da rivedere dopo la prova della v48.
- M33 [C] Documento dei flussi dei dati (FIO → store → viste, chiavi localStorage, formato del backup). File: nuovo documento nella repo. Decisione: lo scrive Sviluppo, si legge su richiesta. Motivo: oggi i flussi si ricostruiscono dal codice.
- M12 [C] Licenza per la repo (MIT proposta). File: `LICENSE`.

## Fatte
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

**v56 — affidabilità economica (10/12/2026, approvata dall'utente).** Solo M41–M48 e M25. Un commit e nota per voce; rispettare le dipendenze, non pubblicare un modello economico noto come incoerente. Le specifiche seguenti prevalgono sulle precedenti M25/M7 limitatamente alle scelte modificate. Test mirati, suite browser e build dell'ultima revisione obbligatori; verifica finale di Controllo richiesta.
- **M41 [A]:** in Produzione distinguere «Situazione FIO» (efficienza rilevata, nessun bonus riapplicato; costi stimati solo da dati/assunzioni esplicitati) da «Simulazione» (spunte ipotetiche, impostazioni salvate separatamente). In simulazione tutti i beni pertinenti selezionabili e deselezionabili, essenziali di default sì, lusso no; avviso su essenziali esclusi. Ricalcolare soddisfazione per tipo, efficienza, durata, costi e margine orario. Almeno un essenziale disponibile per ciascuna categoria interessata permette lavoro di quella categoria; nessun essenziale => quella categoria non lavora, anche se ha lusso. Gestire edifici misti secondo meccanica verificata, non dedurre l'efficienza complessiva dal solo fattore di soddisfazione. Verificare coefficienti, fonti e validità (FAQ rinvia a formule comunitarie, non sono coefficienti ufficiali garantiti). Non inventare dati: se formula, fattori o baseline di soddisfazione reali mancanti, mostrare stima esplicita solo se motivata e verificabile, altrimenti risultato non determinabile e nota problema/proposta; non usare un rapporto con denominatore zero né moltiplicare due volte bonus già in FIO. Le spunte non modificano mai Bilancio automatico o dati reali. Se FIO indica bisogni teorici ma non consumi effettivi, non chiamarli costi reali: esplicitare ipotesi o dato mancante. Fatta quando test di soli essenziali (pionieri 79% soddisfazione), tutti i bisogni (100%), essenziali parziali, solo lusso/nessun bene, edificio misto e prezzi mancanti sono coerenti con fonti; cambiando spunte il Bilancio FIO resta invariato. Manuale/FAQ in STORIA.
- **M42 [A]:** escludere gli ordini non ricorrenti già terminati dalla previsione (ricavi e materiali), distinguendo dati FIO da completamenti stimati e ricorrenza sconosciuta. Non escludere ordini ancora attivi o doppio-conteggiare quelli ricorrenti. Test: ordine concluso, attivo, coda e ricorrente.
- **M43 [A]:** zero è un valore valido, non fallback a 100%; produzione ferma, nessun ricavo futuro da cicli impossibili, durata non finita/non calcolabile leggibile, costi lavoratori presenti se applicabili; nessun NaN/Infinity in UI. Dato assente distinto da zero. Test 0, assente e positivo in Produzione e Bilancio.
- **M25 [B]:** solo bisogni dei tipi con lavoratori richiesti dall'edificio della ricetta, un'unica lista sotto la ricetta, legenda e pallini v55 invariati; non mostrare beni non pertinenti, ma non nascondere mancanza di dati. Spunte come M41, costo e quantità leggibili, ricetta aperta durante ricalcolo. Test con edificio mono/misto, due ricette di categorie diverse, preferenze salvate e Bilancio indipendente. Non cancellare scelte di un'altra ricetta perché i beni non sono visibili.
- **M44 [B]:** raccogliere bisogni da tutte le basi, associarli a SiteId e categoria; per base usare i dati pertinenti, non sommare quantità per 100 né duplicare popolazioni. Se più basi hanno la stessa ricetta distinguere contesto o dichiarare aggregazione; conflitti/mancanze espliciti. Test due basi con bisogni/popoli diversi e dati parziali.
- **M45 [B]:** media efficienza ponderata per numero di edifici rappresentati dalla linea; zero incluso, dati mancanti dichiarati, perimetro di ricetta/base coerente. Non usare media semplice per linee di dimensioni diverse. Test 1 edificio al 100%, 3 al 200% => 175%.
- **M46 [B]:** riusare se adatta la simulazione delle code già presente; gestire parallelismo, ordini una tantum, ricorrenti rimessi in coda, misti e tempi diversi senza ripetere una tantum a ogni giro. Definire e mostrare orizzonte della stima, mantenere periodo minimo 24 h per non ricorrenti; non inventare Recurring quando assente. Test linea singola, parallela, mista, ricorrente, ferma e ricorrenza sconosciuta; nessun doppio conteggio, confronto con margine orario ×24 quando applicabile.
- **M47 [B]:** indicare parziale/incompleto a livello linea, base e totale se mancano prezzi/dati; elencare esclusioni e non presentare il netto parziale come completo. Se non determinabile mostrare «—», zero solo quando noto. Test prezzo mancante, bisogno mancante e basi miste complete/incomplete.
- **M48 [C]:** intervallo di consumo 24 h documentato, non più ipotesi; ogni materiale ha il proprio orario di prelievo, non presupporre consumo continuo o prelievo simultaneo. Autonomia/scadenze stimate se fase dei prelievi non nota. Aggiornare testi in Home, Code, Produzione, Bilancio e documentazione pertinente (PROGETTO.md a cura di Sviluppo); test che i consumi continuino a linee ferme.

**v57 — stabilizzazione (10/12/2026, approvata dall'utente).** Solo M35 e M49–M54. M35 prima delle modifiche applicative per preservare le regressioni v56; poi M50 (diagnosi), M49, M51–M54, rispettando le dipendenze. Non rifare formule M41 già controllate. Un commit e nota per voce; suite permanente, regressioni mirate e build ultima revisione verdi prima del merge. M50 non si considera risolta senza dati reali; se mancano, consegnare diagnostica e limiti espliciti, segnalare la verifica sospesa, senza bloccare correzioni indipendenti né fingere identità certe. Prove utente v56 ancora pendenti.
- **M35 [B]:** portare su main `tests/economia_v56.py` dal ramo test-v56-browser (run 48583243495), verificando la corrispondenza al codice v56; preservare 30 controlli standard e 14 riscontri economici, integrare anche regressioni pertinenti delle versioni precedenti se non già coperte. Eseguire i test browser in CI su PR e push che richiedono build, prima della compilazione/pubblicazione APK; test fallito impedisce build/pubblicazione, non aggirare errori o indebolire asserzioni. Conservare paths-ignore per soli documenti (M34), firma APK e comportamento di pubblicazione. Aggiornare regole in PROGETTO.md a cura di Sviluppo (test CI automatici, sandbox solo su richiesta). Fatta quando i test sono versionati, eseguibili anche localmente e il workflow obbligatorio li esegue con successo.
- **M50 [A]:** con diagnostica temporanea esistente, raccogliere estratto grezzo /production da utente senza chiave: linea con ricorrente attivo e copia in coda, due ricorrenze realmente distinte ma uguali, se disponibili; confrontare screenshot del gioco e campi identificativi/stato/timestamp. Verificare anche /workforce per eventuali campi che dimostrino fornitura effettiva (non dedurla dal fabbisogno teorico) e caso ordine attivo con efficienza zero, se disponibile. Se diagnostica manca di /production aggiungere sola voce di copia del corpo, non credenziali, limitare alle linee necessarie senza perdere ordini. Non supporre identità da ricetta/durata/input/output soltanto; se non distinguibile mantenere incertezza e descrivere conseguenze. Fatta quando identità/ricorrenza sono verificate su risposta reale o limite documentato, lasciando verifica reale aperta. Test fixture per copia certa, distinti identici e ambigui.
- **M49 [A]:** un solo motore di eventi produttivi per Bilancio, Code e stockWarnings (riuso projectLine/logic comune); ricorrenti riaccodati quando partono, non al completamento. Stessi dati, orari, capacità e regole generano stessi eventi di avvio/fine; viste consumano gli eventi per i propri orizzonti. Preservare distinzione FIO/stima, ordini una tantum, paralleli, incerti, notifiche e avvisi; input produttivi impegnati all'avvio e output al completamento secondo regole verificate, niente doppio conteggio degli attivi. Non confondere proiezione a materiali disponibili con simulazione di arresto per carenza: dichiarare ipotesi M54. Efficienza zero: non avviare nuovi cicli, valutare gli attivi separatamente secondo evidenza M50, se ignoto esplicitare incertezza. Test due edifici, ricorrente 6h + singolo 12h, copie ambigue, ordini finiti/attivi, orari uguali, scorte e nessuna regressione su notifiche. Fatta quando i tre consumatori concordano sugli stessi eventi, con test numerici.
- **M51 [B]:** validare forma e completezza risposta produzione anche con HTTP 200; Orders assente/invalido non equivale a lista vuota; distinguere zero verificato da dati assenti. Verificare liste di bisogni attese anche nel costo teorico FIO e Bilancio usando categorie/dati verificati (non introdurre coefficienti nuovi); se liste identicamente incomplete tra basi, segnalare dati mancanti, non inferire costo completo. Propagare parzialità a linea/base/totale, niente netto completo se non determinabile. Test risposta invalida, Orders mancante/vuoto valido, bisogni incompleti identici e prezzo mancante.
- **M52 [B]:** Home: popolazione zero verificata e consumo zero noto distinti da popolazione/consumo assenti, non leggibili o incompleti. Mostrare dato non disponibile e non calcolare autonomia fittizia. Conservare autonomia media/lotto 24 h. Test popolazione zero, positiva con consumo valido, bisogno assente/invalido.
- **M53 [B]:** ricalcolare ordinamento delle ricette secondo criterio attivo quando cambiano spunte e margini; preservare ricetta aperta per ID stabile, filtri, preferenze, legenda e aggiornamento immediato. Test due ricette che si scambiano posizione, ricetta aperta e Bilancio invariato.
- **M54 [C]:** Bilancio: etichettare esplicitamente «previsione prossime 24 h» per ricorrenti, orizzonte/normalizzazione effettiva per finite; non chiamarlo rendimento medio a regime. Caso ciclo 30 h senza completamenti: ricavi previsti zero nelle 24 h non implica ricetta non redditizia. Dichiarare previsione condizionata a materiali produttivi disponibili (non garantisce avvio), costo lavoratori teorico completo inclusi lussi se FIO non prova fornitura reale, e dati/prelievi stimati. Non aggiungere rendimento a regime o nuovo modello di arresto in v57. Test testi e orizzonti in casi ricorrente/lungo/finito, costi indipendenti dalle spunte.

**v58 — M57–M59:** consegnate, prove pendenti; specifiche integrali conservate in STORIA.md, archivio specifiche v58 (12/12).

**v59 — passaggio autorizzato 12/12/2026.** M56/M60/M61/M62; consegna autonoma fino ad APK verificato secondo PROGETTO.md. Prove v58 ancora aperte.
- **M56:** Home e Code: prima disponibilità edificio e ultima fine coda finita, una riga se coincidono; distinguere già libero, stima, ignoto e ricorrenze senza fine determinabile. Motore eventi comune. Test paralleli, singolo, libero, ricorrente e dati mancanti.
- **M60:** Produzione: lordo/netto al giorno a regime (orario ×24), per unità solo output singolo, per ordine con moltiplicatore intero positivo della ricetta (10 RAT ×3 =30 RAT). Durata e margini ordine scalati, costi lavoratori proporzionati alla durata stimata; nessuna modifica code reali. Distinguere ciclo, unità e ordine; preservare parzialità, efficienza zero e spunte. Test 1/3 cicli, output multiplo, prezzi mancanti, zero efficienza, Bilancio indipendente.
- **M61:** verificare fonti ufficiali su intervalli e arrotondamenti prelievi e confrontare evidenze reali; correggere modello/testi solo dove dimostrato. Fabbisogno giornaliero non prova quantità effettiva prelevata; fase ignota. Se evidenza insufficiente documentare limite e lasciare verifica aperta senza bloccare altre voci. Test regole confermate.
- **M62:** separare in Altro Bilancio automatico FIO e Pianificazione aziendale (scenario manuale esistente); preservare dati, funzioni e navigazione, nessun planner di costruzione. Una base: non duplicare totale; più basi: mantenerlo. Spiegazioni espandibili, limiti essenziali visibili. Test una/multiple basi, navigazione mobile, persistenza scenario e indipendenza FIO.

**v60 — passaggio autorizzato 12/12/2026.** M63–M67. Consegna autonoma fino ad APK verificato secondo PROGETTO.md.
- M63: I miei materiali in due colonne, tutte le informazioni, variazioni percentuali separate Bid e Ask rispetto all'ultima quotazione del giorno precedente (confine UTC, riferimento fisso giornaliero per mercato e lato). Verificare disponibilità storico FIO; altrimenti rilevazioni locali, dichiarando limiti; N/D se riferimento assente o invalido, zero solo se invariato. Test cambio giorno/mercato, assenza storico, mobile.
- M64: Code con selettore base, scadenze compatte Disponibilità e Completamento, senza «Primo» e «Fine coda»; una sola se coincidono. Conservare countdown, stime e motore eventi; test multibase e scadenze coincidenti.
- M65: eliminare opzione Nessun profilo dai selettori aziendali, mantenere selettore anche con una sola azienda; stato vuoto con invito a creare profilo, preservare dati e indipendenza scenario.
- M66: Strutture con selettore base, elenco materiali e solo costo totale riparazione all'Ask del mercato selezionato; indicare parzialità/prezzi mancanti, non zero fittizio. Ordinare riparabili per condizione crescente, poi altri produttivi, abitativi raggruppati per tipo, CM ultimo; se materiali disponibili in futuro, edificio riparabile in alto. Elenco vuoto: nessuna riparazione attualmente indicata, non esenzione permanente. Riscontro utente APEX BBL UV-351a: HB1 Repair costs -- e REPAIR disabilitato; BRA al 100%, Ora e 48 ore: solo 4 BMP e 2 PPF, nessun HB/CM. Coerente con FIO, non prova regola universale. Test ordinamento, base, prezzi mancanti e cambio mercato.
- M67: anticipi predefiniti 1 giorno, 2 ore, 1 ora, al momento; mantenere multipli e personalizzati. Preservare anticipi già salvati (anche quelli non più predefiniti, come personalizzati), notifiche navi e code e funzionamento ad app chiusa. Test migrazione e programmazione.

**v61 — passaggio autorizzato 14/12/2026.** Solo M68/M72/M73/M76; consegna autonoma secondo PROGETTO.md. Collegamenti a M78 solo quando disponibile; nessuna modifica alle formule o al motore eventi. Prove precedenti restano aperte.
- **M68 [B] Strutture:** due colonne mobile di riquadri rettangolari con sigla/nome, condizione e barra, elenco ticker/quantità riparazioni, solo costo totale per edificio all'Ask del mercato scelto e totale base; preservare M66 (selettori, ordinamento riparabili per condizione crescente, produttivi, abitativi raggruppati, CM ultimo; dati/prezzi incompleti espliciti). Riquadri più semplici se FIO non indica riparazioni; nessuna esenzione permanente dedotta. Niente nuove schede Edifici/Riparazioni/Costi del provino. Test mobile, raggruppamento, prezzi mancanti, base/mercato.
- **M72 [B] Produzione:** ricetta aperta compatta: formula, durata/efficienza, tabella lordo/netto stimato per ora/giorno a regime/ciclo/unità (solo output singolo); input Ask/output Bid con quantità, prezzi e totali leggibili, costo lavoratori/ciclo una volta, ordine ipotetico espandibile con moltiplicatore intero e durata/margini M60; soddisfazione/scorte e ipotesi espandibili, limiti essenziali visibili. Nomi lunghi a capo senza overflow; evitare contatori 404 duplicati senza ricerca e ripetizioni, preservare ricerca/filtri/sort e Simulazione indipendente, spunte e ricetta aperta. Solo layout, nessuna modifica formule. Test mobile e regressioni economiche.
- **M73 [B] Code:** scheda per linea/base con numero edifici, due riquadri Disponibilità/Completamento (uno se coincidono), countdown prominente e data/ora minore; formato sotto 24 h ore/minuti, da 24 h giorni/ore/minuti. Distinguere libero, ricorrente senza fine, ignoto, stima; conservare orari degli ordini attivi/in attesa, barre e legenda dato/stima, selettore base M64. Aggiorna da FIO in alto. Non cambiare M49/M56/M64. Test multi-base, scadenze coincidenti/ignote, mobile.
- **M76 [B] Navi:** riquadro per nave con registrazione, stato in viaggio/a terra, condizione e barra, rotta/partenza/arrivo/countdown/tappa separati; tradurre TAKE_OFF/TRANSIT, mantenere consumo grezzo se unità non verificata e danno in %. Quattro barre peso/volume/SF/FF in griglia due colonne con valori/capacità e percentuali (non arrotondare pieno se non pieno), carico espandibile, dati FIO per componente, aggiornamento FIO in alto. Stiva piena non è necessariamente criticità; carburante/condizione secondo soglie. In transito posizione esatta ignota se assente, non inventare associazione volo-nave. Accesso M78. Test mobile, volo/terra, mancanze, preservare notifiche arrivo.
