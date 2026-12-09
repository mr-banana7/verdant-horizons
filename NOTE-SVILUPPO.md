# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N14 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Sviluppo cancella le note già lette (fino al numero scritto in `MODIFICHE.md`) a ogni "Addios".

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note
- N12 consegnata. Chiusura (Addios) dopo la v48. Cosa cambia: PROGETTO.md aggiornato (mappa, stato, nota sul pulsante temporaneo); cancellate N1-N6, già lette (restano N7-N11: il «lette fino a» unito in `main` è N6). Da sapere: il pulsante temporaneo copia solo `/workforce` (la specifica dell'8/12 diceva anche `/building`): `/building/allbuildings` è pubblico e l'ho letto io, quindi non serve. L'ultima prova da fare sul telefono: Home per base, Produzione lordo/netto, confronto RAT (~22 al giorno) e valore grezzo di `Efficiency` col gioco (N9, N10).
- N13 consegnata. Voce M26. Versione: 49. Cosa cambia: in Produzione l'elenco ricette è nascosto finché non c'è un testo di ricerca o un edificio scelto; tasto «Mostra elenco completo» / «Nascondi elenco». Da provare: aprire Produzione senza cercare (niente elenco, solo il tasto), cercare un materiale (elenco come prima), premere il tasto.
- N14 consegnata. Voce M32. Versione: 49. Cosa cambia: il pulsante diagnostico ha un menu (lavoratori, `/sites`, `/ship/ships`, `/ship/flights`); copia solo il corpo della risposta (primo elemento se lista, max 16000 caratteri), nessun campo interpretato, la chiave non va né negli appunti né nei messaggi. Percorsi delle navi e dei voli letti da doc.fnar.net (8/12), non provati su dati reali; i voli possono richiedere il permesso «flight» sulla chiave. Da provare: scegliere «Basi» e «Navi» (e «Voli»), incollare la risposta in chat (controllando che non ci sia la chiave) e poi servirà a verificare M27 e M28. Temporaneo come M23.
