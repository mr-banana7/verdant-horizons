# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N106 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Sviluppo cancella le note già lette (fino al numero scritto in `MODIFICHE.md`) a ogni "Addios".

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note

N93 consegnata. Voce M106. Versione: prerequisito tecnico v65, app v64 invariata. PR #87/main CI 49434674081/49435771221 verdi: 77 browser, 12 schermate, 8 JSON numerici, negativi N91/policy, 6 motori, PWA/Java/APK; evidenze in GATE-GRAFICO.md. Da verificare/approvare da Discussione e Controllo: criterio e procedura baseline prima dei cicli 1–2; nessun APK nuovo o redesign.

N94 proposta. Baseline v65 ciclo 1 e negativo CSS contestuale. Candidato PR #91 SHA b4e39fa90c9e630a7f79b3835776d4718d1b7c8b, CI 49447018342: 83/83 browser, 8/8 motori, 55 moduli senza cicli; gate storico respinge 12/12 casi, 26 casi proposti a 320/1280 px acquisiti con tre processi, digest M83 e negativo #homeFioRefresh riusciti. Opzioni: approvare dopo revisione indipendente delle schermate, semantica e harness, oppure chiedere correzioni; mantenere #exchange per v64. Raccomandazione: revisione Controllo dell'artifact visual-evidence 16837181023 e approvazione esplicita prima della PR solo registro; nessuna attivazione ora. Vedi GATE-GRAFICO.md per differenze e limiti. Ciclo 2 e release v65 non consegnati; M50/M61/N85 e prove reali pregresse aperte.

N95 proposta. Baseline aggiornata ciclo 1 dopo rilievi N94. PR #91 SHA f64ab92a29ec98f93c01d8fca71e492d5871a8fe, CI 49449553451: 85/85 browser (B84 responsive, B85 deficit storico/futuro), 9/9 motori, 55 moduli senza cicli, negativi omissione/rimozione/rollback superati; digest M83 invariato, 26 casi acquisiti, artifact 16837203157. #homeFioRefresh tecnicamente approvato da Controllo, #exchange storico preservato. Raccomandazione: verificare PNG/stati/report aggiornati e approvare esplicitamente la baseline prima della registrazione e del ciclo 2; nessuna attivazione o consegna applicativa. Dettagli GATE-GRAFICO.md.

N96 consegnata. Voce M88. Versione: v65. Intestazioni, selettori e refresh contestuali; da provare su Android.

N97 consegnata. Voce M70. Versione: v65. Tre anticipi Home indipendenti, override e persistenza; da provare preferenze e notifiche separate.

N98 consegnata. Voce M69. Versione: v65. Home operativa con avvisi condivisi e alert scattati; da provare su dati reali.

N99 consegnata. Voce M89. Versione: v65. Code, dettagli e criticità coerenti con Home; da provare scadenze e ricorrenze.

N100 consegnata. Voce M101. Versione: v65. Menu Altro raggruppato; da provare navigazione.

N101 consegnata. Voce M105. Versione: v65. Pianificazione sospesa dagli accessi ordinari, dati e scenari conservati.

N102 consegnata. Voce M90. Versione: v65. Quattro schede Inventari e perimetri distinti; da provare filtri e capacità.

N103 consegnata. Voce M91 (parziale). Versione: v65. Perimetri basi/stive e non associati separati; affitti non identificabili senza riscontro reale FIO. Verifica aperta, nessuna disponibilità produttiva presunta.

N104 consegnata. Voce M81/N85. Versione: v65. Riepilogo peso/volume potenzialmente liberabili, parzialità esplicita; da provare. Altre prove M81 invariate.

N105 consegnata. Voce M92. Versione: v65. Lista acquisti a orizzonti distinti, ledger unico, ripartizione intera su navi con doppio vincolo; da provare su dati reali.

N106 consegnata. Versione v65, evidenze comuni PR #91/main 3863e3a: CI 49470846683/49494704587 verdi, 87 browser, 12 motori, 58 moduli, PWA migrazione/offline, invarianti/negativi, Java e 73 risorse packaging; release verificata 5171497 byte. Controllo indipendente finale pendente; M50/M61 e prove pregresse aperte. N94/N95 proposte storiche, non approvazioni retroattive.
