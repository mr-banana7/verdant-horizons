# PROGETTO: Verdant Horizons

> Fonte di verità del progetto, valida con qualsiasi AI. Tetto circa 16.500 caratteri (14.000 fino al 9/12/2026; alzato per il ruolo Controllo e le regole di ciclo).
> Ogni file ha UN solo autore (tabella 2b): chi non è l'autore lo segnala nelle note, non lo modifica. Unica eccezione: la chat Controllo, su richiesta esplicita (5b).

## 1. Cos'è
App gestionale per Prosperous Universe, usata soprattutto da telefono Android: prezzi dei mercati (dove e a quanto vendere),
code di produzione a colpo d'occhio, notifiche quando una coda sta per finire, alert di prezzo. Non è un planner.
Utente unico per ora (italiano); possibile uso da parte di altri giocatori. Repo: `mr-banana7/verdant-horizons`.

## 2. Stack e ambiente
- Linguaggio / framework: JavaScript vanilla a moduli ES, senza bundler (CSS import ordinati); Java per la parte nativa.
- Piattaforma di destinazione: app Android (Capacitor 9, appId `io.github.mrbanana7.verdanthorizons`) e PWA nel browser.
- Dipendenze principali: Capacitor 9 + LocalNotifications, AndroidX WorkManager 2.10, esbuild (solo per i test).
- Dati: FIO REST `https://rest.fnar.net`, sola lettura. Pubblici: `/exchange/*`, `/material/allmaterials`, `/recipes/allrecipes`.
  Con chiave API: `/auth`, `/sites/u`, `/storage/u`, `/production/u`, `/user/u`.
- Compila: GitHub Actions `.github/workflows/android.yml` (Node 24, Java 21; esegue `testDebugUnitTest`). Su `main`
  pubblica la release `apk`: `.../releases/latest/download/verdant-horizons.apk`. In locale: `npm ci`, `npm run android`.
- Versione: alzare insieme `js/version.js`, `package.json`, `android/app/build.gradle` (code e name), `service-worker.js`
  (CACHE); se non coincidono la build si ferma. Attuale: **65** (pubblicata). Firma: keystore di debug fisso `android/app/verdant-debug.keystore`.

## 2b. Documenti: dove stanno, chi li scrive, quando si leggono
| File | Dove sta | Autore | Letto |
|---|---|---|---|
| `PROGETTO.md` | repo, radice | Sviluppo | all'avvio, tutte |
| `MODIFICHE.md` | repo, radice | Discussione | all'avvio, tutte |
| `NOTE-SVILUPPO.md` | repo, radice | Sviluppo | all'avvio: Discussione (note nuove), Sviluppo (note «consegnata») |
| `STORIA.md` | repo, radice | Discussione | su richiesta |
| changelog | `README.md`, sezioni «Novità della vN» | Sviluppo | su richiesta |
| `README.md` | repo, radice | Sviluppo | su richiesta (descrizione per gli utenti) |
| `GATE-GRAFICO.md` | repo, radice | Sviluppo | su richiesta (uso strumenti ed evidenze) |

Controllo all'avvio legge solo quello che serve alla verifica.

- Regole soltanto in PROGETTO.md; specifiche/stati in MODIFICHE.md, note sintetiche per consegne/blocchi/decisioni, evidenze nei report pertinenti. GATE-GRAFICO.md documenta strumenti ed evidenze, non introduce regole.
- `STORIA.md` è l'archivio (voci fatte, ricerche lunghe delle voci non in corso). Racconta cosa è successo, non cosa vale adesso: mai fonte di regole.
- Niente cronaca di versioni qui: changelog nel `README.md`, con le voci chiuse (M-n) per ogni versione.
- Mai segreti (chiavi, password, token) nei file: solo il promemoria che esistono. La chiave di firma è di debug e pubblica nella repo: non è un segreto.

## 3. Mappa dei file di codice (è l'indice: leggila prima di aprire altri file)
- `index.html`: markup delle viste; `css/style.css` importa 14 fogli tematici in ordine fisso, ordine di import preservato, interfaccia aggiornata in v65. `js/main.js` avvio, `state.js` stato/bus, `nav.js` navigazione.
- Dati: `api.js` GET pubblici/privati; `fio-access.js` raccolte, `fio-session.js` chiave/Keystore, `fio-company.js` import e normalizzazione siti, `fio-snapshot.js` basi/scorte/code/lavoratori, `fio-ships.js` navi/voli; `fio.js` controller UI/diagnostica; `company-background.js` aggiorna snapshot produttivo nativo. `recipe-data.js` ricette e organico/cache, `market-cache.js` prezzi e riferimento UTC.
- Persistenza: `store.js` profili/backup, `storage-keys.js`, `storage-json.js`, `inventory-schema.js` validazione, `data-values.js`, `ticker.js`, `util.js` formato/DOM e reexport compatibili.
- Motori senza DOM/rete: `production-events.js` eventi M49/M71, scheduleLine/lineDeadlines/simulateLine; `stock-forecast.js` forecastBase programmato/vincolato, stockWarnings, workerSupply; `workforce-domain.js` intervallo e completezza; `ledger.js` operatingBalance a regime/24h/residuo, estimateWorkerType; `recipe-economics.js` margini e costi, FIO ponderata/simulazione separata; `inventory.js` riserve, fabbisogni cronologici, piani condizionali, valori Bid/Ask e N85; `inventory-scope.js` perimetri fisici; `shopping-list.js` ledger M71 a orizzonti distinti e ripartizione intera; `recipe-ranking.js` ricerca e ranking.
- Viste: `queues.js` controller Code/Home, `queue-model.js` modello vista, `queue-format.js` date/countdown, `queue-cards.js` markup, `operational-model.js` eventi/criticità condivisi, `operational-view.js` proiezione Home, `home-preferences.js` preferenze e `home-settings-view.js` impostazioni, `context-header.js` intestazioni contestuali, `workforce-view.js` soddisfazione FIO/rischio separati; `production.js` controller e compatibilità export, `production-cards.js` markup. `balance.js` Bilancio automatico/Pianificazione manuale, `profiles.js`/ `profile-form.js` profili, `warehouses.js` Inventari, `shopping-view.js` lista acquisti, `structures.js` Strutture, `ships.js` Navi, `markets.js` Mercati/scheda materiale, `history.js` CXPC, `fx.js` cambi, `updates.js` aggiornamenti.
- Notifiche: `queue-notifications.js` scadenze, `notify.js` bridge browser/Android, `notifyView.js` impostazioni, `alerts.js` prezzi, `background.js` ponte con controllo ad app chiusa. `service-worker.js` cache PWA; `scripts/build-www.mjs` prepara Capacitor.
- `tests/run.py` suite obbligatoria: 87 controlli browser, raggruppati per dominio, ID e fonti in `tests/browser-matrix.json`; `tests/engines.test.mjs` test mirati Node; `tests/check_architecture.py` grafo e identità baseline; prove PWA, packaging e confronto PNG N91/N92 (tre riferimenti indipendenti, stato rendering esatto, solo RGBA osservati). Vedi `ARCHITETTURA.md` (M33) e `BASELINE-M83.md`. M106: `tests/visual_gate.py`, `capture_modularization.py`, registro/piano `visual-baselines.json`/`visual-plan.json`; procedura in `GATE-GRAFICO.md`.
- Android Java: `MainActivity`, `VerdantNativePlugin`, `SecureKeyStore` AES-256-GCM, `BackgroundCheckWorker` WorkManager, `QueueLogic`/`PriceLogic` test JUnit. Firma invariata.

## 4. Regole di lavoro (valgono sempre)
1. Italiano, breve e diretto, niente preamboli né riassunti di ciò che ho detto. Tono: schietto, simpatico, un po' sarcastico, propositivo (cambialo qui se serve).
2. Modifica solo ciò che chiedo; non riscrivere file interi se basta una funzione (i documenti di progetto senza git si riscrivono interi: vedi 2b).
3. Mostra solo le parti cambiate, con file e posizione. File completo solo se lo chiedo.
4. Niente librerie o dipendenze nuove senza chiedere.
5. Prima di un refactoring grosso o di un cambio di struttura, proponilo in 3-4 righe e aspetta il mio ok.
6. Rispetta lo stile esistente; non "migliorare" ciò che non ho chiesto.
7. Se una mia idea ha un problema, dimmelo prima di scrivere, anche se vai contro di me.
8. Se ti manca un'informazione, una domanda sola e precisa.
9. Non inventare file, funzioni o API: se non li hai visti, dillo.
10. Bug non risolto dopo 3 tentativi: fermati, spiega cosa hai provato e suggerisci cosa cambiare (modello, approccio o dati).
11. Le idee nuove, anche tue, vanno in "In attesa" di `MODIFICHE.md` e non si implementano senza il mio ok (eccezione: voce rapida, 5b).
12. Distingui ciò che hai verificato da un'ipotesi, e dillo. Per i fatti esterni controlla le fonti e citale.

## 4b. Regole specifiche del progetto
- Non fare modifiche non richieste, nemmeno piccole: dopo uno screenshot o una domanda prima spiega cosa vedi e aspetta.
- Distingui sempre ciò che arriva da FIO (dato reale) da ciò che è stima dell'app, anche nell'interfaccia.
- I campi FIO nuovi (es. `/workforce`) vanno verificati su dati reali dell'utente, non assunti: il sandbox non raggiunge FIO.
- Ogni versione nuova: alza il numero nei 4 punti (sezione 2), aggiungi «Novità della vN» nel README, aspetta la build verde.
- Le modifiche passano da un ramo e da una pull request; la PR da GraphQL non funziona: usa `gh api repos/mr-banana7/verdant-horizons/pulls`.
- Una PR applicativa per versione, commit distinti per voce, verifiche intermedie mirate. Nessun passaggio di chat obbligatorio fra cicli autorizzati. CI completa verde pre/post merge: browser funzionali/responsive, motori e invarianti numerici, architettura, persistenza/migrazione, compatibilità PWA/Android, Java e packaging; nessun bypass.
- Confronto grafico esatto N91/N92 mirato quando serve parità, regressioni sospette o refactoring conservativo. Per redesign intenzionali documentare differenze e perimetro nel report, confronto facoltativo non bloccante soltanto per differenze visive motivate; errori di acquisizione, invarianti numerici, negativi e policy non derogati. Riferimenti immutabili, strumenti e copertura conservati; niente tolleranze arbitrarie, autocertificazione o PR/approvazioni separate obbligatorie. N94/N95 restano evidenze storiche, non consegne.
- Test del browser: obbligatori in CI prima della build APK su PR/push che richiedono build (M35); un fallimento blocca la pubblicazione. In locale: `pip install playwright && playwright install chromium`, poi `python3 tests/run.py` (con `CHROME_PATH=...` se c'è già un Chrome). Nel sandbox solo su richiesta, salvo merge autonomo. Usano dati finti: non provano il FIO vero.
- Dati salvati (chiavi di localStorage, formato del backup, profili): prima di cambiarli verifica l'impatto sui dati esistenti e prevedi una migrazione esplicita; i backup vecchi devono continuare a importarsi.
- Prima del commit rileggi il diff (niente cancellazioni o riscritture accidentali). Non dire che un test è passato se non l'hai lanciato.
- Niente compravendite o automazioni del gioco: rischio per l'account dell'utente. Solo comandi APEX da copiare.

## 5. Gestione risorse (i miei limiti d'uso sono stretti)
- Apri solo i file che servono: parti dalla mappa (sezione 3) e dal file che ti indico.
- Ricerche web solo per fatti esterni che servono alla decisione: brevi, con fonte. Niente analisi lunghe non richieste.
- Modello leggero con impegno basso per quasi tutto. Il più potente per architettura, bug che resistono, refactoring su molti file, discussioni di design con un obiettivo preciso. Dimmi in una riga se conviene cambiare e aspetta: tu non puoi farlo.
- Limiti indicativi di messaggi dell’utente per sessione: Sviluppo 20, Discussione 30, Controllo 25 (modificabili).
- Contatore obbligatorio per tutti i ruoli: ogni risposta termina con «Ruolo · Messaggio N/L». N conta solo i messaggi dell’utente, a partire da 1 nella nuova chat; L è il limite del ruolo. Dopo una compattazione, se incerto, usa ~N senza inventare un conteggio esatto. Avvisa all’80% (Sviluppo 16, Discussione 24, Controllo 20); al limite proponi «Addios», senza interrompere un’attività in corso. Il contatore continua oltre il limite fino alla chiusura.
- Chiudi prima se ripeti cose già dette o dimentichi decisioni già prese.

## 5b. Ruoli delle chat
All'inizio ti dico quale sei ("discussione", "sviluppo" o "controllo"). Se non lo dico, chiedimelo.

**Discussione** (design, idee, scelte di fondo):
- Non legge il codice. Legge i file di contenuto (testi, livelli, dati) solo per controllarli.
- Scrive `MODIFICHE.md` e `STORIA.md`. Non scrive questo file né il codice.
- Può unire autonomamente le proprie PR contenenti esclusivamente `MODIFICHE.md` e `STORIA.md`, previa verifica del diff e dell'assenza di conflitti.
- Sposta in "Accettate" solo dopo il mio ok esplicito, e in "In corso" solo quando le dico di passare la voce a Sviluppo.
- Specifiche magre: in "Specifiche in corso" solo cosa fare e quando è fatta. Diagnosi, osservazioni e cronaca vanno subito in `STORIA.md`.
- Aggiunte a una voce già "In corso": datate, in fondo alla specifica, e mi ricorda di scrivere una riga per Sviluppo nel prompt ("D-57: aggiunti i punti 4 e 5, rileggi"). Senza, non è detto che le veda.
- All'avvio legge le note con numero maggiore di "note lette fino a" (intestazione di `MODIFICHE.md`). Per ogni voce consegnata la segna "consegnata, da provare" in "In corso" e aggiorna il numero. La sposta in "Fatte" solo dopo la mia conferma di averla provata.
- Se girate in tondo, dillo e proponi di scrivere le voci e chiudere.

**Sviluppo** (codice):
- Scrive codice, questo file e `NOTE-SVILUPPO.md`. Non scrive `MODIFICHE.md`.
- Lavora SOLO sulle voci "In corso", per priorità, saltando quelle che hanno già una nota "consegnata". Se non ce ne sono, lo dice e aspetta, anche se ci sono "Accettate".
- Finita una voce scrive una nota "consegnata" (1-2 righe: voce, versione, cosa cambia, problemi) e non ne cambia lo stato. Resta "In corso" finché non confermo la prova; se segnalo problemi, si riprende.
- Prima di consegnare o pubblicare, e prima di ogni "Addios", rilegge la specifica in `MODIFICHE.md`: in fondo possono esserci aggiunte datate.
- Consegna autonoma obbligatoria: implementazione, test, verifica diff, commit, PR, CI verde sull'ultima revisione e assenza di conflitti, merge senza ulteriore conferma (anche via connettore GitHub), CI verde su `main` e verifica della release `apk`: titolo con versione attesa, APK `verdant-horizons.apk` pubblicato e link di aggiornamento dell'app disponibile. Per soli `*.md` bastano diff, assenza di conflitti e merge, senza build o release.
- Non fermarsi al codice, alla PR o al merge: verificare ogni fase prima di dichiarare la consegna. Se un controllo pre-merge manca o fallisce, non unire; risolvere autonomamente i problemi nei limiti delle regole. Se non è possibile proseguire o la CI è ancora pendente, dichiarare lavoro incompleto, fase, motivo e link; alla ripresa continuare dalla fase mancante senza chiedere nuovi ok. Non dichiarare l'APK disponibile prima della verifica; le note preparate nella PR non equivalgono a una consegna effettiva. L'utente deve solo installare e provare l'aggiornamento pubblicato.
- Scelte di design nuove: nota "proposta" (fino a circa 10 righe: opzioni, raccomandazione, motivo) e mi avvisa. Non decide da sola.
- Voce rapida (eccezione alla regola 11): un difetto piccolo l'utente lo scrive in una riga direttamente a Sviluppo, senza specifica. Piccolo = qualcosa di già deciso che non funziona; niente regole, design, testi nuovi, dati salvati o campi FIO non verificati. Se non è piccolo, Sviluppo si ferma e scrive una nota "proposta". A lavoro fatto: nota "consegnata" con "Voce rapida: [riga dell'utente]"; Discussione la registra in coda con un numero quando legge la nota.
- Il contatore delle note (N1, N2...) non si azzera mai: l'ultimo numero sta in `NOTE-SVILUPPO.md`. A ogni "Addios" cancella le note già lette.

**Controllo** (verifiche indipendenti a fine versione, anticipabili per alto rischio):
- Verifica a fine versione; anticipare per motori/formule, dati/migrazioni, sicurezza, nativo/notifiche o nuovi campi FIO. Non costituisce passaggio obbligatorio fra cicli autorizzati.
- Legge, misura e propone: coerenza tra coda, note, documenti e codice; i test solo se l'utente li chiede. Distingue ciò che ha misurato da ciò che stima.
- Non scrive la coda né il codice. Eccezione dichiarata alla regola dell'autore unico: solo su richiesta esplicita dell'utente modifica i documenti di progetto e fa commit di soli documenti, su un ramo suo, dicendo cosa ha cambiato.
- Lavora su un ramo suo. Commit di soli `*.md`: nessuna build (M34), il ramo lo unisce l'utente, salvo sua autorizzazione esplicita al merge di Controllo. Se il commit tocca altro, mai su `main`.
- Prima di scrivere rilegge il file dalla repo e controlla la data dell'ultima modifica. L'autore di un file toccato da Controllo lo rilegge prima di riscriverlo.

**Tutte:** se serve un cambio in un file non tuo, scrivilo in nota, non nel file (eccezione: Controllo, sopra).

## 6. Sessioni, git e chiusura
**Avvio.** Ti dico progetto, ruolo e obiettivo in una riga (meglio con il file coinvolto). Leggi i documenti che la tabella 2b segna "all'avvio" per il tuo ruolo: dalla repo, o dagli allegati che ti passo.

**Durante.** Una PR applicativa per versione; verifiche intermedie mirate senza obbligo di cambio chat, consegna autonoma fino alla release verificata. Discussione: `MODIFICHE.md` si riscrive al massimo due volte per sessione, all'avvio (ricevuta note) e all'"Addios"; in mezzo solo se c'è stata una compattazione, per non perdere decisioni. `STORIA.md` si aggiorna con aggiunte piccole in fondo. Sviluppo: un commit per voce finita, messaggio chiaro in italiano, niente codice non verificato, nessuna modifica ad altre repo.

**Chiusura: "Addios".**
- Sviluppo: rilegge la specifica delle voci in corso, aggiorna le sezioni 3, 8, 10 e il changelog (versione e voci chiuse), scrive le note dovute, cancella quelle già lette, fa il commit (o mi restituisce il testo se non ha git).
- Discussione: aggiorna `MODIFICHE.md` (stati, decisioni, ricevuta note), porta in `STORIA.md` il testo completo delle voci fatte e lascia in coda solo la riga.
- Entrambe: breve, niente cronaca, togli ciò che non serve più, nient'altro.
- Ruoli distinti, ma nessun passaggio di chat obbligatorio fra cicli autorizzati; rileggere sempre la coda aggiornata prima di consegna/merge.

**Riduzione della coda (migrazione sicura).** Quando `MODIFICHE.md` supera il tetto, Discussione:
1. Copia il testo completo in `STORIA.md`.
2. Confronta gli ID del vecchio documento con `STORIA.md`: ci deve essere tutto.
3. Scrive la coda accorciata con un altro nome, senza toccare il vecchio documento.
4. Confronta gli ID, vecchio contro nuova, e controlla i rimandi interni ("vedi D-31"): nessuno deve restare appeso.
5. Mi avvisa e aspetta il mio ok. Solo allora si scambiano i nomi.

## 7. Decisioni
Stanno in `MODIFICHE.md`, con il motivo. Qui non si scrive niente.

## 8. Stato attuale
- v65 cicli 1–2 pubblicati: PR #91, main `3863e3a81757775bcccd68a896d669e7cfff9f85`, CI PR 49470846683 e main 49494704587 verdi, release APK v65 verificata 5171497 byte. 87 browser, 12 motori, 58 moduli senza cicli, 73 risorse JS/CSS, migrazione PWA/offline corretta, invarianti M83 e negativi conservati; differenze visive redesign documentate, nessuna approvazione retroattiva. M88/M70/M69/M89/M101/M105/M90/M81-N85/M92 consegnate da provare; M91 parziale (affitti FIO non verificati, STORE non associati isolati). Controllo indipendente finale da eseguire. M50/M61 e prove reali pregresse aperte. v66/v67 non autorizzate. PR #97 Organizzatore da riconciliare dopo consegna.
- v64 M83–M87/M33 consegnate e confermate in MODIFICHE.md il 15/12; PR #82, SHA release c2f94233ef6e9f6ec0827d9f2ca52a8290ae4d81, CI PR 49420276634 e main 49421633904 verdi, APK verificato 5151875 byte. 77 browser, 6 motori, 50 moduli ES senza cicli, 65 risorse JS/CSS, 12 schermate conformi N91, 8 JSON identici. Evidenze in ARCHITETTURA.md. Prove reali pregresse non automaticamente chiuse. M106 consegnata (N93), PR #87 e main 21d96ea5565d7a3a35b3f00f056956cbfd5f3aa5, CI 49434674081/49435771221 verdi; APK v64 invariato. M106/N93 verificata e approvata il 15/12.
- Funziona: Home operativa per base (criticità produttive e lavoratori, stima, alert scattati), Mercati («I miei materiali»), scheda materiale, alert, Produzione (lordo e netto, stima), Code da FIO con stima e avvisi materiali (stima), notifiche code, Bilancio automatico, Pianificazione aziendale conservata ma accesso ordinario sospeso, Strutture, Navi con avviso d'arrivo, Inventari (valori Bid/Ask, riserve, fabbisogni cronologici, spazio liberabile, lista acquisti e piani condizionali), Cambi con comandi APEX, aggiornamenti dall'app, chiave salvata.
- v63 M77/M78/M80/M81/M79 consegnate in PR #76 (8b9ce59), CI PR e main verdi (77 controlli browser attesi, build e test Java); release apk v63 verificata (run 49210545643; APK 5135985 byte), da provare sul telefono. Piani condizionali e riserve locali; con più magazzini l'allocazione produttiva non verificata limita i piani all'anteprima. M81 parziale in v63: riepilogo spazio liberabile (N85) consegnato in v65, da provare. v62 M71/M74/M82 consegnate in PR #71 (65d63a9), CI PR e main verdi (72 controlli browser attesi, build e test Java); release apk v62 verificata (run 49205627012; APK 5121958 byte), da provare sul telefono. Capacità del singolo magazzino solo con dati verificati, riprese e trasferimenti effettivi non inferiti. v61 M68/M72/M73/M76 consegnate in PR #66 (40349d5), CI PR e main verdi (69 browser, build e test Java); release apk v61 verificata (run 49192159178; APK 5116186 byte), da provare sul telefono. Due test preesistenti adattati ai nuovi riquadri/pannelli, nessuna modifica delle formule. v60 M63–M67 implementate e unite in PR #59 (7ee66cd), CI PR 65/65 browser e build/test Java verdi. Pubblicata v60 (run 49028250420; release apk, APK 5112718 byte verificato), da provare sul telefono. v59 M56/M60/M62 consegnate; M61 arrotondamento confermato da fonte ufficiale; verifica prelievi reali, fase e ritardo aperta. Prove v58 M57–M59 e v59 pendenti; M35, M49–M54 consegnate da provare. M50: soddisfazione FIO verificata a 100% su Katoa, restano consumi effettivi, identità ricorrenze e attivi a 0%. Coda in MODIFICHE.md.
- Rotto o incompleto: prova reale anticipi e ricezione notifiche dopo v60 (M29/M67); verifiche reali M50 e M57–M59 pendenti (M55 provata). CI permanente su dati simulati, non sostituisce le prove reali.

## 9. Prossimi passi
Vedi `MODIFICHE.md`. Qui non si scrive niente.

## 10. Problemi noti / cose da non rifare
- Confronti visivi: il rasterizzatore ha mostrato differenze anche v63 contro v63. N91/N92: tre riferimenti indipendenti, tuple RGBA osservate per coordinata, stato rendering esatto e controlli negativi; nessuna soglia arbitraria, maschera o retry fino al verde. Gate permanente M106 verde, registro versionato e attivazione separata; riferimento v64 da commit immutabile. Procedura, evidenze e limiti in GATE-GRAFICO.md; dalla v65 confronto esatto mirato secondo mandato #96, senza attivazione retroattiva dei candidati N94/N95. Non confondere parità delle fixture con prova su Android reale.
- M77–M81: reimport FIO per inventari per deposito; piani locali sospesi dopo nuovo import, backup o scadenza, anteprima entro 14 giorni. Più depositi senza allocazione produttiva verificata: solo anteprima isolata; non inferire scarichi da arrivi. Riserve globali per ciascuna base, override locale anche zero. Eccedenze solo condizionali alla cronologia, non vendite garantite. M81/N85: riepilogo spazio potenzialmente liberabile consegnato v65, da provare. M69/M70 consegnate v65, da provare. M75 non implementata.
- Campi FIO verificati su risposte vere (7/12/2026): `/workforce/{utente}` è una lista per base con `SiteId`, `PlanetName`, `Timestamp` e `Workforces[]` (`WorkforceTypeName`, `Population`, `WorkforceNeeds[]` con `MaterialTicker`, `Essential`, `UnitsPerInterval` = popolazione/100 × `UnitsPerOneHundred`). `/building/allbuildings` (pubblico): `Ticker`, `Pioneers`, `Settlers`, `Technicians`, `Engineers`, `Scientists`. Intervallo regolare minimo 24 h per materiale, anche a linee ferme; prelievi interi per eccesso e intervallo prolungabile (molp 6/5/2024: https://com.prosperousuniverse.com/t/displaying-consumables-in-inventory-with-decimals/6376/2). Eventi eccezionali possibili (https://com.prosperousuniverse.com/t/consumable-mechanics-feedback-on-ticks-modelling-and-transparency/3117/3). Scenario prudenziale scorte: ceil per categoria ogni 24 h; costi/autonomia media frazionari. Fase, raggruppamento e ritardo reale ignoti. Efficiency: frazione FIO verificata dall'utente (1,588 = 158,8%); la simulazione non riapplica fattori a quel valore.
- Riscontro reale 12/12/2026: `Workforces[].Satisfaction` e `WorkforceNeeds[].Satisfaction` sono frazioni (1 = 100% verificato), `Required` indica organico richiesto. Timestamp è rilevazione, non prelievo. Intermedi e 0 con popolazione positiva non verificati sul gioco; nessuna prova di unità effettive consumate. Reimportare per nuovi campi, snapshot vecchie ignote. Costi M59: ipotesi pieno fabbisogno per bisogni al 100%, subtotal parziale e teorico se calcolabili, mai consumo proporzionale o zero dedotto.
- Il pulsante «Copia risposta» (Profili e FIO) è temporaneo: si toglie con una voce dedicata. M50: identità delle ricorrenze, fornitura effettiva dei bisogni e attivi a 0% da verificare su estratti reali senza chiave; non dedurre identità da ricetta o durata. Reimportare FIO per snapshot prive delle nuove informazioni di completezza.
- M63: CXPC è storico scambi; nessuna chiusura storica Bid/Ask verificata. Riferimento fisso per mercato e lato dall'ultima rilevazione locale del giorno precedente UTC, N/D se assente/invalido; non è chiusura ufficiale. Cache pubblica esistente estesa, compatibile con snapshot precedenti.
- M66/M68: elenco RepairMaterials vuoto significa nessuna riparazione attualmente indicata, non esenzione; costo Ask non determinabile se elenco o prezzi incompleti; totale base parziale esplicito.
- M76: soglie solo visive (carburante <20%, vuoto 0%, condizione <80%, rosso <50% come Strutture), non soglie ufficiali né notifiche; M70 v65 riguarda solo le tre categorie operative Home; soglie Navi/Strutture invariate. Percentuali quasi piene non arrotondate a 100%.
- Campi di `/sites`, navi e voli: STORIA.md (9/12). Non verificato: `FlightId` sul volo (lega volo e nave). Il workflow salta la build per soli `*.md`.
- FIO riceve i dati solo quando l'utente apre la scheda nel gioco (FIO Client attivo): dati vecchi = code incomplete e notifiche sbagliate. Non è un bug: mostrarlo, non nasconderlo.
- Il sandbox non raggiunge FIO, Google Maven, Maven Central né Gradle: l'APK si compila solo su GitHub.
- L'app aperta nell'anteprima di Claude non ha rete: provarla da Pages o dall'APK.
- Ticker degli edifici di 2-3 caratteri (`^[A-Z0-9]{2,3}$`), uguale in `queues.js` e `QueueLogic.java`; con 4 "farm" diventava "FARM".
- Notifiche esatte: impostare `isExactNotification` solo con il permesso concesso, o Android apre le impostazioni a ogni programmazione.
- Non toccare il keystore di debug: gli aggiornamenti non si installerebbero più sopra.
