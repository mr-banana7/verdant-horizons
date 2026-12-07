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
