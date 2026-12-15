# CI: piano organizzativo approvato (candidato, non ancora attivo)

Base tecnica: [workflow v65 #91](https://github.com/mr-banana7/verdant-horizons/blob/8a4132a484f1acc89f749b3457c9f52fcdac68a4/.github/workflows/android.yml). Candidato effettivo: [workflow a job separati](https://github.com/mr-banana7/verdant-horizons/blob/f2ac45d4fd43e13218919ab0d45d1b5ed7831462/.github/workflows/android.yml), ramo organizzatore/ci-separata-candidato. Non unire il ramo intero: dopo v65 portare solo il diff YAML sul nuovo main, riconciliando tutte le modifiche successive della #91. Non aprire ora PR tecnica/CI duplicata. Nessun test eseguito sul candidato.

## Struttura
- engines: incremento versione, architettura e motori.
- browser_pwa: browser obbligatori, compatibilità/migrazione v63.
- visual: strumenti storici, invarianti M83, negativi e copertura N95; criteri #96 invariati.
- android: dipende da engines e browser_pwa; Java, APK e packaging.
- publish: solo push main, dipende da tutti i quattro job, permessi di scrittura solo qui; versionamento, APK scaricato da artifact.

PR obsolete cancellabili per gruppo PR; conservare evidenze prima di avanzare. Main non annullato; serializzare versioni. Test progressivi durante i lotti; CI completa pre/post merge resta obbligatoria. Retry di job falliti solo a identici input/ambiente e senza cambiare SHA. Cache e gate mantenuti; setup duplicati da misurare.

## Pubblicazione
Il candidato mantiene la release precedente e prepara un draft vN, verifica titolo, commit, asset e uguaglianza byte per byte prima di promuoverlo a latest. Controlla che main non sia avanzato oltre modifiche Markdown; verifica tag e download dal link fisso dopo promozione. L'app esistente usa releases/latest e releases/latest/download/verdant-horizons.apk (js/updates.js); non richiede tag apk. Il vecchio tag apk rimane disponibile come storico, non viene aggiornato. Non è promessa di atomicità assoluta: eventuale errore post-promozione richiede ripristino esplicito del latest precedente verificato, senza cancellare le release. Validare gestione draft incompleti/rerun, tag esistenti, collisioni, versione, permessi, download artifact, comportamento reale GH CLI; usare ambiente isolato o mock per la prova di pubblicazione, mai versione fittizia su main. Se il cambio tag non è adottato, conservare procedura corrente fino a soluzione verificata.

## Criteri di attivazione
Dopo v65: riconciliare il diff YAML, validare sintassi e grafo (actionlint o equivalente), mantenere tutti i gate di #96 e provare casi negativi, packaging, prerequisiti e release simulata. PR verde e verifica indipendente quando pertinente; CI main completa e nessuna pubblicazione fittizia per solo cambiamento workflow. Alla prima nuova versione verificare release effettiva, APK e URL fisso. Aggiornare PROGETTO/README per il nuovo schema dei tag soltanto dopo approvazione tecnica. Nessuna modifica applicativa, di fixture o di gate da parte dell'Organizzatore. Misurare durate reali e consumi CI, non promettere risparmi arbitrari.
