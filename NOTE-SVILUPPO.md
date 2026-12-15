# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N95 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Leggere incrementalmente per ID e incarico. Sviluppo può archiviare note già recepite e risolte con rimando immutabile; non cancellare implicitamente note aperte. Cursore ricevuta in MODIFICHE, contatore qui.

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note

N93 consegnata. Voce M106. Versione: prerequisito tecnico v65, app v64 invariata. PR #87/main CI 49434674081/49435771221 verdi: 77 browser, 12 schermate, 8 JSON numerici, negativi N91/policy, 6 motori, PWA/Java/APK; evidenze in GATE-GRAFICO.md. Da verificare/approvare da Discussione e Controllo: criterio e procedura baseline prima dei cicli 1–2; nessun APK nuovo o redesign.

N94 proposta. Baseline v65 ciclo 1 e negativo CSS contestuale. Candidato PR #91 SHA b4e39fa90c9e630a7f79b3835776d4718d1b7c8b, CI 49447018342: 83/83 browser, 8/8 motori, 55 moduli senza cicli; gate storico respinge 12/12 casi, 26 casi proposti a 320/1280 px acquisiti con tre processi, digest M83 e negativo #homeFioRefresh riusciti. Opzioni: approvare dopo revisione indipendente delle schermate, semantica e harness, oppure chiedere correzioni; mantenere #exchange per v64. Raccomandazione: revisione Controllo dell'artifact visual-evidence 16837181023 e approvazione esplicita prima della PR solo registro; nessuna attivazione ora. Vedi GATE-GRAFICO.md per differenze e limiti. Ciclo 2 e release v65 non consegnati; M50/M61/N85 e prove reali pregresse aperte.

N95 proposta. Baseline aggiornata ciclo 1 dopo rilievi N94. PR #91 SHA f64ab92a29ec98f93c01d8fca71e492d5871a8fe, CI 49449553451: 85/85 browser (B84 responsive, B85 deficit storico/futuro), 9/9 motori, 55 moduli senza cicli, negativi omissione/rimozione/rollback superati; digest M83 invariato, 26 casi acquisiti, artifact 16837203157. #homeFioRefresh tecnicamente approvato da Controllo, #exchange storico preservato. Raccomandazione: verificare PNG/stati/report aggiornati e approvare esplicitamente la baseline prima della registrazione e del ciclo 2; nessuna attivazione o consegna applicativa. Dettagli GATE-GRAFICO.md.
