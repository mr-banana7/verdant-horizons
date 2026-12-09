# STORIA: Verdant Horizons

> Archivio. Autore: Discussione. Racconta cosa è successo, non cosa vale adesso: mai fonte di regole.
> Si legge solo su richiesta.

## Dettagli delle voci in coda
- M3 Simulazione manuale: nasceva quando FIO non c'era. Oggi FIO ha già scorte e code, quindi il controllo lo fa l'app da sola dentro Code (es. «PG finisce mar 04:35: l'ordine di 10 PSM si ferma»). Da verificare che Bilancio non dipenda da `js/planner.js`.
- M5 Home per base: l'utente sa che con tante basi dovrà aprire la scheda di ciascuna in FIO almeno una volta (M18). I consumi dei lavoratori vengono da `/workforce` (campi visti nel client preposterous: `UnitsPerInterval`, `UnitsPerOneHundred`, `Population`, `Satisfaction`): non verificati su una risposta reale.
- M6 Margine netto: usare `/workforce` per i consumi e `/building` per i lavoratori per edificio. Carburante, viaggi e riparazioni restano fuori e va scritto nella scheda. L'utente ha anche chiesto: due righe affiancate, lordo e netto, senza aprire altro.
- M9 Test: oggi sono script Python con Playwright e finte risposte FIO (`fixtures.py`) nel sandbox di sviluppo (cartella `work/harness`), circa 150 controlli. Una chat nuova non li ha: vanno copiati nella repo da chi li ha, prima di chiudere quella chat.

## Decisioni di dicembre 2026 (con il motivo)
- Chiave FIO: solo in memoria nel browser; cifrata nel Keystore dell'app (AES-256-GCM, esclusa dai backup). Motivo: non incollarla a ogni aggiornamento.
- Controllo ad app chiusa con WorkManager, frequenza scelta (minimo 15 min, limite di Android). Le notifiche restano anche programmate in anticipo perché Android può far slittare il controllo.
- Le notifiche sono affidabili quanto i dati FIO: con dati vecchi può partire un falso allarme (visto il 6 dicembre su BMP).
- Code: divise per edificio e ordinate per fine dentro ogni edificio. Stima dell'app in corsivo e barra a righe, dato FIO a barra piena.
- Cambi: tassi a mano, con il comando APEX `FX` (matrice) o `FXP coppia` accanto alle caselle. Nessuna stima (M20).

## Specifiche delle voci consegnate (copiate da MODIFICHE.md il 9/12/2026, testo invariato)
> Copia fatta da Controllo prima di accorciare la coda. Vale ciò che dice MODIFICHE.md; questa è la memoria completa.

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

## Campi FIO verificati su risposte reali (9/12/2026, copiate dall'utente con il pulsante diagnostico)
- `/workforce`: `UnitsPerInterval` = popolazione ÷ 100 × `UnitsPerOneHundred` (N9). Che l'intervallo sia un giorno resta un'ipotesi.
- `/sites` (lista di basi, ognuna con `Buildings`): per edificio `BuildingTicker`, `BuildingName`, `BuildingCreated` (ms), `BuildingLastRepair` (finora vuoto), `Condition` (0-1; un BMP a 0,9959 coincideva col 99,6% in APEX), `RepairMaterials`, `ReclaimableMaterials` (ticker e quantità). Gli edifici più vecchi hanno condizione più bassa: ipotesi di usura con l'età.
- `/ship/ships`: `Registration`, `Condition` (0-1), `Location`, `FlightId` (vuoto se a terra), `StoreId`, `StlFuelStoreId`, `FtlFuelStoreId`, `RepairMaterials`, `Timestamp`. Il pulsante copia solo il primo elemento: della seconda nave non si è visto nulla.
- `/ship/flights`: vuoto senza voli. Con un volo: `Origin`, `Destination`, `DepartureTimeEpochMs`, `ArrivalTimeEpochMs`, `CurrentSegmentIndex`, `IsAborted`, e `Segments` (`Type` TAKE_OFF o TRANSIT, orari, `StlFuelConsumption`, `Damage`). Il permesso «flight» della chiave funziona.
- Non verificato: se il contenuto delle stive e dei serbatoi sta in `/storage`.

