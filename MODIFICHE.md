# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), esclusa la sezione "Specifiche in corso", che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N37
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
- M7 [B] Bilancio automatico da FIO. Stato: v53 consegnata (N34), prova: layout e costi ok; ricorrenza non disponibile e formato migliaia incoerente. Correzioni v54 approvate (specifica sotto).

- M25 [B] Bisogni lavoratori nel Netto. Stato: v53 consegnata (N35), COF cambia il netto, altri beni no. Dettaglio per tipo di lavoratore e verifica spunte approvati per v54.

- M28 [B] Navi: carico e carburante. Stato: v53 consegnata (N36), barre e carico verificati; FF 300/299 anziché 300/300. Correzione approvata per v54.
- M29 [C] Anticipo personalizzato notifiche. Stato: impostazione verificata il 9/12; consegna effettiva da provare.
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
- **M28:** vista delle navi: registrazione, condizione, posizione. Se `FlightId` non è vuoto: destinazione, partenza, arrivo, tempo rimasto, tappa corrente, carburante e danno dei segmenti, `IsAborted`. Alert prima dell'arrivo, con gli stessi anticipi delle code, da notifica programmata, ricalcolata a ogni aggiornamento FIO; con dati vecchi lo dice. Carico e carburante: solo se `/storage` ha le stive `StoreId` e `StlFuelStoreId`: controllare sui dati già scaricati; se no, nota «problema» e non indovinare. Fatta quando: l'orario di arrivo coincide col gioco.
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
- **M7 (v52):** in Bilancio, in cima, riepilogo automatico per base e totale, al giorno.
  - Ordini: quelli visti da FIO (in corso e in coda). Per ogni ordine, con la sua ricetta, come in Produzione: uscite al Bid, ingressi all'Ask, efficienza di M39.
  - Periodo: dall'ora attuale alla fine dell'ultimo ordine di ogni linea. Al giorno = totale ÷ giorni di quel periodo, per linea, poi somma per base. Una linea senza ordini conta zero e si scrive «ferma».
  - Lavoratori: costo giornaliero di tutti i lavoratori della base (bisogni spuntati in M25, Ask), sempre, anche con le linee ferme. Netto = ricavi − materiali − lavoratori.
  - Stima dichiarata. Carburante, viaggi, riparazioni e commissioni esclusi, e scritto. Mostrare la data dell'ultimo aggiornamento FIO.
  - Dove manca un prezzo: «manca il prezzo di X», quell'ordine resta fuori dal totale, e lo dice.
  - **Risposta a N32 (9/12):** (1) periodo minimo di 24 h per le linee non ricorrenti: si diluìsce, non si estrapola; una linea che finisce fra 30 minuti vale i suoi ricavi diviso 24 h; i ricorrenti restano sul giro. Togliere la scritta «breve: estrapolazione». (2) Ordine in corso contato intero: va bene, scriverlo nel dettaglio («in corso, contato intero»). (3) Linea con ordini ricorrenti e non: va bene il giro che li conta tutti, ma la riga porta la scritta «misto: stima».
  - **Correzioni dalla prova (9/12, v52, v53):** (a) Layout: in ogni blocco etichetta e cifra escono attaccate («115.340,00Materiali»); etichetta a sinistra e cifra a destra, una riga per voce. (b) Lavoratori mostra 0,00 e il Netto è uguale a ricavi − materiali (115.340 − 53.800 = 61.540), ma i lavoratori vanno sempre contati. Trovare la causa nella nota (spunte M25 tutte tolte? `perInterval` a zero? prezzi?) e non indovinare. Sotto «Lavoratori» scrivere quali bisogni sono contati («contati: RAT, DW…»), come la riga di Produzione. Se i lavoratori non si possono calcolare: «—», mai 0,00. (c) Controllare nella nota se il BMP ha ordini ricorrenti per FIO: oggi la riga dice «fino alla fine degli ordini», non «giro». Dire quale campo FIO si legge e il valore trovato.
  - Lo scenario manuale non si tocca. Fatta quando: per una base con una sola linea e un solo tipo di ordine, ricavi − materiali al giorno coincide col margine all'ora di Produzione × 24, a parità di prezzi ed efficienza.

**v53 — aggiunte del 9/12/2026:** ordine proposto M25, M7, M28 (M7 dipende dalla selezione M25). Solo queste tre voci da riprendere; un commit e nota per voce. Test browser richiesti prima della consegna: 30 ok attesi.
- **M25:** mantenere la ricetta aperta quando si cambia una spunta; selezione comoda su telefono e aggiornamento immediato di Netto e «Contati ora», senza riaprire la tendina. L'utente riferisce sia un cambiamento sia un caso senza cambiamento: riprodurre e distinguere i casi, verificare DW su MCG/BMP e prezzi mancanti; indicare causa nella nota. Fatta quando le spunte aggiornano subito i valori pertinenti e restano salvate.
- **M28:** associare le stive e i serbatoi tramite `StoreId`, `StlFuelStoreId`, `FtlFuelStoreId` = `StorageId`, verificando `AddressableId` comune e tipi `SHIP_STORE`, `STL_FUEL_STORE`, `FTL_FUEL_STORE`. Quattro barre nello stile esistente: peso, volume, SF e FF; valori e capacità da FIO, quantità carburante da `MaterialAmount`, capacità in unità da capacità/peso o volume unitario (limite più restrittivo). Elenco carico espandibile. Mostrare data FIO e dato mancante distinto da zero; non sommare gli articoli per ricavare il riempimento. Fatta quando AVI-07ND9 mostra 495,09/500 t, 281,39/500 m³, 682/1500 SF, 300/300 FF; AVI-07ND8 309,8/500 t, 154,24/500 m³, 1301/1500 SF, 300/300 FF, sui dati della prova (dettagli STORIA.md). Mantenere diagnostica temporanea.

**v54 — correzioni dalla prova v53 (9/12/2026, approvate dall'utente):** M25, M7, M28. Riprendere solo queste voci; test del browser e build come da PROGETTO.md.
- **M25:** mostrare per ciascun bisogno il tipo di lavoratore che lo usa, quantità stimata e costo imputato alla ricetta (specificare periodo/unità). Distinguere bene non consumato dai lavoratori della ricetta, prezzo/dato mancante e costo effettivo. Verificare COF e gli altri beni sui dati disponibili; ogni spunta pertinente modifica subito il Netto senza chiudere la ricetta, le altre spiegano perché non cambia. Mantenere selezione salvata e stile app.
- **M7:** uniformare formato numerico italiano anche per Lavoratori (9.135,50). Dopo reimport completo verificare `Orders[].Recurring` su dati reali: se il campo manca, non assumere false e non inventare ricorrenza; esplicitare che il calcolo usa il periodo non ricorrente come stima in assenza del dato. Se serve, chiedere risposta grezza FIO di produzione senza chiave; non dichiarare risolto il riconoscimento senza evidenza. Layout e costi v53 verificati; scenario manuale invariato.
- **M28:** correggere capacità FF con tolleranza numerica appropriata, senza arrotondare verso l'alto capacità realmente frazionarie. Test con 15 t / 0.05000000074505806 t e 3 m³ / 0.009999999776482582 m³: mostrare 300/300, non 300/299; SF 1301/1500 invariato. Barre, carico e stile invariati.
