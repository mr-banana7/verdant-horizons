# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), esclusa la sezione "Specifiche in corso", che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N42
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
- M41 [A] Simulazione economica con soddisfazione ed efficienza. Distinguere dati FIO da ipotesi e non applicare due volte i bonus. Specifica v56.
- M42 [A] Bilancio: escludere ordini non ricorrenti già terminati dalla previsione. Specifica v56.
- M43 [A] Efficienza zero: non sostituirla con 100%. Specifica v56.
- M44 [B] Bisogni da tutte le basi, senza usare solo la prima. Specifica v56.
- M45 [B] Efficienza media ponderata per numero di edifici. Specifica v56.
- M46 [B] Bilancio: code ricorrenti, miste e parallele. Specifica v56.
- M47 [B] Bilancio parziale esplicito quando mancano dati o prezzi. Specifica v56.
- M48 [C] Consumi ogni 24 ore: correggere testi e distinguere tempi di prelievo stimati. Specifica v56.

- M25 [B] Bisogni lavoratori nel Netto. v55 consegnata (N42), provata: legenda ok, nessun doppione, ricalcolo ok. v56: mostrare solo beni pertinenti, tutti deselezionabili; dipende da M41 e M44. Specifica sotto.

- M29 [C] Anticipo personalizzato notifiche. Impostazione verificata; notifiche ad app chiusa funzionanti (conferma utente 9/12), ma anticipo personalizzato effettivo ancora da confermare.
- M34 [C] `paths-ignore` per i `*.md` nel workflow. File: `.github/workflows/android.yml`. Motivo: i commit di soli documenti non devono rifare la build. Stato: consegnata v50, da provare.
- M32 [B] Diagnostica estesa: copiare la risposta grezza di `/sites`, delle navi e dei voli di FIO. File: `js/fio.js`, `index.html`. Decisione: stesso pulsante di v47, più risposte; serve a verificare M27 e M28 su dati reali (regola 4b). Motivo: non si sa quali campi dia FIO. Temporanea, come M23. Stato: consegnata v49 (N14), da provare.

- M5 [B] Home per base con scorte dei lavoratori. File: `js/queues.js`, `js/fio.js`, `js/balance.js`, `index.html`. Decisione: un blocco per base, con code in scadenza e giorni di scorte (da `/storage` e `/workforce`). Motivo: con più basi la Home mista confonde. Dettagli: STORIA.md, M5. Aggiunta del 7/12: qui entrano anche i materiali «dati ai lavoratori» di M2 (campi `/workforce`, da verificare su dati reali). Stato: consegnata v48 (N9), da provare. Prova 9/12: una base coerente; separazione multibase ancora non verificabile.

## Accettate (decise, in coda)
- M22 [B] Uscite in 2 versioni. Decisione: gruppo 1 = M1-M4; gruppo 2 = M5-M6 (v48; la v47 è solo il pulsante diagnostico, N7-N8), poi M7. Motivo: meno aggiornamenti; M5-M6 leggono campi FIO non verificati e non devono bloccare il resto. M9 uscita a parte (N1). Approvata il 7/12/2026.

## In pausa (con motivo e cosa la sblocca)
- M31 [C] Progettazione di base (strutture, guadagno possibile, materiali e costo di costruzione). Fuori per ora: è un planner e va contro M16 (esiste PrUn Planner). Si riapre solo se l'utente lo chiede, magari ridotta al costo di costruzione.

## In attesa (proposte, da approvare)
- M10 [B] Tutorial mobile dei comandi del gioco, dai base agli avanzati (navi, nuova base). File: nuova vista. Motivo: richiesta iniziale dell'utente. Servono le sue indicazioni d'uso da telefono; comandi da verificare sul manuale APEX. Include spiegare le voci dell'app e che per usare FIO si devono aprire certe schermate (appunto dell'utente, 8/12).
- M11 [C] Analisi delle sezioni non ancora riviste: Profili e FIO, Notifiche, Home. Motivo: stessa discussione fatta per le altre (a cosa serve, sistemare o togliere).
- M23 [C] Togliere il pulsante diagnostico «Copia risposta /workforce» (v47). File: `js/fio.js`, `index.html`. Motivo: era temporaneo, serviva a verificare i campi (fatto per `/workforce`). Quando: dopo la prova di M5-M6 e se `/building` non serve più.
- M30 [B] Scadenze dei materiali seguendo la produzione impostata dall'utente, in Home o altrove. Si appoggia a M5 e M24: da rivedere dopo la prova della v48.
- M33 [C] Documento dei flussi dei dati (FIO → store → viste, chiavi localStorage, formato del backup). File: nuovo documento nella repo. Decisione: lo scrive Sviluppo, si legge su richiesta. Motivo: oggi i flussi si ricostruiscono dal codice.
- M35 [B] Test del browser nella build di GitHub, prima dell'APK. File: `.github/workflows/android.yml`. Motivo: fermano un APK rotto senza consumare la quota di Claude. Cambia la regola 4b «solo su richiesta», che resta valida per il sandbox di Claude.
- M12 [C] Licenza per la repo (MIT proposta). File: `LICENSE`.

## Fatte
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

**v50, aggiornamento unico (9/12/2026).** Voci: M24, M25, M29, M27, M28, M34, in quest'ordine, un commit e una nota «consegnata» per voce. Se la sessione di Sviluppo sta per finire: chiudere ciò che è finito e rimandare il resto a una v51, senza lasciare voci a metà. Prima di consegnare: test del browser (30 ok). Il pulsante diagnostico (M32, M23) resta.
- **M24:** gli avvisi di Code tengono conto del consumo dei lavoratori (`/workforce`, già letto). Resta «stima»; si scrive l'ipotesi «intervallo = 1 giorno». Fatta quando: in Code l'avviso include quel consumo.
- **M25:** nel margine netto di Produzione, spunte per scegliere quali bisogni dei lavoratori contare (di partenza solo gli essenziali), scelta salvata. Fatta quando: cambiando le spunte cambia il Netto.
- **M29:** notifiche delle code con anticipo scritto a mano (minuti o ore), oltre ai preimpostati. Fatta quando: un anticipo libero programma la notifica.
- **M27:** vista delle strutture per base, dalla condizione più bassa: condizione in % (`Condition` va da 0 a 1), età (`BuildingCreated`, millisecondi), `RepairMaterials`. Dato FIO con data dell'ultimo aggiornamento. Tutte le basi (`/sites` è una lista). Nessun alert di soglia: se serve, nota «proposta». Fatta quando: la condizione di un BMP coincide col gioco.
- **M34:** `paths-ignore` per i `*.md` nel workflow, senza impedire la build quando cambia altro.

**v51 (9/12/2026).** Voci, in quest'ordine: M36, M39, M25, M24, M37, M38, M40, il punto su M27, e per ultima M7. M7 slitta a v52 (N30). Un commit e una nota per voce. Prima di consegnare: test del browser (30 ok).
- **M36:** Home, RAT 162 con consumo 22 al giorno deve dare circa 7,4 giorni, non 9 ore (DW 152: stesso problema). Spiegare nella nota cosa sbagliava. Fatta quando: il RAT della Home coincide con il gioco.
- **M37:** in Navi il danno di ogni tappa si legge in percentuale (0,0029 = 0,29%).
- **M38:** il menu del pulsante diagnostico ha anche «Magazzini» (`/storage`), stessa regola: solo il corpo della risposta, senza chiave.
- **M27:** in gioco tutti gli HB1 mostrano i materiali di riparazione; in app alcuni dicono «nessun materiale indicato da FIO». Verificare se FIO li manda vuoti o se l'app li perde (confrontare con la risposta grezza di «Basi»). Se la causa è FIO: dirlo nella vista.
- **M39:** in Produzione l'efficienza di FIO (1.588 = 158,8%) diventa il valore di partenza di «Efficienza (%)»; il campo si può cambiare e quello manuale vince. Il lordo e il netto per ora cambiano di conseguenza (il ciclo di 6 h dura circa 3,8 h). Fatta quando: con l'efficienza al 159% il lordo del BMP per MCG sale da 178 a circa 283 all'ora.
- **M40:** icone dei materiali in Mercati più piccole.
- **M25:** nella ricetta MCG/BMP, togliendo la spunta a DW il Netto per ciclo deve salire; oggi non cambia (provato dall'utente). Riprodurre, trovare la causa e dirla nella nota.
- **M24:** la dicitura «con il consumo dei lavoratori (intervallo = 1 giorno, ipotesi)» compare solo se il materiale mancante è un bisogno dei lavoratori (non per AL o MFK).

**v53 — aggiunte del 9/12/2026:** ordine proposto M25, M7, M28 (M7 dipende dalla selezione M25). Solo queste tre voci da riprendere; un commit e nota per voce. Test browser richiesti prima della consegna: 30 ok attesi.
- **M25:** mantenere la ricetta aperta quando si cambia una spunta; selezione comoda su telefono e aggiornamento immediato di Netto e «Contati ora», senza riaprire la tendina. L'utente riferisce sia un cambiamento sia un caso senza cambiamento: riprodurre e distinguere i casi, verificare DW su MCG/BMP e prezzi mancanti; indicare causa nella nota. Fatta quando le spunte aggiornano subito i valori pertinenti e restano salvate.

**v54 — correzioni dalla prova v53 (9/12/2026, approvate dall'utente):** M25, M7, M28. Riprendere solo queste voci; test del browser e build come da PROGETTO.md.
- **M25:** mostrare per ciascun bisogno il tipo di lavoratore che lo usa, quantità stimata e costo imputato alla ricetta (specificare periodo/unità). Distinguere bene non consumato dai lavoratori della ricetta, prezzo/dato mancante e costo effettivo. Verificare COF e gli altri beni sui dati disponibili; ogni spunta pertinente modifica subito il Netto senza chiudere la ricetta, le altre spiegano perché non cambia. Mantenere selezione salvata e stile app.

**v55 — correzione dalla prova v54 (9/12/2026, richiesta dall'utente):** solo M25. Togliere la lista dei bisogni dal menu superiore di Produzione; lasciarne una sola per ricetta aperta, sotto il riepilogo del margine. La scelta resta comune a tutte le ricette e al Bilancio, salvata e aggiornata sul posto. Inserire una legenda compatta con un pallino di colore stabile per ciascuna tipologia di lavoratore (pionieri, coloni, tecnici, ingegneri, scienziati); accanto a ogni risorsa mostrare tutti i pallini dei tipi che la usano secondo i dati disponibili, senza inventare associazioni. Legenda con nomi testuali; mantenere accessibilità, leggibilità e stile mobile dell'app. Il dettaglio v54 di quantità/costo per ciclo e pertinenza alla ricetta resta consultabile, senza duplicare la selezione. Fatta quando non compare alcuna lista nel menu superiore, i pallini corrispondono alla legenda e le spunte aggiornano subito il Netto mantenendo la ricetta aperta. Test browser e build come da PROGETTO.md.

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
