# MODIFICHE: Verdant Horizons

> Coda di cosa fare, a che punto è, e decisioni con il motivo. Autore: Discussione. Sviluppo lo legge, non lo modifica.
> Numeri fissi, mai rinumerati. Prefisso libero (M, D...): se il progetto ne usa già uno, tienilo.
> Tetto: 30.000 caratteri (da tarare), esclusa la sezione "Specifiche in corso", che ha un tetto suo di circa 15.000. Una voce fuori dalle specifiche: al massimo circa 300 caratteri. Il testo lungo (ricerche, fonti, ragionamenti) sta in `STORIA.md` e la voce lo richiama con "dettagli: STORIA.md, [numero]".
> Note di Sviluppo lette fino a: N11
> Archivio (`STORIA.md`): radice della repo

## Regole
- Le idee nuove (mie, di Discussione o proposte da Sviluppo) entrano in "In attesa". In "Accettate" vanno solo con il mio ok esplicito.
- "Accettate" = decise, in coda. Non vuol dire "da fare adesso".
- Sviluppo lavora SOLO su "In corso". Discussione sposta una voce da "Accettate" a "In corso" solo quando le dico di passarla a Sviluppo.
- Quando Sviluppo consegna una voce (nota "consegnata"), questa resta in "In corso" con la dicitura "consegnata vX, da provare dall'utente". Diventa "Fatta" solo dopo la mia conferma di averla provata. Se segnalo problemi, resta in corso.
- Voce troppo grande: si propone di spezzarla prima di iniziare.
- "Scartate" restano con il motivo in una riga, così nessuno le ripropone.
- "Fatte": qui resta UNA riga per voce (numero, titolo, versione). Il testo completo e il ragionamento vanno in `STORIA.md`. I riferimenti nei documenti restano validi.
- Quando le righe "Fatte" sono troppe, le più vecchie si accorpano in una riga di intervallo ("D-1…D-40: fatte, vedi STORIA.md").
- Le specifiche lunghe delle voci "In corso" stanno in fondo, in "Specifiche in corso" (fuori dal conto del tetto principale). Le ricerche e il testo lungo delle voci in qualunque altro stato (Accettate, In pausa, In attesa) stanno in `STORIA.md`: qui resta la riga con il puntatore. Quando una voce passa a "In corso", la parte che serve a Sviluppo si copia nelle specifiche.
- Ogni aggiunta a una voce già in corso è datata e va in fondo alla specifica ("Aggiunta del [data]: ..."). Va avvisato Sviluppo con una riga nel prompt: senza, può non vederla.
- A voce fatta la specifica passa in `STORIA.md`.
- Le righe "PROMEMORIA: ..." di una voce (cose da non dimenticare, per esempio package e chiave di firma) restano nella voce anche quando il resto passa in `STORIA.md`, e non contano nei 300 caratteri. Mai il segreto stesso: solo il promemoria che esiste.

Formato di una voce: `[prefisso][n] [priorità A/B/C] Titolo breve. File: [...]. Decisione: [una riga]. Motivo: [una riga]`

## In corso
- M26 [C] Produzione: elenco ricette nascosto, con tasto «mostra elenco completo». File: `js/production.js`, `index.html`. Motivo: c'è già la ricerca (appunto dell'utente, 8/12). Stato: in corso, v49 (con M32).
- M32 [B] Diagnostica estesa: copiare la risposta grezza di `/sites`, delle navi e dei voli di FIO. File: `js/fio.js`, `index.html`. Decisione: stesso pulsante di v47, più risposte; serve a verificare M27 e M28 su dati reali (regola 4b). Motivo: non si sa quali campi dia FIO. Temporanea, come M23. Stato: in corso, v49 (con M26).
- M1 [A] Riepilogo coda: «finisce» sull'ultimo ordine in coda. File: `js/queues.js` (`lineCard`). Decisione: calcolarlo solo sugli ordini in coda, non su quelli in corso. Motivo: BMP mostrava lun 23:16 invece di lun 22:33. Stato: consegnata v46 (N3), da provare: su BMP «finisce» lun 22:33, non lun 23:16.
- M2 [B] Mercati: «I miei materiali». File: `js/markets.js`, `index.html`. Decisione: al posto della lista che si ferma a 80, i materiali prodotti, consumati e dati ai lavoratori, più i preferiti; il resto con la ricerca. Motivo: la lista tronca non serve. Stato: consegnata v46 senza la parte «dati ai lavoratori» (N5), che passa a M5; da provare: preferiti, «I miei materiali», ricerca; senza FIO la riga che lo spiega.
- M3 [B] Togliere la simulazione manuale; avvisi di materiali mancanti nelle code. File: `js/planner.js`, `js/queues.js`, `js/store.js`, `index.html`. Decisione: scorte e ordini da FIO. Motivo: il modulo manuale è superato. Dettagli: STORIA.md, M3. Stato: consegnata v46 (N6), da provare: avvisi in Code con dati FIO reali (sono una stima, ignorano il consumo dei lavoratori), Bilancio senza pulsante, import di un backup vecchio (formato 38), Mercati e Cambi.
- M4 [C] Cambi: comando APEX accanto ai tassi. File: `js/fx.js`, `index.html`. Decisione: mostrare `FX` e `FXP coppia`, tassi sempre a mano. Motivo: FIO non li fornisce e le stime non sono verificabili. Stato: consegnata v46 (N4), da provare: toccare un comando lo copia. Sintassi `FXP ICA/CIS` verificata dall'utente il 7/12 (1 ICA = x CIS); resta da controllare che il verso del tasso in app coincida.
- M5 [B] Home per base con scorte dei lavoratori. File: `js/queues.js`, `js/fio.js`, `js/balance.js`, `index.html`. Decisione: un blocco per base, con code in scadenza e giorni di scorte (da `/storage` e `/workforce`). Motivo: con più basi la Home mista confonde. Dettagli: STORIA.md, M5. Aggiunta del 7/12: qui entrano anche i materiali «dati ai lavoratori» di M2 (campi `/workforce`, da verificare su dati reali). Stato: consegnata v48 (N9, PR #17), da provare: Home dopo «Importa azienda da FIO»; in gioco le scorte di RAT calano di circa 22 al giorno (conferma «intervallo = 1 giorno», oggi solo ipotesi, quindi le ore di fine sono stima).
- M6 [B] Produzione: margine lordo e netto affiancati. File: `js/production.js`. Decisione: netto = meno consumo dei lavoratori nel ciclo, efficienza reale da FIO; esclusi carburante e riparazioni, scritto. Motivo: il margine attuale è ottimistico. Dettagli: STORIA.md, M6. Stato: consegnata v48 (N10, PR #17), da provare: Produzione dopo import azienda e prezzi, Lordo e Netto affiancati. Da controllare: `Efficiency` grezza di FIO accanto a quella manuale coincide col gioco (es. 1,03 = 103%)? Se sì si applica. Bisogni contati: vedi N11.

## Accettate (decise, in coda)
- M22 [B] Uscite in 2 versioni. Decisione: gruppo 1 = M1-M4; gruppo 2 = M5-M6 (v48; la v47 è solo il pulsante diagnostico, N7-N8), poi M7. Motivo: meno aggiornamenti; M5-M6 leggono campi FIO non verificati e non devono bloccare il resto. M9 uscita a parte (N1). Approvata il 7/12/2026.

## In pausa (con motivo e cosa la sblocca)
- M31 [C] Progettazione di base (strutture, guadagno possibile, materiali e costo di costruzione). Fuori per ora: è un planner e va contro M16 (esiste PrUn Planner). Si riapre solo se l'utente lo chiede, magari ridotta al costo di costruzione.

## In attesa (proposte, da approvare)
- M7 [B] Bilancio automatico da FIO. File: `js/balance.js`. Proposta: conto giornaliero per base (ricavi, materiali, lavoratori, netto), esclusi carburante, viaggi, riparazioni. Motivo: oggi è tutto a mano. Dipende da M5 e M6; non ancora approvato.
- M8 [A] Verificare se la chiave FIO salvata resta dopo aver chiuso l'app. File: `js/fio.js`. Decisione: prima la prova dell'utente, poi eventuale correzione. Motivo: l'ha dovuta reinserire una volta.
- M10 [B] Tutorial mobile dei comandi del gioco, dai base agli avanzati (navi, nuova base). File: nuova vista. Motivo: richiesta iniziale dell'utente. Servono le sue indicazioni d'uso da telefono; comandi da verificare sul manuale APEX. Include spiegare le voci dell'app e che per usare FIO si devono aprire certe schermate (appunto dell'utente, 8/12).
- M11 [C] Analisi delle sezioni non ancora riviste: Profili e FIO, Notifiche, Home. Motivo: stessa discussione fatta per le altre (a cosa serve, sistemare o togliere).
- M23 [C] Togliere il pulsante diagnostico «Copia risposta /workforce» (v47). File: `js/fio.js`, `index.html`. Motivo: era temporaneo, serviva a verificare i campi (fatto per `/workforce`). Quando: dopo la prova di M5-M6 e se `/building` non serve più.
- M24 [B] Consumo dei lavoratori negli avvisi di materiale mancante di Code. File: `js/queues.js`. Idea di Sviluppo (N11): oggi gli avvisi di M3 lo ignorano e possono tacere su una carenza vera. Non approvata.
- M25 [B] Beni di lusso a spunte nel margine netto. File: `js/production.js`. Proposta: l'utente sceglie quali bisogni dei lavoratori contare (oggi solo gli essenziali, N11). Dopo la v48.
- M27 [B] Condizioni delle strutture (usura, come la «Condition» di APEX). File: da vedere. Prima va verificato se FIO la fornisce (`/sites`?), su dati reali: regola 4b.
- M28 [B] Navi: carico in stiva, stato (in viaggio, tempo di volo, condizione), alert quando si avvicina il rientro. File: nuova vista. Prima va verificato cosa dà FIO sulle navi, su dati reali.
- M29 [C] Notifiche code con anticipo scelto a mano, oltre ai preimpostati. File: `js/notifyView.js`. Appunto dell'utente, 8/12.
- M30 [B] Scadenze dei materiali seguendo la produzione impostata dall'utente, in Home o altrove. Si appoggia a M5 e M24: da rivedere dopo la prova della v48.
- M12 [C] Licenza per la repo (MIT proposta). File: `LICENSE`.

## Fatte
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
Gruppo 1 (M22): M1-M4 escono insieme in UNA versione (46). Ordine: M1, M3, M2, M4. Un commit per voce, una nota «consegnata» per voce.

**M1 Riepilogo coda: «finisce» corretto.** In `js/queues.js` (`lineCard`) l'orario «In coda … finisce» va calcolato solo sugli ordini in coda, non su quelli in corso. Caso noto: BMP mostrava lun 23:16, giusto lun 22:33. Se il caso è più sottile di così (es. ordini in corso che finiscono dopo l'ultimo in coda), nota «proposta» prima di decidere.

**M3 Via la simulazione manuale; avvisi di materiali mancanti in Code.** Togliere `js/planner.js` e la sua vista/dati (`store.js`, `index.html`). Dentro Code, con scorte e ordini da FIO, l'app avvisa quando un ordine si fermerà per mancanza di materiale (es. «PG finisce mar 04:35: l'ordine di 10 PSM si ferma»). L'avviso è una stima: va mostrato come tale (regola 4b). Prima di togliere, verificare che Bilancio non dipenda da `planner.js`; se dipende, nota «problema».

**M2 Mercati: «I miei materiali».** In `js/markets.js` e `index.html`, al posto della lista che si ferma a 80: materiali prodotti, consumati e dati ai lavoratori (da FIO), più i preferiti. Tutti gli altri si trovano con la ricerca. Senza FIO collegato: solo preferiti e ricerca, con una riga che spiega perché.

**M4 Cambi: comando APEX accanto ai tassi.** In `js/fx.js` e `index.html`, accanto ai tassi mostrare i comandi da copiare `FX` e `FXP coppia` (es. `FXP ICA/CIS`). I tassi restano a mano: nessuna stima automatica (M20 scartata).

Aggiunta del 7/12/2026 (N2, N5), rileggere:
- M3: scelta (a). Togliere anche il pulsante «Copia ricette dal Planner» e `importPlanner`/`dashPlannerReview` in `js/balance.js`; lo scenario di Bilancio si compila solo a mano. L'import dalle code FIO non si fa qui: è parte di M7 (non approvata). Il resto della specifica M3 vale.
- M2: esce senza i materiali dati ai lavoratori; passano a M5. Niente altro da fare in v46.
- M4: prima di chiudere, l'utente verifica nel gioco il verso della coppia di `FXP`; se è invertito, nota «problema» e si corregge.
- v46 esce quando M3 è chiusa: alzare la versione nei 4 punti, «Novità della v46» nel README, PR con `gh api`.
- Scelte di Sviluppo su M3 (N6), da me ritenute ok: backup passato a formato 38 senza scorte/ordini (i vecchi si importano, quei dati sono ignorati); chiavi vecchie in localStorage lasciate dov'erano, non lette né cancellate.

Aggiunta dell'8/12/2026, rileggere: gruppo 2 (M5, M6) passa a Sviluppo, in UNA versione (47), su ramo nuovo partito da `sviluppo-v46` (la v46 non si tocca e la unisce l'utente). Ordine: M5, poi M6. Prima, i test: `python3 tests/run.py` sulla v46, deve dare «30 ok, 0 falliti»; se no, fermarsi e nota «problema».
- Regola 4b: i campi di `/workforce` e `/building` NON sono verificati. Candidati dal client preposterous: `UnitsPerInterval`, `UnitsPerOneHundred`, `Population`, `Satisfaction`. Non assumerli: leggere ogni campo con controllo, e se manca mostrare «dato non disponibile», mai un numero inventato. Prima di scrivere codice che li usa, chiedere all'utente un esempio di risposta reale (una domanda sola).
- M5: un blocco per base in Home: code in scadenza e giorni di scorte (`/storage` e `/workforce`). Dentro M5 anche i materiali «dati ai lavoratori» per Mercati «I miei materiali» (rimandati da M2). Dato FIO e stima distinti, come nelle Code.
- M6: Produzione con margine lordo e netto in due righe affiancate. Netto = lordo meno consumo dei lavoratori nel ciclo, efficienza reale da FIO. Carburante, viaggi e riparazioni esclusi, e scritto nella scheda.
- I 30 test non coprono Home e Produzione: nessuna garanzia automatica qui, quindi nota «consegnata» con cosa deve provare l'utente.
- Fermarsi dopo 3 tentativi su un campo che non torna (regola 10).

Aggiunta dell'8/12/2026 (approvata dall'utente), rileggere: pulsante temporaneo per verificare i campi FIO (regola 4b).
- Un pulsante (per esempio in Profili e FIO) che copia negli appunti la risposta GREZZA di `/workforce` e di `/building`, usando la chiave già salvata. Nessun'altra funzione.
- La chiave non deve finire negli appunti, né nell'interfaccia, né nei log. Solo il corpo della risposta.
- È temporaneo: va nella v47 solo se serve a sbloccare M5/M6 e si toglie con una voce dedicata quando i campi sono verificati. Se esce prima della v47 come versione a sé, l'utente lo decide.
- Dopo la prova dell'utente: Sviluppo scrive M5/M6 sui campi reali. Se un campo non c'è, «dato non disponibile».
- N11, scelta provvisoria di Sviluppo (da confermare dall'utente): il margine netto di M6 conta solo i bisogni essenziali dei lavoratori, non i beni di lusso (facoltativi, cambiano da base a base); scritto nella scheda. È un solo filtro in `workerCost`, `js/production.js`.

Aggiunta del 9/12/2026: v49 = M26 + M32, un'unica versione piccola, su ramo nuovo da `main`.
- M26: in Produzione l'elenco di ricette non si mostra da solo; c'è la ricerca e un tasto «Mostra elenco completo». Con ricerca attiva si vede come oggi.
- M32: il pulsante diagnostico di v47 copia anche la risposta grezza di `/sites` e delle navi e dei voli. Non conosco i nomi esatti degli endpoint delle navi: Sviluppo li verifica dalla documentazione FIO o lo dice (regola 9). Nessun campo viene interpretato. La chiave non finisce mai negli appunti né nei log.
- Dopo la prova dell'utente, M27 e M28 si scrivono sui campi veri. Il pulsante resta finché servono (M23).
