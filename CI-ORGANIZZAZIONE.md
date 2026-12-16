# CI: piano organizzativo approvato (candidato, non ancora attivo)

Base tecnica: [workflow v65 #91](https://github.com/mr-banana7/verdant-horizons/blob/8a4132a484f1acc89f749b3457c9f52fcdac68a4/.github/workflows/android.yml). Candidato effettivo: [workflow a job separati](https://github.com/mr-banana7/verdant-horizons/blob/0379b5174a235f2954a3d7509242ef6ea6d56606/.github/workflows/android.yml), ramo organizzatore/ci-separata-candidato. Non unire il ramo intero: dopo v65 portare solo i due diff YAML sul nuovo main, riconciliando tutte le modifiche successive della #91. v65 consegnata (#98/#99), YAML di main identico alla base tecnica del candidato. Dopo #97 aprire una sola PR tecnica sul main aggiornato. Nessun test eseguito sul candidato.

## Struttura
- engines: incremento versione, architettura e motori.
- browser_pwa: browser obbligatori, compatibilità/migrazione v63.
- visual: strumenti storici, invarianti M83, negativi e copertura N95; criteri #96 invariati.
- android: dipende da engines e browser_pwa; Java, APK e packaging.
- publish: solo push main, dipende da tutti i quattro job, permessi di scrittura solo qui; versionamento, APK scaricato da artifact.

Solo iterazioni esplicitamente sostituibili cancellabili per ramo. PR complete e run manuali di collaudo hanno gruppo per run; main non annulla job in corso. GitHub può sostituire run pendenti nello stesso gruppo: serializzare i push di release e non avviare un'altra pubblicazione finché la precedente non è verificata. Conservare evidenze necessarie prima di avanzare. Test progressivi durante i lotti; CI completa pre/post merge resta obbligatoria. Retry di job falliti solo a identici input/ambiente e senza cambiare SHA. Cache e gate mantenuti; setup duplicati da misurare.

## Pubblicazione
Il candidato mantiene la release precedente e prepara un draft vN, verifica titolo, commit, asset e uguaglianza byte per byte prima di promuoverlo a latest. Controlla che main non sia avanzato oltre modifiche Markdown; verifica tag e download dal link fisso dopo promozione. L'app esistente usa releases/latest e releases/latest/download/verdant-horizons.apk (js/updates.js); non richiede tag apk. Il vecchio tag apk rimane disponibile come storico, non viene aggiornato. Non è atomicità assoluta: errore dopo tentativo di promozione attiva ripristino del latest precedente solo se latest è ancora il nuovo tag, con verifica dell'esito. Se API/rollback fallisce o latest non è confermata, job rosso e verifica manuale; nessuna release viene cancellata. Cancellazione forzata del runner non garantisce esecuzione della trap. Validare gestione draft incompleti/rerun, tag esistenti, collisioni, versione, permessi, download artifact, comportamento reale GH CLI; usare ambiente isolato o mock per la prova di pubblicazione, mai versione fittizia su main. Se il cambio tag non è adottato, conservare procedura corrente fino a soluzione verificata.

## Criteri di attivazione
Dopo v65: riconciliare il diff YAML, validare sintassi e grafo (actionlint o equivalente), mantenere tutti i gate di #96 e provare casi negativi, packaging, prerequisiti e release simulata. PR verde e verifica indipendente quando pertinente; CI main completa e nessuna pubblicazione fittizia per solo cambiamento workflow. Alla prima nuova versione verificare release effettiva, APK e URL fisso. Aggiornare PROGETTO/README per il nuovo schema dei tag soltanto dopo approvazione tecnica. Nessuna modifica applicativa, di fixture o di gate da parte dell'Organizzatore. Misurare durate reali e consumi CI, non promettere risparmi arbitrari.

## Secondo rapporto CI, adattamento Verdant Horizons (15/12/2026)

Il rapporto G2 Ponte riguarda principalmente emulazione Android. Verdant Horizons non ha quel job: niente ottimizzazioni AVD, SDK emulatori o -no-boot-anim. Nessun emulatore introdotto. Nessuna deroga ai test o prove reali.

### Evidenze dai timestamp log (secondi, arrotondati; code escluse)
| Run | Esito | Durata log | Setup Chromium + browser | Setup fino a fine download headless | Gate grafico | Gradle + Java |
|---|---|---:|---:|---:|---:|---:|
| [49421633904](https://github.com/mr-banana7/verdant-horizons/actions/runs/49421633904) | v64 pubblicata | 232 | 109 | non misurato | non eseguito | 92 |
| [49434674081](https://github.com/mr-banana7/verdant-horizons/actions/runs/49434674081) | M106 PR verde | 272 | 108 | 24 | 113 | 31 |
| [49435771221](https://github.com/mr-banana7/verdant-horizons/actions/runs/49435771221) | M106 main verde | 664 | 451 | 364 | 136 | 42 |
| [49461486909](https://github.com/mr-banana7/verdant-horizons/actions/runs/49461486909) | v65 rossa PWA | 161 | 113 | 23 | non eseguito | non eseguito |

Fonti job 152123286587, 152168419124, 152172201851, 152259387318. Intervalli da inizio step a inizio successivo; setup browser fino al log di download Chrome Headless Shell, non durata precisa del processo. M106 PR/main: browser+grafica 81–88% del tempo; motori/architettura <1 s escluso setup. Log main mostrano installazione dipendenze/Chrome molto più lenta, causa radice non provata. Cache npm e Gradle hit in entrambi i run M106, cache Gradle principale non confermata nel campione v64. Non estrapolare risparmi o quote. Separati setup Chromium e suite browser nel candidato per distinguere tempi; i job paralleli duplicano setup, confrontare con variante a setup unico prima di scegliere definitivamente.

### Iterazioni selettive candidate
Workflow aggiunto: [iteration.yml](https://github.com/mr-banana7/verdant-horizons/blob/0379b5174a235f2954a3d7509242ef6ea6d56606/.github/workflows/iteration.yml). Push non Markdown solo su iterazione/motori/**, iterazione/browser/**, iterazione/android/**. Rami temporanei del responsabile Sviluppo, solo se serve feedback remoto; non aprire PR da questi rami, trasferire modifiche verificate nella sola PR di versione. Non sostituiscono le verifiche di release.

| Percorso | Motori/grafo | Browser | Java | APK artifact/publisher | Cancellazione automatica |
|---|---|---|---|---|---|
| iterazione/motori/** | sì | no | no | no/no | stesso ramo |
| iterazione/browser/** | sì | sì | no | no/no | stesso ramo |
| iterazione/android/** | sì | no | JUnit | no/no | stesso ramo |
| PR versione | sì | sì + PWA | sì | sì/no | no |
| push main idoneo | sì | sì + PWA | sì | sì/sì se versione cambiata e tutti i gate verdi | no run in corso |
| dispatch completo | sì | sì + PWA | sì | sì/no | no |

Grafica completa secondo criteri #96 su PR/main/dispatch, mai attestata da iterazione rapida. Controllo incremento versione e packaging restano obbligatori nel workflow completo; il test Java rapido può compilare classi ma non produce artifact distribuibile. Nessun upload, permesso contents:write o publisher nel workflow rapido. Nessuna modifica cache o toolchain.

### Esecuzione economica e verifica
Preferire sintassi e motori offline quando possibile, test mirati remoti solo se utili; niente build Android locale se ambiente non supportato. Una richiesta aggregata di stato per SHA/run quando serve, log solo step pertinenti; durante attesa svolgere lavoro indipendente se disponibile, nessuna promessa di attività in background. Misurare setup Chromium/deps, suite, gate, Gradle hit/miss; prima di cache browser valutare installazione su runner ufficiale, provenienza e compatibilità esatta N91/N92. Non rimuovere --with-deps o cambiare runner/versione/criterio grafico per velocità senza verifica. Nessuna cancellazione di rami o evidenze.

Validazione statica parziale: diff limitato ai due workflow, comandi gate completi preservati, publisher dipende da tutti i job; rapido senza upload/publisher. Dopo v65 validare YAML/actionlint e condizioni effettive, testare tre percorsi rapidi, PR completa, main e release simulata senza asset fittizi pubblici; verificare isolamento, cancellazione e assenza di falsi verdi. Nessun run avviato volontariamente, nessuna validazione Actions o misura post-intervento dichiarata. Il candidato organizzativo non deve essere unito interamente. Fonte originale del metodo: rapporto CI G2 Ponte allegato dall'utente, 15/12/2026; specifiche G2 non trasferite.

## Collaudi #100 (15–16/12/2026)
- Base e primo candidato ece6df8a2ec08912405dd63a5cab8994795d1bd4: [49497205793](https://github.com/mr-banana7/verdant-horizons/actions/runs/49497205793) verde, quattro job completi, publisher correttamente saltato su PR; artifact APK e grafica presenti.
- Rami di collaudo isolati sullo stesso SHA: [motori 49853045387](https://github.com/mr-banana7/verdant-horizons/actions/runs/49853045387), [browser 49853060355](https://github.com/mr-banana7/verdant-horizons/actions/runs/49853060355), [Java 49853074132](https://github.com/mr-banana7/verdant-horizons/actions/runs/49853074132) verdi, job non pertinenti saltati, zero artifact per tutti e tre. Nessuna pubblicazione. Concurrency controllata staticamente, cancellazione concorrente non collaudata empiricamente.
- Simulazione locale bash -n e shell effettiva del publisher (FNV-1a c2c8a527, 3220 caratteri), gh/git/curl sostituiti da mock, dati fittizi in directory temporanee, nessun accesso a GitHub reale. Dieci casi: nuova release, rerun pubblicata, collisione tag, target errato, asset dimensione errata, byte errati, main avanzato, main divergente, download draft fallito, download latest fallito dopo promozione. Tutti con risultato previsto, ultimo con rollback a precedente e job fallito. Nella versione iniziale 2c94cc1a ultimo caso lasciava latest nuova: corretto. I mock non provano il comportamento reale dell'API né permessi su main; validare prima della prossima consegna. Nessun actionlint disponibile localmente; YAML effettivamente interpretato da Actions sui percorsi eseguiti.
- Nuovo candidato limitato alla protezione publisher e documentazione; CI completa richiesta sull'ultima revisione. Conservare #100 in bozza sino alle verifiche. La prima futura pubblicazione reale resta da controllare; nessun bump v65/v66.

## Correzione Controllo #100 (16/12/2026, mandato esplicito)
Il Controllo assume la responsabilità del candidato su questa PR; Organizzatore non coinvolto. Publisher estratto in `.github/scripts/publish-apk.sh` per collaudo senza rete. Prima della promozione verifica titolo/tag/versione strettamente precedente, stato e SHA-256 dell'asset API, byte scaricati dal link pubblico e stabilità del riferimento latest. Registra tag/digest e SHA candidato nei log e nel riepilogo del job prima della mutazione. Dopo promozione verifica tag Git, latest e byte pubblici; in caso di errore tenta rollback soltanto se latest coincide con il candidato, poi verifica tag e byte precedenti anche se la risposta dell'edit è ambigua. Job resta rosso anche dopo ripristino riuscito. Rerun già latest verifica il link senza mutazioni; rerun di release pubblicata ma non latest può promuoverla solo con identici SHA, titolo, asset e main compatibile, e fallback precedente verificato. Mai sovrascrivere asset o cancellare release.
 
### Recupero manuale (solo dopo arresto forzato o rollback non verificato)
1. Fermare nuove consegne. Consultare log/summary della run e STATO per identificare l'ultima versione effettivamente consegnata (tag e digest registrati). Se informazioni incomplete, non indovinare: confrontare con evidenze dell'ultima consegna.
2. Verificare che latest sia ancora il candidato fallito oppure il precedente; se diverso, non sovrascrivere una pubblicazione successiva. Scaricare l'asset direttamente dal tag precedente e confrontare SHA-256 con quello registrato (non basta il nome).
3. Se necessario, con autorizzazione di scrittura, `gh release edit TAG_PRECEDENTE --latest` nella repo; poi verificare API releases/latest e scaricare dal link fisso, confrontando i byte con il file precedente verificato. Se una verifica fallisce, mantenere il blocco e diagnosticare senza cancellazioni. Non effettuare downgrade automatico dei telefoni.
4. Per riprendere la consegna, rieseguire soltanto la run autorizzata sul medesimo SHA e con artifact identico; se main ha modifiche non Markdown o l'asset differisce, non forzare. Draft incompleto: fail closed; ispezione manuale senza sovrascrivere APK pubblicati. Una cancellazione forzata può impedire trap/summary; i log e le evidenze dell'ultima consegna sono il riferimento per il recupero. Nessuna garanzia di atomicità tra richieste GitHub.
 
Verifica locale parziale: bash -n positivo; mock gh/git/curl senza accesso a GitHub, verificati nuova release, rerun già latest, download draft fallito, main avanzato/divergente, download nuovo fallito con rollback. Suite estesa interrotta per timeout del sandbox, non attestata completa. Nessun APK reale toccato. CI precedente 49893701785 verde sullo SHA 9a8fd80, non vale per il nuovo commit. PR resta bozza: completare collaudi, validazione indipendente del delta e CI completa; poi main senza bump e prima futura pubblicazione autorizzata. Riferimenti CLI: https://cli.github.com/manual/gh_release_edit e https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository.
