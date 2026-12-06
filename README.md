# Verdant Horizons · APEX Edition

Strumento non ufficiale per **Prosperous Universe**: quotazioni dei mercati, ricette, planner delle code di produzione e
bilancio di scenario, con i dati pubblici di [FIO](https://doc.fnar.net/). È una PWA statica: niente server, niente
build e nessun dato inviato altrove. Profili e pianificazioni restano nel browser.

## Sezioni

| Sezione | Cosa fa |
| --- | --- |
| **Mercati** | Bid/Ask/domanda/offerta di un materiale in tutti gli Exchange, i 5 migliori ordini e l'export CSV del mercato |
| **Analisi** | Tabella tra Exchange e storico giornaliero CXPC (7/30/90 giorni) con export CSV |
| **ADV · Grafici** | Grafici SVG di quantità, prezzo medio ponderato e valore scambiato |
| **PROD · Ricette** | Tutte le ricette FIO con margine per ciclo e per ora (input all'Ask, output al Bid) |
| **Planner · Code** | Scorte iniziali, linee di produzione e simulazione cronologica di blocchi e ritardi |
| **Bilancio** | Ricavi, costi e margine teorico per azienda, con import delle linee dal Planner |
| **Dashboard** | Panoramica dell'azienda attiva |
| **Profili e preferiti** | Profili locali, watchlist, import dell'azienda da FIO (sola lettura) e backup JSON |
| **Cambi** | Conversione tra valute con un tasso inserito a mano |

## Usarla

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

```
index.html            markup delle sezioni (nessuno script o stile inline)
css/style.css         tema, un solo foglio organizzato per sezione
js/main.js            avvio
js/state.js           stato condiviso + piccolo bus di eventi (market, recipes, profiles, company, view)
js/store.js           localStorage: profili, dati per azienda, backup (formati compatibili con v21–v36)
js/api.js             chiamate FIO pubbliche e autenticate
js/markets.js         Mercati
js/history.js         Analisi e ADV
js/production.js      PROD · Ricette
js/queues.js          code reali da FIO (Planner e Home)
js/planner.js         Planner
js/balance.js         Bilancio e Dashboard
js/profiles.js        Profili, watchlist, backup
js/fio.js             collegamento FIO in sola lettura
js/fx.js              Cambi
js/nav.js             menu, sezioni, preferenze, aggiornamento app
js/util.js            funzioni di formato e di supporto
service-worker.js     cache offline (network-first)
```

I moduli non si "avvolgono" a vicenda: quando cambia qualcosa (nuovi prezzi, ricette caricate, profilo attivo…)
chi lo modifica emette un evento e le sezioni interessate si ridisegnano.

## Privacy e chiave FIO

- La chiave API FIO resta solo in memoria per la sessione: non finisce in `localStorage`, nei backup, negli URL o nel
  DOM, e viene inviata unicamente a `https://rest.fnar.net` nell'header `Authorization`.
- Si usano solo richieste `GET`: l'app non modifica nulla nel gioco.
- I backup importati vengono validati campo per campo prima di essere usati.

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
