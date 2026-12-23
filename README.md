# Verdant Horizons · APEX Edition

Strumento non ufficiale per **Prosperous Universe**: quotazioni dei mercati, ricette, code di produzione reali da FIO e
bilancio di scenario, con i dati pubblici di [FIO](https://doc.fnar.net/). È una PWA statica: niente server, niente
build e nessun dato inviato altrove. Profili e scenari restano nel browser.

## Sezioni

Barra in basso con cinque schede; in alto, titolo, azienda o Exchange e aggiornamento contestuale secondo la vista.

| Scheda | Cosa fa |
| --- | --- |
| **Home** | Azienda attiva, criticità operative per base e alert di prezzo scattati; anticipi configurabili separatamente |
| **Mercati** | Preferiti e «I miei materiali» in due colonne (produzione, consumi e lavoratori FIO), Bid/Ask con variazioni rispetto all'ultima rilevazione locale del giorno precedente UTC; gli altri con la ricerca |
| **Scheda materiale** | Si apre toccando qualsiasi codice: prezzi in tutti gli Exchange (ordinati in una valuta se imposti i cambi), ordini 5+5, storico e grafici CXPC, ricette che lo producono/usano, comandi APEX da copiare, ☆ preferito |
| **Produzione** | Tutte le ricette FIO in righe compatte con il margine all'ora (input all'Ask, output al Bid) |
| **Code** | Code reali da FIO, filtro base, disponibilità e completamento stimati, avvisi quando un materiale sta per finire |
| **Altro** | Bilancio automatico FIO, Inventari, Profili e collegamento FIO, Strutture, Navi, Preferenze Home, Notifiche, Cambi, Aggiorna app |

## App Android (APK)

Il progetto Android (Capacitor 9) è nella cartella `android/`. Lo compila GitHub a ogni push su `main`:

1. Carica tutto nel repo (branch `main`).
2. Attendi qualche minuto che finisca **Actions › APK Android**.
3. Dal telefono scarica l'APK dal link fisso, senza login:
   **https://github.com/mr-banana7/verdant-horizons/releases/latest/download/verdant-horizons.apk**
   (è anche in *Releases* nell'app GitHub). In alternativa, in Actions › ultima esecuzione › **Artifacts**.
4. Apri il file e consenti l'installazione da quella fonte quando Android lo chiede.

Le versioni successive si installano sopra la precedente senza perdere i dati, perché l'APK è sempre firmato con la
stessa chiave (`android/app/verdant-debug.keystore`). È una chiave di debug: va bene per uso personale, ma per il Play
Store serve una chiave di rilascio privata, da non mettere nel repo.

Nell'app le notifiche delle code sono native: arrivano anche ad app chiusa. Per avere l'orario esatto, in
Altro › Notifiche premi «Consenti orari precisi». Gli alert di prezzo vengono controllati mentre l'app è aperta.

Per compilare in locale servono Node 24, JDK 21 e Android Studio: `npm ci`, `npm run android`, poi apri `android/`
in Android Studio.

## Usarla nel browser

Pubblicata su GitHub Pages (o qualsiasi hosting HTTPS) si installa come app dal browser del telefono.

In locale serve un piccolo server, perché i moduli JavaScript non funzionano aprendo il file con doppio clic:

```sh
python3 -m http.server 8000
# poi apri http://localhost:8000
```

### GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / root*. Dopo ogni modifica, alza `CACHE` in `service-worker.js`
così i telefoni scaricano la versione nuova; nell'app c'è anche il pulsante **Aggiorna app** nel menu.

## Struttura

- `index.html`, `css/style.css` (14 fogli tematici importati nell'ordine originale): interfaccia.
- `js/main.js`, `state.js`, `nav.js`: avvio, stato condiviso e navigazione.
- `api.js`, `fio-*.js`, `recipe-data.js`, `market-cache.js`: accesso FIO, normalizzazione e cache.
- `store.js`, `storage-*.js`, `inventory-schema.js`: persistenza e backup compatibili.
- `production-events.js`, `stock-forecast.js`, `workforce-domain.js`, `ledger.js`, `recipe-economics.js`, `inventory.js`: motori di calcolo.
- `queues.js`, `production.js` e moduli dedicati a schede, modello vista e notifiche; altre viste in `js/`.
- `service-worker.js`, `android/`, `scripts/build-www.mjs`: PWA e pacchetto Android.
- `tests/`: 77 controlli browser storici, test motori Node, compatibilità, confronto visuale e packaging.

I flussi e i contratti sono documentati in [ARCHITETTURA.md](ARCHITETTURA.md); baseline in [BASELINE-M83.md](BASELINE-M83.md).

## Privacy e chiave FIO

- Nel browser la chiave API FIO resta solo in memoria per la sessione: non finisce in `localStorage`, nei backup, negli
  URL o nel DOM, e viene inviata unicamente a `https://rest.fnar.net` nell'header `Authorization`.
- Nell'app Android, con «Ricorda la chiave su questo telefono», la chiave è cifrata con AES-256-GCM tramite
  l'Android Keystore (`SecureKeyStore.java`): la chiave di cifratura non esce dal telefono e il dato cifrato è escluso dal
  backup. «Scollega» la cancella. Serve al controllo in background delle code.
- Si usano solo richieste `GET`: l'app non modifica nulla nel gioco.
- I backup importati vengono validati campo per campo prima di essere usati.

## Novità della v66 (candidato)

Correzioni M107–M115: conservazione dati FIO, refresh Produzione, diagnostica ordini, carico spedizioni, completezza scorte, timestamp e revisioni, leggibilità consumi lavoratori. Ripristino delle esportazioni Android tramite selettore di file nativo. Candidato in verifica, non ancora pubblicato.

## Novità della v65

- **M88/M70/M69/M89:** intestazioni contestuali e responsive, Home operativa con tre anticipi indipendenti, Code con eventi e carenze condivisi.
- **M101/M105:** menu Altro raggruppato; accesso ordinario alla pianificazione manuale sospeso, dati e scenari conservati.
- **M91/M90:** inventari per base e stiva, depositi non associati separati; quattro schede Inventario, Fabbisogni, Riserve e Trasferimenti. Affitti non classificati senza prova reale FIO.
- **M81/N85/M92:** spazio potenzialmente liberabile, lista acquisti condizionale con orizzonti distinti e ripartizione intera del carico tra navi; nessun trasferimento automatico.
- Workflow semplificato (PR #96): controlli obbligatori preservati, confronti visivi mirati; evidenze N94/N95 storiche. Verifiche FIO/Android reali pregresse restano aperte.

## Novità della v64

- **M83–M87/M33:** refactoring tecnico conservativo: baseline v63, motori produttivi/previsionali/economici, servizi FIO e cache, separazione UI/CSS, suite per dominio e documentazione dei flussi. Nessuna modifica funzionale; dati e firma invariati. Pubblicata il 15/12/2026 (PR #82, CI PR/main verdi): 77 controlli browser, 6 test dei motori, parità visiva calibrata N91/N92, build e test Java. Ciclo tecnico confermato in MODIFICHE.md; verifiche reali pregresse restano aperte.

## Novità della v63

Limiti: piani su più depositi senza allocazione produttiva verificata limitati all'anteprima; manca ancora il riepilogo esplicito dello spazio potenzialmente liberabile (M81).

- **M77:** Magazzini in Altro, inventari per base/magazzino, peso/volume FIO, ricerca e ordinamento.
- **M78:** piani locali di carico/scarico parziale, anteprima capacità condizionale; sospesi dopo nuovo import o orario trascorso, nessuna azione in gioco.
- **M80/M81:** riserve per azienda/base, fabbisogno temporale ed eccedenze potenziali sugli eventi M71, orizzonte iniziale 7 giorni; dati incompleti non autorizzano eccedenze certe.
- **M79:** valore indicativo Bid, riacquisto Ask, ripartizione scorte per destinazione in unità; valore separato dal margine produttivo.

## Novità della v62

- **M71:** previsione condivisa dagli eventi produttivi, scenario programmato e vincolato alle scorte, rischi di carenza e capacità peso/volume quando verificabili. Prelievi prudenziali, riprese e scarichi non inventati; dati mancanti espliciti.
- **M74:** margine medio giornaliero a regime, previsione delle prossime 24 h e valore residuo delle code finite separati; input già impegnati distinti dai costi futuri, costi lavoratori per base.
- **M82:** riquadri Strutture compatti per elenchi FIO validamente vuoti, nota comune; dati mancanti e riparabili restano dettagliati.

## Novità della v61

- **M68:** Strutture in riquadri a due colonne con barra della condizione, materiali e totale Ask per edificio/base; dati mancanti e subtotali parziali espliciti.
- **M72:** ricetta compatta, margini per ciclo/ora/giorno/unità, prezzi e totali input/output, ordine ipotetico e ipotesi espandibili. Formule e Bilancio invariati.
- **M73:** Code con numero edifici, riquadri delle scadenze, countdown con giorni/ore/minuti e aggiornamento FIO in alto. Motore eventi e notifiche invariati.
- **M76:** schede nave con rotta, condizione, stato, tappe tradotte, carico/carburante in griglia e aggiornamento FIO. Percentuali quasi piene distinte dal 100%; soglie solo visive.

## Novità della v60

- **M63:** I miei materiali in due colonne, variazioni separate Bid/Ask rispetto all'ultima rilevazione locale del giorno precedente UTC. N/D se manca un riferimento valido. Lo [storico CXPC FIO](https://doc.fnar.net/) non fornisce chiusure Bid/Ask distinte verificate.
- **M64:** filtro per base in Code, Disponibilità e Completamento uniti se coincidono alla precisione del minuto; stime e notifiche conservate.
- **M65:** selettori aziendali senza opzione fittizia, anche con una sola azienda. Eventuali vecchi scenari locali accessibili separatamente.
- **M66:** Strutture filtrabili per base, riparabili prima, poi produttivi e abitativi, CM ultimo salvo riparazione indicata; materiali e totale Ask, N/D se incompleto.
- **M67:** quattro anticipi predefiniti (1 giorno, 2 ore, 1 ora, al momento), precedenti anticipi conservati come personalizzati; navi e background invariati.

## Novità della v59

- **M56:** Home e Code mostrano prima disponibilità di un edificio e fine coda finita, unite quando coincidono; ricorrenti e dati ignoti segnalati.
- **M60:** in Produzione rendimento giornaliero a regime, margine per unità (output singolo), quantità, durata e margini dell'ordine ipotetico con multiplo intero della ricetta.
- **M61:** il [manuale](https://handbook.apex.prosperousuniverse.com/wiki/efficiency-factors/) e lo [sviluppatore](https://com.prosperousuniverse.com/t/displaying-consumables-in-inventory-with-decimals/6376/2) confermano prelievi interi arrotondati per eccesso con intervallo regolare prolungabile; [eventi eccezionali](https://com.prosperousuniverse.com/t/consumable-mechanics-feedback-on-ticks-modelling-and-transparency/3117/3) possibili. Rischio scorte: scenario prudenziale con arrotondamento per categoria ogni 24 h; costi e autonomia teorica restano frazionari. Fase, raggruppamento e ritardo esatto da verificare su scorte reali.
- **M62:** Bilancio automatico da FIO separato dalla Pianificazione aziendale manuale in Altro; con una base niente totale duplicato, con più basi totale presente. Dati degli scenari invariati.

## Novità della v58

- **M57:** Situazione FIO mostra la soddisfazione rilevata per base, categoria e bisogno e il timestamp della rilevazione; dati mancanti o invalidi non equivalgono a zero.
- **M58:** in Home e Produzione, avvisi separati per bisogno non pienamente soddisfatto e rischio stimato dalle sole scorte locali; il modello dei prelievi resta invariato.
- **M59:** Produzione e Bilancio stimano i costi all'Ask assumendo il fabbisogno pieno solo per bisogni rilevati al 100%. Negli altri casi mostrano riferimento teorico e subtotale parziale se calcolabili, senza inventare consumi o netto. Simulazione ed efficienza FIO invariate.
- Dopo l'aggiornamento reimportare l'azienda da FIO: le vecchie snapshot non contengono i nuovi campi.

## Novità della v57
- **M35:** test browser permanenti in CI prima della build, con regressioni economiche v56 e controlli v57.
- **M49–M50:** motore condiviso tra Code, Bilancio e avvisi scorte; diagnostica della linea di produzione completa, ricorrenze non verificate esplicitamente incerte; attivi a efficienza zero non considerati completati. M50: verifica sui dati FIO reali ancora aperta.
- **M51–M52:** risposta FIO invalida o incompleta distinta da zero verificato, fabbisogni e autonomia non determinabili se mancano dati.
- **M53–M54:** ordinamento aggiornato senza chiudere ricetta/dettagli; orizzonti di previsione e ipotesi dichiarati nel Bilancio.
- **UI Produzione:** spunte native e griglia mobile di due colonne, con legenda e dettaglio conservati.

## Novità della v56
- **Produzione (M41, M25, M43–M45):** situazione FIO separata dalla simulazione, bisogni pertinenti e preferenze ipotetiche indipendenti; soddisfazione stimata con formule comunitarie dichiarate, efficienza FIO ponderata per edifici, zero distinto dal dato mancante.
- **Bilancio (M42, M43, M46, M47):** esclude completamenti passati, proietta code ricorrenti e parallele senza ripetere ordini una tantum, indica parzialità e costi teorici; nessuna influenza delle spunte della simulazione.
- **Consumi (M48):** prelievi a lotti ogni 24 h, fase ignota per materiale; autonomia teorica e carenze possibili stimate anche a linee ferme.

## Novità della v55
- **Produzione (M25):** una sola selezione dei bisogni nella ricetta, con pallini colorati e legenda dei tipi di lavoratori; dettaglio dei costi e preferenze salvate invariati.

## Novità della v54
- **Produzione (M25):** dettaglio dei bisogni per tipo di lavoratore, quantità per ciclo e costo imputato al Netto; distinzione fra beni esclusi, non pertinenti e dati mancanti.
- **Bilancio (M7):** separatore delle migliaia uniforme e periodo non ricorrente esplicitamente stimato se FIO non indica la ricorrenza.
- **Navi (M28):** correzione della precisione della capacità FF; le capacità realmente frazionarie restano arrotondate per difetto.

## Novità della v53
- **Produzione (M25):** bisogni dei lavoratori selezionabili nella ricetta aperta, con aggiornamento immediato del Netto e segnalazione dei prezzi o consumi mancanti.
- **Bilancio (M7):** riepilogo automatico a righe, bisogni dei lavoratori conteggiati, costo e Netto non disponibili se i dati sono incompleti; dettaglio di `Recurring` per linea.
- **Navi (M28):** peso, volume, SF e FF in quattro barre con dati delle stive FIO, elenco carico espandibile e data del dato. Re-importare l'azienda da FIO.

## Novità della v52
- **Bilancio automatico (M7):** in cima a Bilancio, per base e totale, ricavi, materiali, lavoratori e netto al giorno, dalle code reali di FIO (stima). Esclusi carburante, viaggi, riparazioni e commissioni. Lo scenario manuale non cambia.

## Novità della v51
- **Home e Code (M36):** la fine delle scorte dei lavoratori e degli avvisi ha la data (da 5 giorni in poi) e «fra N g H h».
- **Produzione (M39, M25):** l'efficienza di FIO è il valore di partenza (campo vuoto; un valore scritto a mano vince). Il Netto dice quali bisogni conta.
- **Code (M24):** la dicitura sul consumo dei lavoratori compare solo per i loro materiali.
- **Navi (M37):** danno delle tappe in percentuale.
- **Diagnostica (M38):** si possono copiare anche i magazzini (`/storage`).
- **Mercati (M40):** righe dei materiali più piccole.
- **Strutture (M27):** dice perché mancano i materiali di riparazione.

## Novità della v50
- **Code (M24):** gli avvisi di materiale mancante tengono conto del consumo dei lavoratori (stima, intervallo = 1 giorno).
- **Produzione (M25):** spunte per scegliere quali bisogni dei lavoratori contare nel Netto (di partenza gli essenziali).
- **Notifiche (M29):** anticipo scritto a mano (minuti o ore), oltre ai preimpostati.
- **Strutture (M27):** in Altro, condizione, età e materiali di riparazione di ogni edificio, per base.
- **Navi (M28):** in Altro, condizione, posizione e volo in corso; avviso prima dell'arrivo. Carico e carburante non ancora.
- **Workflow (M34):** i commit di soli `*.md` non rifanno la build.

## Novità della v49
- **Produzione (M26):** l'elenco delle ricette non si mostra più da solo. Si vede cercando un materiale o scegliendo un edificio, oppure con il tasto «Mostra elenco completo» (poi «Nascondi elenco»).
- **Diagnostica estesa (M32, temporanea):** in Profili e FIO il pulsante «Copia risposta» ora permette di scegliere tra lavoratori, basi (`/sites`), navi e voli. Copia solo la risposta grezza di FIO, mai la chiave, senza interpretare nessun campo.

## Novità della v48

- **M5 · Home per base:** un blocco per ogni base con le code in scadenza e le prime scorte dei lavoratori a finire.
  Scorte e consumo sono dati FIO (`/workforce`); l'ora in cui finiscono è una stima, perché conta solo i lavoratori e
  prende l'intervallo di consumo come un giorno. Se FIO non ha il dato, c'è scritto «non disponibile»: niente numeri
  inventati. Mercati «I miei materiali» include ora anche i materiali che usano i lavoratori.
- **M6 · Produzione, lordo e netto:** ogni ricetta mostra il margine lordo e, affiancato, quello netto dei lavoratori
  (stima): i beni essenziali che i lavoratori dell'edificio usano durante il ciclo, ai prezzi Ask. Esclusi carburante,
  viaggi e riparazioni. L'efficienza che FIO riporta per le tue linee è mostrata ma non applicata finché non ne
  verifichiamo la scala; resta valido il campo «Efficienza» a mano.

## Novità della v47

- **Diagnostica FIO:** in Profili e FIO, sotto «Diagnostica», il pulsante «Copia risposta /workforce» legge i dati dei
  lavoratori e li copia (primo elemento se è una lista), così si controllano i campi veri prima di usarli. Sola lettura,
  non salva niente. Nessun altro cambiamento: M5 e M6 arriveranno dopo.

## Novità della v46

- **M1 · «finisce» corretto:** nel riepilogo di una linea l'orario «In coda … finisce» conta solo gli ordini in coda,
  non quelli già in corso.
- **M2 · Mercati «I miei materiali»:** al posto della lista che si fermava a 80, i preferiti e i materiali prodotti e
  consumati dalle tue code FIO; tutti gli altri con la ricerca. Senza FIO collegato restano preferiti e ricerca.
  I materiali dati ai lavoratori arriveranno con M5.
- **M3 · Via la simulazione manuale:** tolto il Planner (scorte e ordini a mano) e il pulsante «Copia ricette dal
  Planner» di Bilancio: lo scenario si compila solo a mano. In Code, ogni linea avvisa (stima) quando un materiale
  finisce prima che un ordine possa partire, partendo dalle scorte FIO e senza il consumo dei lavoratori.
  I backup nuovi non contengono più scorte e ordini manuali; quelli vecchi si importano ancora (quei dati sono ignorati).
- **M4 · Cambi:** i comandi APEX `FX` e `FXP <altra valuta>/<base>` da copiare, nel verso del tasso da inserire.

## Novità della v45

- **Code che vanno avanti da sole (stima):** tra una lettura FIO e l'altra l'app fa proseguire le code: gli ordini
  finiti vengono dati per terminati, quelli in coda partono a turno, i ricorrenti ricominciano. Quello che arriva da FIO
  ha la barra piena; la stima è in corsivo con la barra a righe. Ordini aggiunti nel gioco dopo l'ultima lettura FIO
  restano invisibili finché FIO non li vede.
- **Quando FIO ha visto ogni edificio e con quanti ordini:** dal campo `Timestamp` di `/production`, arancione oltre 6 h.
  Se FIO manda ordini che l'app non riesce a leggere, lo dice («⚠ 1 ordine di FIO non leggibile»).
- Ordini ordinati per fine dentro ogni edificio.

## Novità della v44

- **Ordini in coda visibili:** in Code ogni linea elenca anche gli ordini in attesa, uno per riga, con l'orario stimato di
  partenza e di fine (fino a 8, poi «e altri N»). Prima si vedeva solo quanti erano.

## Novità della v43

- **Chiave FIO ricordata (solo app):** dopo il primo collegamento non va più incollata; «Aggiorna da FIO» la usa da sola.
- **Controllo ad app chiusa (solo app):** in Altro › Notifiche scegli ogni quanto controllare (15 min, 30 min, 1 h, 2 h,
  6 h o mai). Un lavoro di WorkManager (`BackgroundCheckWorker.java`) scarica le code da FIO e i prezzi degli alert e
  manda la notifica anche se non apri l'app. Android non garantisce l'orario esatto: col risparmio energetico il
  controllo può slittare, per questo le notifiche delle code restano anche programmate in anticipo.
- **Più anticipi per le code:** 2 giorni, 1 giorno, 2 h, 1 h, 30 min, 15 min o allo scadere, anche insieme.
- La logica del worker (code e prezzi) ha test JUnit eseguiti dalla build (`testDebugUnitTest`), sugli stessi casi dei test JS.

## Novità della v42

- Barra superiore compatta e fissa: sezione, Exchange e ↻ su una riga, età dei prezzi sotto.
- **Corretto:** nell'app Android l'intestazione finiva sotto la barra di stato (ora, batteria). Ora la barra lascia lo
  spazio indicato da Android (`env(safe-area-inset-top)`).
- **Corretto:** sotto il contenuto lo sfondo ripartiva con una fascia più chiara.
- Nome e versione dell'app spostati in Altro.
- **Aggiornamenti dall'app Android:** all'avvio e al ritorno nell'app (al massimo una volta all'ora) l'app controlla l'ultima release su GitHub; se è
  più recente compare «Scarica e installa» in Home. In Altro, «Controlla aggiornamenti» verifica subito. Android chiede sempre di
  confermare l'installazione. Il numero di versione sta in `js/version.js`, deve coincidere con `package.json` (la build
  si ferma se non è così) e va alzato insieme a `versionCode` in `android/app/build.gradle`.

## Novità della v41

- **Corretto:** il pulsante «Aggiorna» poteva restare bloccato per sempre se una richiesta a FIO non rispondeva (rete
  debole, FIO lento), anche solo quella secondaria dei nomi delle stazioni. Ora ogni richiesta ha un tempo massimo
  (30 s i prezzi, 10 s gli elenchi dei nomi, 45 s le ricette) e durante il download il pulsante diventa «✕ Annulla».

## Novità della v40

- **Notifiche delle code:** avviso quando una linea sta per restare senza lavoro, con anticipo regolabile (Altro ›
  Notifiche). Nell'app Android sono notifiche di sistema programmate (plugin LocalNotifications); nel browser
  funzionano solo ad app aperta.
- **Alert di prezzo** dalla scheda del materiale («Bid sale a ≥», «Ask scende a ≤» sull'Exchange selezionato), controllati
  a ogni download; quelli scattati compaiono in Home e possono essere riattivati.
- Con l'app aperta i prezzi si aggiornano da soli ogni 5 minuti circa.
- Progetto Android e workflow GitHub Actions che produce l'APK.

## Novità della v39 (nuova interfaccia)

- Navigazione a schede in basso; l'app si apre sulla Home.
- Mercati diventa una lista toccabile; Analisi e ADV confluiscono nella **scheda materiale**.
- **Dove vendere:** con i tassi impostati in Cambi gli Exchange vengono ordinati per Bid convertito e il prezzo migliore
  è evidenziato. Senza tassi l'app non indica un «migliore», perché le valute non sono confrontabili.
- Variazione dei prezzi rispetto al download precedente (▲▼).
- Preferiti con ☆ dalla scheda: legati al profilo attivo, o al dispositivo se non c'è un profilo.
- Comandi APEX della scheda (`CXOB`, `CXPO`, `CXPC`, `CXM`, `MAT`) copiabili con un tocco.
- Spiegazioni lunghe richiuse in «ⓘ»; simulazione del Planner richiusa quando ci sono le code FIO.

## Novità della v38

- **Exchange sempre in alto:** scelta del mercato, «Aggiorna» ed età dei prezzi sono visibili in ogni sezione.
- **Prezzi e ricette ricordati:** all'apertura compaiono subito gli ultimi scaricati, con la loro età; se sono più vecchi di
  5 minuti l'app li riscarica da sola. Se FIO non risponde restano quelli salvati, segnalati come tali.
- **Code reali da FIO (Planner · Code e Home):** l'import dell'azienda legge anche code e magazzino. Per ogni linea
  mostra gli ordini in corso con l'orario di fine reale, la coda e quando un edificio resta senza lavoro; in Home ci sono
  le prossime scadenze.
- **«Usa scorte e code FIO nel Planner»:** carica nel Planner il magazzino della base e gli ordini, con il tempo
  residuo vero di quelli in corso, per simulare blocchi e ritardi.
- **Profili rinominabili:** cambiando il nome di un profilo aperto, scorte, code e scenari del Bilancio lo seguono.
  Per un'azienda nuova c'è «Nuovo profilo».
- Campi FIO usati: `/production/{user}` (`Orders`, `StartedEpochMs`, `CompletionEpochMs`, `DurationMs`, `Recurring`,
  `IsHalted`) e `/storage/{user}` (`Type` = `STORE`, `StorageItems`).

## Novità della v37 (pulizia)

- Codice diviso in moduli al posto di un unico `index.html` da 127 KB con 36 versioni di patch sovrapposte.
- **Corretto:** un ripristino di backup *annullato* sostituiva comunque le code del Planner di tutte le aziende.
- **Corretto:** un file di backup manipolato poteva iniettare HTML/JavaScript nella sezione Bilancio.
- **Corretto:** in Bilancio gli stili dei riquadri e della tabella non venivano applicati, e su telefono la pagina
  scorreva in orizzontale.
- **Corretto:** nello storico era evidenziato «7 giorni» mentre venivano mostrati 30 giorni.
- Le durate nel Planner sono sempre mostrate come ore:minuti.
- I dati salvati dalle versioni precedenti restano compatibili: stesse chiavi e stesso formato.

## Licenza

Da scegliere: senza un file `LICENSE` il codice resta "tutti i diritti riservati".
Per uno strumento della community di solito si sceglie [MIT](https://choosealicense.com/licenses/mit/).

Progetto della community, non affiliato agli sviluppatori di Prosperous Universe.
