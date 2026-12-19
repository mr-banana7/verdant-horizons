# STATO — Verdant Horizons

> Aggiornato 15/12/2026 dopo consegna e Addios v65 (#98/#99). Ogni ruolo aggiorna soltanto la propria sezione ai traguardi; rileggere HEAD/SHA. Non sostituisce coda, specifiche, gate o ricevute.

## Sviluppo
- v65 ultima consegna verificata: #91, main applicativo 3863e3a81757775bcccd68a896d669e7cfff9f85; CI 49470846683/49494704587 verdi, APK 5171497 byte secondo N106/#98. N106 ultimo numero; M91 parziale, affitti FIO non verificati.
- Addios 19/12/2026: v66 M107–M115 autorizzata #104, NON consegnata. [PR #105](https://github.com/mr-banana7/verdant-horizons/pull/105) bozza, ramo sviluppo/v66-correzioni, HEAD 63f451e03b9635cd972697275689036be9155387, 17 commit. Base main 32670b72a29af0596f9864109d307c7aae1905aa. Controllo anticipato favorevole all'implementazione con condizioni, non approvazione del codice.
- Patch candidate per M107–M112/M114/M115, nessuna voce dichiarata completa. Quattro prove simulate mirate del parser positive (204, vuoto valido, parziale, SHIPMENT). [CI 50459787711](https://github.com/mr-banana7/verdant-horizons/actions/runs/50459787711) fallita: incremento versione mancante e gate visivo fallito; browser/PWA/migrazione verdi; motori non eseguiti dopo blocco versione, Android saltato, publisher non eseguito. Nessun APK v66 verificato.
- Ripresa: verificare delta e HEAD, completare M113, M114 e protezioni native/background; riesaminare tutte le patch e condizioni del Controllo, test mirati permanenti, versione/changelog, diagnosi gate visivo, CI completa e controllo indipendente finale prima del merge; CI main e verifica APK dopo. Nessuna nuova autorizzazione ordinaria necessaria. Non includere continuità produttiva, formule M61 o v67/v68. Nessun lavoro in background da questa sessione.

## Discussione
- 19/12: utente autorizza Sviluppo v66 correttiva M107–M115, ora In corso; mandato in SPECIFICHE-IN-CORSO.md. Cicli 3–4 v67, 5–6 v68 restano Accettate, non autorizzate. Continuità produttiva esclusa. Analisi statica v65, prove reali e controllo indipendente ancora aperti. Sviluppo responsabile dell'attuazione; verificare stato pipeline e HEAD prima di iniziare.
- 16/12: ricevute N96–N106 registrate in MODIFICHE; v65 consegnata, da provare, M91 parziale. N106 evidenze comuni, controllo applicativo indipendente pendente secondo la nota. N94/N95 proposte storiche, non consegne. Nessuna voce chiusa; v66/v67 accettate, non autorizzate.
- Prove reali v65 e pregresse aperte; M50/M61, notifiche M29/M67, M57–M59, M81/N85 da provare, M91 parziale. Dettagli nelle note, coda e RIFERIMENTI-TECNICI.

## Controllo
- Controllo indipendente finale v65 pendente; anticipare alto rischio secondo #96. #95 aperta e in conflitto, confrontare residui prima di eventuale chiusura; #94 chiusa senza merge. Non riclassificare CI storiche.

- 16/12: review #100 (9a8fd80) non pronta; su mandato utente il Controllo assume la correzione tecnica del publisher su questo ramo, senza Organizzatore. Correzione e recupero manuale in CI-ORGANIZZAZIONE.md; collaudi ancora parziali, CI ultima revisione e verifica indipendente pendenti. Nessuna autorizzazione al merge o pubblicazione fittizia. #101 registra l'esito precedente, non duplicare il merge documentale.

## Organizzatore
- Mandato 15/12: #97 riconciliata con #98/#99, note N96–N106 conservate. CI candidata sul ramo organizzatore/ci-separata-candidato, commit 0379b5174a235f2954a3d7509242ef6ea6d56606. Workflow v65 invariato rispetto alla base tecnica candidata. PR tecnica #100 aperta: primo collaudo completo e tre iterazioni verdi sul candidato ece6df8; publisher simulato con dieci casi e rollback aggiunto. Verifiche e limiti in CI-ORGANIZZAZIONE.md; CI ultima revisione e verifica prima di merge ancora pendenti. Nessun gate rimosso; nessuna nuova versione applicativa.
- Snapshot di partenza [694f68b](https://github.com/mr-banana7/verdant-horizons/commit/694f68b469b60a1d44125bd4c87962aa23f82507), consegna/chiusura [b4a25e1](https://github.com/mr-banana7/verdant-horizons/commit/b4a25e1fe7602f8e3978c6f0ee9738c79985fbf7). Storico immutabile.
