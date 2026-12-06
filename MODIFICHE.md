# MODIFICHE: Verdant Horizons

> Elenco di cosa c'è da fare e a che punto è. La chat legge questo file a inizio sessione e lavora solo sulle voci "Accettate".
> Ogni voce ha un numero fisso (M1, M2...), non si rinumera. Per cambiare stato si sposta la voce nella sezione giusta.
> Tetto 100 righe: le voci "Fatte" oltre le ultime 10 vanno in `STORIA.md`.

## Regole
- Le idee nuove (mie o della chat) entrano sempre in "In attesa". Solo io le sposto in "Accettate".
- La chat lavora solo su "In corso" e "Accettate", partendo dalla priorità più alta (A, poi B, poi C).
- Una voce è "Fatta" solo quando funziona. La chat la sposta con la data e una riga su cosa è cambiato.
- Se una voce è troppo grande, la chat propone di spezzarla in voci più piccole prima di iniziare.
- Le voci "Scartate" restano con il motivo in una riga, così nessuno le ripropone.
- Raggruppamento in versioni (proposta, da confermare): gruppo 1 = M1-M4 (nessun dato FIO nuovo); gruppo 2 = M5-M6, poi M7
  (leggono `/workforce` e `/building`, campi da verificare su dati reali). Una versione per gruppo, non una per voce.

Formato di una voce: `M[n] [priorità A/B/C] Titolo breve. File: [file coinvolto]. Note: [una riga se serve]`

## In corso
- (vuoto)

## Accettate (pronte da fare)
- M1 [A] Riepilogo «In coda: N ordini, finisce …» sbagliato. File: `js/queues.js` (`lineCard`). Note: deve usare la fine dell'ultimo ordine in coda, non degli ordini in corso (BMP mostrava lun 23:16 invece di lun 22:33).
- M2 [B] Mercati: «I miei materiali» al posto della lista completa che si ferma a 80. File: `js/markets.js`, `index.html`. Note: prodotti, consumati e dati ai lavoratori, più i preferiti; il resto con la ricerca. Niente compravendite: solo il comando APEX da copiare.
- M3 [B] Togliere la simulazione manuale (scorte e code a mano) e avvisare nelle code dei materiali mancanti. File: `js/planner.js`, `js/queues.js`, `js/store.js`, `index.html`. Note: es. «⚠ PG finisce mar 04:35: l'ordine di 10 PSM si ferma»; scorte e ordini vengono da FIO. Controllare che Bilancio non dipenda dal planner.
- M4 [C] Cambi: mostrare accanto a ogni tasso il comando APEX (`FX` per la matrice, `FXP coppia` per una sola). File: `js/fx.js`, `index.html`. Note: tassi sempre a mano, nessuna stima.
- M5 [B] Home per base: un blocco per base con code in scadenza e «scorte lavoratori: finiscono fra X giorni». File: `js/queues.js`, `js/fio.js`, `js/balance.js`, `index.html`. Note: usa `/storage` e il nuovo `/workforce`; verificare i campi su una risposta reale (`UnitsPerInterval`, `UnitsPerOneHundred`, `Population`).
- M6 [B] Produzione: margine lordo e margine netto affiancati nella scheda ricetta. File: `js/production.js`. Note: netto = meno consumo dei lavoratori nel ciclo, con l'efficienza reale da FIO; esclusi carburante e riparazioni, e va scritto.

## In attesa (proposte, da approvare)
- M7 [B] Bilancio automatico da FIO: conto giornaliero per base (ricavi, materiali, lavoratori, netto). File: `js/balance.js`. Note: non ancora approvato in modo esplicito; dipende da M5 e M6; esclusi carburante, viaggi, riparazioni.
- M8 [A] Verificare con l'utente se la chiave FIO salvata resta dopo aver chiuso del tutto l'app. File: `js/fio.js`. Note: l'utente ha visto la casella «Ricorda la chiave» ma a un certo punto ha dovuto reinserirla; da riprovare prima di toccare codice.
- M9 [A] Salvare nella repo i test Playwright e le finte risposte FIO (cartella `tests/`). File: nuova cartella. Note: oggi sono solo nel sandbox di sviluppo e una nuova chat non li ha; senza di loro non c'è regressione automatica.
- M10 [B] Tutorial mobile dei comandi del gioco, dai base agli avanzati (navi, nuova base su un nuovo pianeta). File: nuova vista. Note: comandi da verificare sul manuale APEX; servono le indicazioni dell'utente sull'uso da telefono.
- M11 [C] Analisi delle sezioni non ancora riviste: Profili e FIO, Notifiche, Home. File: vari. Note: stessa discussione fatta per le altre (a cosa serve, sistemare o togliere).
- M12 [C] Aggiungere una licenza alla repo (MIT proposta). File: `LICENSE`.

## Fatte (ultime 10)
- M13 2026-12-06 v45: code che vanno avanti da sole (stima distinta dai dati FIO), ora e numero di ordini visti da FIO per edificio, ordini ordinati per fine. `js/queues.js`
- M14 2026-12-06 v44: ordini in coda elencati uno per uno con partenza e fine. `js/queues.js`
- M15 2026-12-05 v43: chiave FIO nel Keystore, controllo ad app chiusa (WorkManager) con frequenza scelta, anticipi multipli (fino a 2 giorni). Java + `js/notify*.js`

## Scartate
- Compravendite eseguite dall'app: FIO è in sola lettura e automatizzare il gioco rischia l'account. Resta il comando APEX da copiare.
- Stima automatica dei tassi di cambio: dato non verificabile, FIO non lo fornisce.
- Aggiornamento FIO in automatico: FIO riceve i dati solo quando si apre la scheda nel gioco.
