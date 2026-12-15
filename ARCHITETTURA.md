# Architettura e contratti (M33/M87, v64)

Documento tecnico del ciclo conservativo M83–M87. La fonte delle regole è PROGETTO.md, le specifiche sono in MODIFICHE.md. Nessuna nuova dipendenza, formula, campo FIO, chiave o funzionalità. Baseline v63: `8b9ce59c3e7e5720e2cfb529c2168e364fc24161`; [analisi M83](BASELINE-M83.md). Le verifiche descritte sono riproducibili con fixture, non provano il gioco reale.

## Flussi e confini

```text
GET FIO (api.js)
  |-- pubblico: mercati, materiali, exchange, storico, ricette, edifici
  |     -> markets/history + recipe-data + market-cache
  |     -> state.market/recipes + cache locale
  |-- privato: auth e raccolte (fio-access + fio-session)
        -> fio-company (siti/strutture)
        -> fio-snapshot (basi, scorte, ordini, workforce)
        -> fio-ships (navi, voli, depositi e carburante)
        -> store (profilo, snapshot, revisioni)
            |-- production-events -> stock-forecast -> inventory
            |-- ledger + recipe-economics -> bilanci/margini
            |-- queue-model -> queue-cards/workforce-view
            |-- recipe-ranking -> production-cards
            |-- queue-notifications -> notify / background
            -> controller, viste e bus state.js
```

- **Rete:** api.js mantiene GET pubblici con timeout/cancellazione; privati con Authorization, no-store, credentials omit, redirect error, timeout 18s. fio-access conserva i risultati per raccolta e stato HTTP; nessun invio al gioco. Import manuale tramite fio.js (verifica /auth prima di leggere /sites/u, /storage/u, /production/u, /workforce/u, /ship/ships/u, /ship/flights/u, /user/u); errori e diagnostica esistenti. fio-session conserva la chiave in memoria e delega l'eventuale persistenza al bridge nativo, non allo store.
- **Normalizzazione:** fio-company legge siti e strutture, associa profilo per username senza perdere valori manuali; fio-snapshot associa base con SiteId/AddressableId, mantiene scorte note vs ignote, timestamp FIO vs observedAt locale, ordini ricorrenti/sospesi e soddisfazione come osservazione. fio-ships associa volo/serbatoi/stive mediante identificativi verificati, non scarica automaticamente merci. I dati mancanti non diventano zero. recipe-data valida ricette/organico, ripristina le ultime cache utilizzabili; market-cache mantiene i campi FIO e il riferimento all'ultima quotazione locale del giorno UTC precedente.
- **Motori:** production-events(line, now, horizon, observedAt) è l'unica proiezione degli eventi, condivisa da scheduleLine e lineDeadlines. stock-forecast(base, now, since, opzioni) distingue scenario programmato e vincolato, avvisi e autonomia dei lavoratori. workforce-domain definisce intervallo e completezza; ledger.estimateWorkerType e operatingBalance separano costi teorici, regime, prossime 24h e residuo. recipe-economics.calcRecipe(recipe, settings, {bases,staff,choices,price}) calcola margini/costi con Bid/Ask, efficienza FIO ponderata o simulazione separata; orderEconomics moltiplica solo l'ordine ipotetico. inventory mantiene scenari condizionali, riserve e fabbisogno cronologico, capacità solo se verificata. I motori non importano DOM, rete, store o bridge; gli input sono espliciti. recipe-ranking filtra e ordina usando dati e callback di calcolo.
- **UI:** queues.js e production.js coordinano eventi e rendering; queue-model crea il modello vista con i motori, queue-cards e production-cards generano markup, workforce-view presenta osservazioni/rischi, queue-format date/countdown. Le viste mantengono selector, testi, focus/espansioni, filtri, navigazione e refresh originali. I vecchi export restano disponibili per compatibilità. profile-form condivide l'editing senza dipendenza circolare. state.js emette market, recipes, profiles, company, view, prices e queue-notifications; nessuna nuova semantica degli eventi.
- **CSS:** style.css importa foundation, market-tables, production, company, queues, balance-fio-home, responsive, navigation, market-views, production-more, notifications-workforce, topbar-updates, compact-cards e warehouses in ordine fisso. La concatenazione dei 14 file è identica byte per byte alla v63. Non riordinare i fogli: le regole successive sovrascrivono quelle precedenti.
- **Notifiche:** queue-notifications usa gli stessi eventi e chiavi building|lead|minuto, stessi anticipi, stesso filtro temporale. notify.js gestisce canali, permessi e gruppi. ships.js/alerts.js mantengono rispettivamente avvisi di arrivo e prezzi. background.js passa configurazione e chiavi già pianificate al bridge nativo; company-background ricostruisce solo le code, conserva scorte/lavoratori dall'ultimo import. Nessuna modifica Java.

## Persistenza: contratto locale invariato

| Chiave | Contenuto |
|---|---|
| verdant-horizons-planner-v21 | db: profiles, activeProfile; profili, fioSites/Snapshot/Ships, revisioni, inventory |
| verdant-horizons-dashboard-v22 | scenari aziendali manuali e selezione |
| verdant-horizons-pref-v20 | preferenze UI, preferiti senza profilo, simulazione |
| verdant-horizons-market-cache-v38 | savedAt, selected, exchanges, materials, all, quoteDays, previousAt/previous |
| verdant-horizons-recipe-cache-v38 | savedAt, list ricette normalizzate |
| verdant-horizons-building-cache-v48 | savedAt, list coppie edificio/organico |
| verdant-horizons-fx-v39 | tassi manuali |
| verdant-horizons-notify-v40 | impostazioni, anticipi e background |
| verdant-horizons-alerts-v40 | list alert |
| verdant-horizons-updates-v42 | checkedAt, latest |

storage-json conserva i fallback e l'esito booleano di writeJSON; storage-keys contiene i nomi esatti. Non viene introdotta alcuna migrazione: il cambio v63→64 riguarda il codice e la cache statica, non il formato dei dati.

**Backup:** oggetto {format:"verdant-horizons-backup",version:38,exportedAt,profiles,activeProfile,dashboard}. L'esportazione contiene i profili correnti; l'import valida formato, lista (max 100), dashboard oggetto e nomi (max 60). Mantiene campi profilo previsti e inventory validato; non ripristina fioSnapshot/fioShips, richiede nuovo FIO. I piani importati hanno snapshot:null, quindi sospesi fino a riconferma; le riserve locali anche zero restano valide. Compatibilità con backup v28 e v63 verificata su fixture; il formato non include la chiave FIO, cache di mercato, impostazioni native o segreti. La UI limita il file a 2 MB, chiede conferma e applica dashboard/profili. Non cambiare schema senza migrazione autorizzata.

## Android e PWA

- Capacitor 9 + LocalNotifications; Java MainActivity/VerdantNativePlugin/SecureKeyStore, BackgroundCheckWorker (WorkManager 2.10), QueueLogic e PriceLogic con JUnit. Chiave privata FIO cifrata AES-256-GCM da Android Keystore se autorizzata; esclusa dal backup nativo. Firma di debug fissa invariata. Nessun campo o metodo del bridge modificato.
- PWA: service-worker network-first per GET same-origin, cache offline, FIO esterno escluso. CACHE verdant-horizons-v64; nuovi JS/CSS elencati in STATIC. L'APK copia js/css ricorsivamente via build-www.mjs e non usa il service worker. Verifica ZIP dell'APK confronta tutti i file con le sorgenti. Versione 64 sincronizzata nei quattro punti di PROGETTO; URL stabile releases/latest/download/verdant-horizons.apk.

## Verifiche e matrice delle regressioni

| Fase | SHA e CI | Evidenza |
|---|---|---|
| M83 | 78d817c / 49234261831 | baseline acquisita: 77 browser, Java/APK, 12 PNG, 2 JSON |
| M84 | 04962c6 / 49342470877 | 77 browser + 3 test motori, due digest numerici uguali, Java/APK |
| M85 | 1538a1f / 49344652401 | aggiornamento PWA v63, cache, backup v63/v28, chiave assente, offline, 43 risorse APK |
| M86 | f766067 / 49355090759 | CSS esatto, 12/12 PNG identici pixel per pixel, 77 browser, 3 motori, Java/APK, 65 risorse |
| M87/M33/N91 | dc99d6b / 49420276634 (PR) | 77 browser, 6 motori, 50 moduli senza cicli, 12/12 rendering conformi, 8 JSON identici, controllo negativo respinto (4522 pixel), Java/APK, 65 risorse |
| Release v64 | c2f94233ef6e9f6ec0827d9f2ca52a8290ae4d81 / 49421633904 (main) | 77 browser, 6 motori, architettura, Java/APK, packaging verdi; APK 5151875 byte, SHA256 8f3806355a8d74a3bc73f387552e508203d0d6b703150ccafe129c16b8b408e1 |

M86 prima esecuzione 49354374129: 26/76 pixel differenti nell'header desktop di due viste, 10/12 esatte. Seconda acquisizione con puntatore/focus, font, scroll e due frame stabilizzati su entrambe le versioni: 12/12 esatte; nessuna maschera/tolleranza. Non corretta la larghezza preesistente 328 px con viewport 320. M87 prima esecuzione 49415933593: 77/77 browser, PWA, 50 moduli ES senza cicli e script storici identici; confronto 11/12 PNG. Artifact 16820676023 ispezionato: 102 pixel sul bordo del selettore Exchange desktop Code, differenza massima 1/255 per canale RGB, identiche dimensioni e resto della pagina; tutti e quattro i JSON (baseline e corrente) hanno digest M83. La cattura di entrambe le versioni usa ora raster/compositore software con opzioni Chromium esplicite; il confronto resta esatto, nessuna tolleranza, e i 77 test mantengono le opzioni precedenti. Il digest numerico M83 resta obbligatorio per entrambe le risoluzioni: 01eca0d87a3dc649bf32de326cb3125a23926dbbc5028d76e4832ed3d486e1a7.

**N91, criterio visivo autorizzato:** acquisizioni indipendenti della stessa v63 negli artifact 16791838670 e 16820676023 (script identico blob 2424ac6): 102 pixel differenti in Code desktop, valori RGB a distanza massima 1/255, alfa invariato; la v64 del secondo artifact coincide con la prima v63. Ultimo artifact 16819648648: 17 pixel in Bilancio mobile, x137–144/y15–44, stessa differenza massima. La CI acquisisce esattamente tre riferimenti v63, poi una v64, in processi browser distinti e nello stesso ambiente. Decoder PNG RGBA indipendente da Chromium (stdlib, CRC e filtri PNG), dimensioni identiche, stato di rendering esatto (DOM visibile, testi, attributi, controlli, rettangoli, scroll e stili calcolati). Pixel stabili devono coincidere; pixel instabili ammettono solo una tupla RGBA osservata alla stessa coordinata in uno dei tre riferimenti, senza soglia o maschera. Variazioni nuove e stati di rendering non identici fanno fallire. Tutti gli 8 JSON numerici devono avere il digest M83. Controlli negativi sintetici (pixel stabile, combinazione nuova di canali, alfa, dimensioni) e modifica CSS intenzionale del selettore Exchange su un'acquisizione separata della baseline devono essere respinti. Artifact conserva tutti i PNG, stati e report per coordinata; nessun tentativo fino al verde. Campionamento finito: una variante legittima non osservata può ancora bloccare, non si allarga il criterio automaticamente. Non è una prova di ogni possibile vista/dispositivo.

**Tracciabilità:** tests/browser-matrix.json assegna B01–B77 per script/ordine di emissione, include blob Git originali e fixture v63. Nessuno script storico è riscritto o spostato; il runner li organizza per dominio e stampa ogni ID con il nome del controllo. I conteggi per file sono obbligatori, nuovi script devono essere registrati; crash, timeout, FAIL, errori pagina e controlli mancanti bloccano. Il confronto con checkout v63 verifica file/fixture byte per byte. Il grafo statico verifica assenza di cicli, risoluzione import e isolamento motori.

### Esecuzione locale / CI

```sh
pip install playwright
playwright install chromium
python3 tests/run.py
node --test tests/engines.test.mjs
python3 tests/check_architecture.py
npm ci
npm run android
(cd android && ./gradlew testDebugUnitTest assembleDebug --no-daemon)
python3 tests/check_packaging.py
```

Per confronto tecnico, checkout v63 separato (stesso browser, locale e timezone), usare tests/compatibility_modularization.py /percorso/v63, copiare lo script capture_modularization.py nel checkout v63/tests e lanciarlo dalla sua radice tre volte con --output /radice/corrente/modularization-baseline/{1,2,3} (solo la prima con --negative), poi dalla radice corrente senza opzioni. Eseguire tests/compare_visuals.py /percorso/v63. La CI PR #82 automatizza tutto e archivia le quattro serie PNG/JSON, la prova negativa e il report. Su main rimangono i gate browser, architettura, Node, Java/build e packaging, prima della release.

## Consegna a Controllo

PR [#82](https://github.com/mr-banana7/verdant-horizons/pull/82), base v63 `8b9ce59c3e7e5720e2cfb529c2168e364fc24161`; diff completo con git diff BASELINE..HEAD e commit per fase, inclusa correzione di acquisizione M86. Usare l'ultima SHA PR e poi la SHA main/release (non una build intermedia). Rivedere moduli, grafo, matrice, log e artifact; verificare installazione sopra v63 senza cancellare dati, backup, FIO reale, navigazione, accessibilità, notifiche ad app chiusa e permessi Android sul dispositivo. I mock e JUnit non certificano la rete reale, l'installazione fisica o i tempi WorkManager. Non chiudere automaticamente M50, M61, M81 parziale, altre prove pregresse; M69/M70/M75 restano sospese. La revisione indipendente è compito di Controllo. Consegna effettiva verificata: merge PR #82, CI main verde e release v64 pubblicata (tag apk, asset verdant-horizons.apk). Discussione ha confermato M83–M87/M33 il 15/12/2026; non chiudere per questo le prove reali pregresse. M106 in corso come prerequisito del ciclo 1/v65.
