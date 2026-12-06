# PROGETTO: Verdant Horizons

> Fonte di verità del progetto, valida con qualsiasi AI. Va tenuto sotto le 150 righe.
> La chat di progetto lo compila, lo aggiorna e lo pota da sola (vedi sezione 6).

## 1. Cos'è
App gestionale per Prosperous Universe, usata soprattutto da telefono Android: prezzi dei mercati (dove e a quanto vendere),
code di produzione a colpo d'occhio, notifiche quando una coda sta per finire, alert di prezzo. Non è un planner (non vuole
essere PrUn Planner). Utente unico per ora (italiano); possibile uso da parte di altri giocatori.
Repo: `mr-banana7/verdant-horizons` (pubblica, GitHub Pages attivo).

## 2. Stack e ambiente
- Linguaggio / framework: JavaScript vanilla a moduli ES, senza bundler; stile in `css/style.css`; Java per la parte nativa.
- Piattaforma di destinazione: app Android (Capacitor 9, appId `io.github.mrbanana7.verdanthorizons`) e PWA nel browser.
- Dipendenze principali: Capacitor 9 + plugin LocalNotifications, AndroidX WorkManager 2.10, esbuild (solo per i test).
- Dati: FIO REST `https://rest.fnar.net` (sola lettura). Pubblici: `/exchange/*`, `/material/allmaterials`, `/recipes/allrecipes`.
  Con chiave API: `/auth`, `/sites/u`, `/storage/u`, `/production/u`, `/user/u`.
- Compila: GitHub Actions `.github/workflows/android.yml` (Node 24, Java 21, Gradle 9.8; esegue `testDebugUnitTest`).
  Su `main` pubblica la release `apk`; link fisso: `.../releases/latest/download/verdant-horizons.apk`.
- In locale: `npm ci`, `npm run android`, poi `android/` in Android Studio; browser: `python3 -m http.server 8000`.
- Versione: da alzare insieme in `js/version.js`, `package.json`, `android/app/build.gradle` (versionCode e versionName),
  `service-worker.js` (CACHE). Se non coincidono la build si ferma. Versione attuale: **45**.
- Firma: keystore di debug fisso `android/app/verdant-debug.keystore` (serve perché gli aggiornamenti si installino sopra).

## 3. Mappa dei file (è l'indice: leggi questa prima di aprire altri file)
- `index.html`: markup di tutte le viste (nessuno script o stile inline). Viste: Home, Mercati, Materiale, Produzione, Code, Altro, Bilancio, Profili, Notifiche, Cambi.
- `js/main.js`: avvio e collegamento dei moduli. `js/state.js`: bus eventi `on`/`emit`. `js/nav.js`: navigazione tra viste.
- `js/store.js`: dati dell'utente in localStorage (profili, planner, chiavi). `js/util.js`: utilità comuni. `js/api.js`: download dati pubblici FIO.
- `js/markets.js`: lista materiali, scheda materiale, preferiti, Home (preferiti). `js/history.js`: storico e grafici CXPC.
- `js/production.js`: ricette e margine teorico all'ora (input Ask, output Bid).
- `js/queues.js`: code reali da FIO, `scheduleLine`, `simulateLine` (stima tra una lettura FIO e l'altra), notifiche code.
- `js/planner.js`: simulazione manuale di scorte e code (da rimuovere, vedi MODIFICHE M5).
- `js/balance.js`: Bilancio di scenario e riepilogo azienda in Home. `js/profiles.js`: profili aziendali.
- `js/fio.js`: collegamento FIO, import azienda, chiave (in memoria nel browser, nel Keystore nell'app).
- `js/notify.js` + `js/notifyView.js`: impostazioni notifiche e anticipi; `js/alerts.js`: alert di prezzo; `js/background.js`: ponte verso il controllo ad app chiusa.
- `js/fx.js`: cambi tra valute, tassi inseriti a mano. `js/updates.js`: controllo aggiornamenti da GitHub. `js/version.js`: numero versione.
- `service-worker.js`: cache offline (solo browser). `scripts/build-www.mjs`: prepara i file per Capacitor.
- `android/app/src/main/java/.../`: `MainActivity` (registra il plugin), `VerdantNativePlugin` (ponte JS-Java), `SecureKeyStore`
  (chiave FIO cifrata AES-256-GCM nel Keystore), `BackgroundCheckWorker` (WorkManager: code e prezzi ad app chiusa),
  `QueueLogic` e `PriceLogic` (logica pura, con test JUnit in `android/app/src/test/`).
- `android/app/src/main/res/xml/`: regole che escludono la chiave cifrata dai backup.
- `README.md`: descrizione per gli utenti, con le novità di ogni versione.

## 4. Regole di lavoro (valgono sempre)
1. Rispondi in italiano, in modo breve e diretto, senza preamboli né riassunti di quello che ho appena detto. Tono schietto, un po' ironico.
2. Modifica solo ciò che ti chiedo. Non riscrivere file interi se basta cambiare una funzione.
3. Mostra solo le parti cambiate, con nome del file e posizione. Il file completo solo se lo chiedo.
4. Non aggiungere librerie o dipendenze nuove senza chiedermelo.
5. Prima di un refactoring grosso o di un cambio di struttura, proponilo in 3-4 righe e aspetta il mio ok.
6. Rispetta lo stile del codice esistente. Non "migliorare" cose che non ho chiesto.
7. Se una mia idea ha un problema, dimmelo chiaramente prima di scrivere il codice, anche se vai contro di me.
8. Se ti manca un'informazione, fai una domanda sola e precisa.
9. Non inventare nomi di funzioni, file o API: se non li hai visti o non sei sicuro, dillo.
10. Se un bug non si risolve dopo 3 tentativi, fermati: spiega cosa hai provato e cosa non quadra, e suggerisci cosa cambiare (modello, approccio o dati).
11. Lavora solo sulle voci "Accettate" di `MODIFICHE.md`. Le idee nuove (anche tue) le aggiungi in "In attesa" e non le implementi senza il mio ok.
12. Non fare modifiche a me non richieste, nemmeno piccole, nemmeno "per aiutare": prima spiega cosa vedi e aspetta (è già successo).
13. Distingui sempre ciò che arriva da FIO (dato reale) da ciò che è stima dell'app, e dillo nell'interfaccia.

## 5. Gestione risorse (i miei limiti d'uso sono stretti)
- Apri solo i file che servono al compito: parti dalla mappa (sezione 3) e dal file che ti indico.
- Niente ricerche web o analisi lunghe se non le chiedo.
- Il modello leggero con impegno basso va bene per quasi tutto. Il modello più potente con impegno alto serve solo per: architettura iniziale, bug che resistono, refactoring su molti file. Prima di un compito, dimmi in una riga se conviene cambiare e aspetta che lo faccia io: tu non puoi cambiarlo da sola.
- Se la chat supera circa 25 messaggi, avvisami e proponi di chiuderla con "Addios".

## 5b. Ruoli delle chat
Uso due tipi di chat. All'inizio ti dico quale sei ("discussione" o "sviluppo"). Se non lo dico, chiedimelo.

**Discussione** (design, idee, scelte di fondo):
- Non leggere il codice: ti bastano questo file e `MODIFICHE.md`.
- Scrivi solo in "In attesa" di `MODIFICHE.md` e nella sezione 7 (Decisioni, con il motivo). Non toccare il codice.
- Aiutami ad arrivare a decisioni chiare. Se giriamo in tondo, dillo e proponi di scrivere le voci e chiudere.
- Qui ha senso il modello più potente, ma solo con un obiettivo preciso. Per chiacchiere leggere basta quello leggero.

**Sviluppo** (codice):
- Lavora sulle voci "In corso" e "Accettate" di `MODIFICHE.md`, in ordine di priorità.
- Scrivi il codice e sposta di stato le voci. Non aggiungere decisioni di design nuove: se serve una scelta di fondo, mettila in "In attesa" e avvisami.
- Modello leggero come default. Il più potente solo per bug che resistono o refactoring grossi.

**Per entrambe:** non lavorare in parallelo sugli stessi punti del file. Ognuna chiude con "Addios".

## 6. Sessioni, git e chiusura
**Avvio.** Ti dico progetto e obiettivo in una riga (meglio se con il nome del file coinvolto).
- Se hai accesso a git: collega la repo, leggi questo file e poi `MODIFICHE.md` per sapere cosa c'è da fare. Non servono allegati.
- Se non hai accesso a git: ti allego questo file, `MODIFICHE.md` e i file del compito.
- Se non ti dico altro, parti dalla prima voce "In corso" o, in mancanza, dalla prima "Accettata".

**Durante.** Un commit per compito finito, con messaggio chiaro in italiano. Niente commit di codice che non hai verificato (se puoi verificarlo) e niente modifiche ad altre repo.
Le modifiche passano da un ramo e da una pull request (la PR da GraphQL non funziona: usa `gh api repos/mr-banana7/verdant-horizons/pulls`).
Ogni versione nuova: alza il numero nei 4 punti della sezione 2, aggiorna il README (novità), aspetta che la build su GitHub sia verde.

**Chiusura: parola d'ordine "Addios".** Quando la scrivo:
1. Aggiorna solo le sezioni cambiate tra 3, 7, 8, 10 e le voci toccate in `MODIFICHE.md` (spostale di stato, non riscriverle). Sii breve, niente cronaca: solo fatti, decisioni con motivo e stato.
2. Togli ciò che non serve più (cose risolte, passaggi superati).
3. Se hai accesso a git, salva il file e fai il commit. Altrimenti restituiscimi solo le sezioni modificate da incollare io.
4. Non aggiungere altro.

**Manutenzione.** Tetto 150 righe. Se lo superi, sposta le decisioni vecchie e già consolidate in `STORIA.md` (nella repo). Non leggere `STORIA.md` se non te lo chiedo.

## 7. Decisioni prese (e perché)
Scrivi sempre il motivo: è la parte che si perde tra una chat e l'altra.
- 2026-11: gestionale e non planner, perché serve una vista rapida dall'account, non pianificare espansioni (c'è PrUn Planner).
- 2026-11: app Android nativa e non solo PWA, perché servono notifiche affidabili ad app chiusa.
- 2026-12: chiave FIO cifrata nel Keystore solo nell'app (nel browser solo in memoria), perché incollarla a ogni aggiornamento era scomodo.
- 2026-12: controllo ad app chiusa con WorkManager, frequenza scelta dall'utente (min 15 min, limite di Android); anticipi multipli per le code (da 2 giorni a 0).
- 2026-12: le code vanno avanti da sole tra una lettura FIO e l'altra (stima in corsivo, dati FIO con barra piena), perché FIO si aggiorna solo quando l'utente apre la scheda nel gioco. L'aggiornamento FIO resta manuale, base per base.
- 2026-12: niente compravendite dall'app, solo il comando APEX da copiare, perché FIO è in sola lettura e automatizzare il gioco rischia l'account.
- 2026-12: niente stima automatica dei cambi, perché FIO non li fornisce e non sono verificabili; tassi a mano, con il comando APEX (`FX`, `FXP coppia`) accanto alle caselle.
- 2026-12: Home per base (code + scorte lavoratori); Mercati con «I miei materiali» al posto della lista lunga; margine lordo e netto (netto = meno consumo lavoratori, esclusi carburante e riparazioni, scritto); simulazione manuale tolta, avvisi di materiali mancanti nelle code.
- 2026-12: le modifiche si raccolgono in `MODIFICHE.md` e si fanno a gruppi, perché l'utente vuole meno aggiornamenti; il raggruppamento in 2 versioni è una proposta da confermare (vedi "Regole" di `MODIFICHE.md`).

## 8. Stato attuale
- Funziona: Mercati, scheda materiale, alert, Produzione (margine lordo), Code reali da FIO con stima e conteggio ordini visti da FIO, notifiche code, aggiornamenti dall'app, chiave salvata (vista sul telefono).
- In lavorazione: nulla (vedi `MODIFICHE.md`). Le voci M1-M6 sono accettate e pronte.
- Rotto o incompleto: riepilogo «In coda: … finisce» sbaglia l'orario (usa anche gli ordini in corso); controllo ad app chiusa mai verificato su telefono con dati reali; Bilancio e Cambi manuali e faticosi; test Playwright fuori dalla repo (vedi M9).

## 9. Prossimi passi
Vedi `MODIFICHE.md`: è lì l'elenco di cosa fare, con lo stato di ogni voce. Qui non si scrive niente.

## 10. Problemi noti / cose da non rifare
- FIO riceve i dati solo quando l'utente apre la scheda nel gioco (FIO Client attivo): dati vecchi = code incomplete e notifiche sbagliate. Non è un bug dell'app: mostrarlo, non nasconderlo.
- Il sandbox di sviluppo non raggiunge FIO, Google Maven, Maven Central né Gradle: i nomi dei campi FIO nuovi (es. `/workforce`) vanno verificati su dati reali dell'utente, non assunti.
- L'app aperta nell'anteprima di Claude non ha rete: provarla da Pages o dall'APK.
- Ticker degli edifici: 2-3 caratteri (`^[A-Z0-9]{2,3}$`), identico in `queues.js` e `QueueLogic.java`; con 4 "farm" veniva letto come "FARM".
- Notifiche esatte: impostare `isExactNotification` solo se il permesso è concesso, altrimenti Android apre le impostazioni a ogni programmazione.
- Non toccare il keystore di debug: cambiandolo gli aggiornamenti non si installano più sopra.
- Non fare modifiche non richieste dopo uno screenshot dell'utente: prima spiegare cosa si vede.
