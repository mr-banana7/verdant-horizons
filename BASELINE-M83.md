# M83 — Baseline tecnica v63

Stato: M83 verificata. CI PR #82 run 49234261831, commit 78d817c006eefd13944db9c53020d29f5463cdc7, completata con successo. Archivio modularization-evidence 16725953873 scaricato, CRC integro; 12 PNG leggibili (6 viste × 2 viewport), 2 JSON identici semanticamente e byte per byte. SHA256 dei JSON: 01eca0d87a3dc649bf32de326cb3125a23926dbbc5028d76e4832ed3d486e1a7. Fixture: FRM 3 eventi, RIG 7, FP 1; ordine ipotetico 3 cicli, 36 h, 780 lordo e 600 netto; bilancio a regime 18867.69230769231 ricavi, 1442.2153846153847 materiali, 1230.12 lavoratori, 16195.356923076924 netto. PNG mobile larghezza effettiva 328 px con viewport 320, limite già presente, non correggere in questo ciclo. SHA256 archivio 000079683345609bb9c30320356044554d47ff956539bf9df1cf69abed752d0b. M84 autorizzata dalla baseline verde.

## Riferimento immutabile

- App v63: `8b9ce59c3e7e5720e2cfb529c2168e364fc24161` (merge PR #76).
- Base documentale del ramo tecnico: `2716b44ad2dc49225a69a6520a028cf104ff4c3a`. Il confronto con v63 mostra esclusivamente MODIFICHE.md, NOTE-SVILUPPO.md, PROGETTO.md, README.md, STORIA.md: codice, CSS, test, workflow e pacchetto invariati.
- CI v63: https://github.com/mr-banana7/verdant-horizons/actions/runs/49210545643 (job 151388990312, tentativo 1, concluso con successo).
- Log consultato: 77 ok, 0 falliti; `:app:testDebugUnitTest`, `assembleDebug` e BUILD SUCCESSFUL. Workflow ubuntu-latest, Python 3.12, Playwright 1.66.0 + Chromium, Node 24 (24.22.3 nel log), Java Temurin 21, Capacitor 9. Nessuna nuova dipendenza.
- Clock delle fixture: 2026-11-18 21:30 Europe/Rome. Dati FIO/GitHub simulati, nessun accesso al gioco.

| File test | Controlli riusciti |
|---|---:|
| test_aggiornamenti.py | 3 |
| test_code_coda.py | 2 |
| test_code_stima.py | 5 |
| test_code_visto.py | 3 |
| test_notifiche_chiave_background.py | 16 |
| test_rete.py | 1 |
| test_v60.py | 8 |
| test_v63.py | 5 |
| economia_v56.py | 34 |
| Totale | 77 |

Il runner originale applica i minimi 43 + 34, fallisce per errori pagina, crash, asserzioni e controlli mancanti. Non modificato da M83. M87 dovrà preservare le singole asserzioni e non soltanto il conteggio.

## Grafo degli import statici (JS, file alla v63)

Nomi senza prefisso js/ ed estensione .js. Il conteggio delle righe include l'eventuale ultima riga vuota.

| Modulo | Righe | Dipendenze ES dirette |
|---|---:|---|
| alerts | 165 | state, store, notify, util |
| api | 75 | — |
| background | 80 | state, store, notify, alerts, queues |
| balance | 337 | state, store, nav, production, ledger, util |
| fio | 414 | api, state, store, profiles, queues, ships, util |
| fx | 87 | state, store, util |
| history | 196 | api, state, util |
| inventory | 158 | queues, store, util |
| ledger | 311 | queues |
| main | 49 | store, nav, markets, history, production, balance, profiles, fio, fx, queues, structures, ships, warehouses, alerts, notifyView, updates, background |
| markets | 632 | api, state, store, production, history, fx, nav, util |
| nav | 67 | state, store, util |
| notify | 141 | state, store, util |
| notifyView | 103 | state, util, notify, background, store, fio |
| production | 690 | api, state, store, queues, ledger, nav, util |
| profiles | 131 | state, store, balance, fio, util |
| queues | 862 | state, store, nav, fio, notify, util |
| ships | 304 | state, store, util, queues, notify |
| state | 41 | — |
| store | 118 | state, util |
| structures | 109 | state, store, util |
| updates | 102 | version, store, util |
| util | 98 | — |
| version | 4 | — |
| warehouses | 148 | store, state, nav, queues, util, inventory |

Componente fortemente connessa del grafo: queues, fio, ships, profiles, balance, production, ledger. Esempi di cicli: queues → fio → queues; fio → ships → queues → fio; fio → profiles → fio; fio → profiles → balance → production → queues → fio; production → ledger → queues → fio → profiles → balance → production. Gli import statici non provano da soli un errore a runtime. Il ciclo è un rischio architetturale, non una regressione accertata. Il bus on/emit, lo stato condiviso e i callback DOM aggiungono dipendenze runtime non rappresentate dagli archi ES.

## Confini e contratti da preservare

- **queues:** normalizzazione FIO (buildSnapshot, fioTime, readOrder, readWorkers, needsComplete, demandComplete, readSatisfaction); eventi/scheduling (productionEvents, scheduleLine, simulateLine, lineDeadlines); proiezioni (forecastBase, stockWarnings, workerSupply, workforceNeedStatus); rendering code/Home (workforceObservationHtml, deadlineText, renderQueues, initQueues); import/aggiornamenti (refreshFromFio, applyBackgroundProduction); notifiche (leadText, queueNotificationKeys). Consumato da fio, ledger, inventory, production, ships, warehouses, background, main. Il motore non deve importare UI, FIO o notifica; mantenere gli export precedenti finché consumatori e test sono migrati.
- **production:** loadRecipes, restoreRecipes, normalizeRecipe, readStaff, loadBuildings, restoreBuildings mescolano accesso pubblico FIO, cache, stato e DOM; satisfaction, simulationFactor, workerCost, fioWorkerCost, fioEfficiency, calcRecipe, orderEconomics contengono calcolo e letture implicite di stato, prezzi, preferenze e staff; renderProduction, initProduction, needControls, marginTable, card, section gestiscono UI. Export pubblici: recipeLabel, findRecipe, loadRecipes, countsNeed, restoreRecipes, orderEconomics, renderProduction, recipesFor, initProduction. Consumatori: markets, balance, main. Esplicitare input senza cambiare arrotondamenti o formule.
- **ledger:** projectLine, lineLedger, regimeLine, operatingBalance, estimateWorkerType, combineWorkerCosts, workersCost, autoBalance, MIN_PERIOD_MS. Calcola valori/ritmi e riceve price come funzione; dipende oggi da queues UI per eventi e completezza. Separare tale dipendenza, non duplicare il motore.
- **inventory:** previewPlans, requirementRows, inventoryReport, inventoryValues, baseItems, snapshotToken, reserveFor; dipende da forecastBase e cleanInventory. Mantenere scenari, associazione depositi, sospensioni e quantità ignote. Nessuna ripresa M81.
- **fio:** API key in memoria browser e tramite bridge Capacitor su Android; getPrivate con endpoint /auth, /sites/, /storage/, /production/, /workforce/, /ship/ships/, /ship/flights/, /user/; import manuale parallelo, stato HTTP/errori espliciti, lock anti-concorrenza, aggiornamento profilo, UI diagnostica. buildShips oggi in ships (UI); buildSnapshot oggi in queues. Separare accesso, normalizzazione e UI senza introdurre campi.
- **state/store/util:** state contiene market, recipes, price, on/emit, CURRENCY. store mantiene db, activeProfile, loadStore, commitProfiles, setActiveProfile, renameProfile, cleanInventory, backupData, parseBackup, applyBackup. util mescola utilità pure con DOM e localStorage. Non cambiare semantica degli eventi profiles/company/renamed e chiavi.
- **notify/background:** gruppi ID 1000/2000/3000; anticipi [1440,120,60,0] minuti e personalizzati validi; eventi futuri oltre 5 s; notifiche native via Capacitor, esatte solo se autorizzate; browser timer sotto 24h. background configura bridge, recupera esiti alert e produzione nuova per utente corrispondente; queueNotificationKeys evita doppioni. Test Java QueueLogic/PriceLogic e firma invariati.
- **PWA/Android:** service worker CACHE verdant-horizons-v63, elenco STATIC esplicito, network-first solo GET same-origin, fallback ignoreSearch, pulizia cache verdant- precedenti. FIO cross-origin escluso. main non registra SW in native. build-www copia ricorsivamente js/css e file statici in www; verifica versione package/js. Le nuove risorse future vanno aggiunte a STATIC; mantenere versioni js/version.js, package.json, android/app/build.gradle e service-worker.js allineate. CSS v63: unico css/style.css (~30 KB), preservare ordine della cascata.

### Persistenza locale (chiavi esatte v63)

| KEYS | localStorage |
|---|---|
| planner | verdant-horizons-planner-v21 |
| dashboard | verdant-horizons-dashboard-v22 |
| prefs | verdant-horizons-pref-v20 |
| marketCache | verdant-horizons-market-cache-v38 |
| recipeCache | verdant-horizons-recipe-cache-v38 |
| buildingCache | verdant-horizons-building-cache-v48 |
| fx | verdant-horizons-fx-v39 |
| notify | verdant-horizons-notify-v40 |
| alerts | verdant-horizons-alerts-v40 |
| updates | verdant-horizons-updates-v42 |

Backup esportato: format verdant-horizons-backup, version 38, exportedAt, profiles, activeProfile, dashboard. L'import verifica il formato e le liste, pulisce profili (name, planet, buildings, fioUser, watch, fioSites, fioSyncedAt, inventory); non ripristina fioSnapshot, i piani tornano con snapshot null; riserve locali/globali e override zero preservati. La chiave FIO non va inclusa nei dati di prova. Il formato di esportazione e la validazione di importazione sono distinti; non modificare nessuno dei due.

## Casi riproducibili esistenti

- tests/fixtures.py: linea FRM parallela (capacità 2), RIG ricorrente e FP finita con orologio fissato; prezzi differenti per Exchange e prezzi mancanti.
- economia_v56.py: efficienza ponderata, zero/ignoto, soddisfazione e spunte, costi e margini, ordini una tantum/ricorrenti, scenari scorte, eventi e capacità; 34 controlli effettivamente riusciti.
- test_v60.py: 320 px, due colonne, date UTC, filtri base, scadenze, impostazioni notifiche; test_v63.py: associazioni magazzini multibase, carico 3 da 10 con peso residuo 7 e volume nave 7, eccedenza programmata 10 vs condizionale 7, override riserva zero, backup e migrazione, verifiche UI.
- tests/capture_modularization.py acquisisce JSON con eventi, scorte/capacità programmate/vincolate, bilancio, economia ordine, e PNG Home, Mercati, Produzione, Code, Bilancio, Magazzini a 320×844 e 1280×900. Esecuzione ripetibile: `python3 tests/capture_modularization.py`; nessuna asserzione rimossa e nessun dato reale. Artifact della PR: modularization-evidence. Valori e immagini acquisiti e verificati come riportato all'inizio; la CI M84 confronta i digest dei JSON. Confrontare il JSON e i PNG della prima acquisizione con quelli delle fasi successive, mantenendo fixture, viewport, locale, fuso, clock e ambiente.

## Vincoli del ciclo

M83 → M84 (eventi, previsioni, economia) → M85 (dati/FIO/cache) → M86 (UI/CSS) → M87/M33 (test e documentazione). Verificare diff e suite per fase prima della successiva; niente regressioni, nuove dipendenze, ritocchi grafici o formule. Il ramo tecnico parte dal codice v63; una nuova release solo dopo le verifiche di consegna e incremento coerente della versione. Nessuna chiusura di M50/M61, M81 o prove reali precedenti; roadmap M69/M70/M75 sospesa.

Limiti: la CI v63 è una prova storica su uno SHA preciso, non una nuova esecuzione. Il sandbox corrente non può risolvere github.com; l'acquisizione fresca viene effettuata nella CI del ramo, che non pubblica APK da PR. Le prove simulate non verificano FIO reale, aggiornamento/installazione Android sul telefono, consegna reale delle notifiche o comportamento del gioco.
