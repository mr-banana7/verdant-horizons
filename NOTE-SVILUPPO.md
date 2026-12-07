# NOTE DI SVILUPPO: Verdant Horizons

> Autore: Sviluppo. Lettore: Discussione. Servono a segnalare cosa è stato fatto senza toccare `MODIFICHE.md`.
> Ultimo numero usato: N2 (il contatore non si azzera mai, nemmeno se il file si svuota)
> Sviluppo cancella le note già lette (fino al numero scritto in `MODIFICHE.md`) a ogni "Addios".

Formati:
- `N[n] consegnata. Voce [numero]. Versione: [...]. Cosa cambia: [...]. Da provare: [cosa deve controllare l'utente]` (1-2 righe)
- `N[n] problema. Voce [numero]. [cosa non va, cosa serve da Discussione]` (1-3 righe)
- `N[n] proposta. [titolo]. Opzioni: [...]. Raccomandazione: [...]. Motivo: [...]` (fino a circa 10 righe: Discussione deve poterla approvare o scartare senza chiedere altro)

## Note
- N1 consegnata. Voce M9. Versione: nessuna (solo `tests/` e documenti). Cosa cambia: 30 controlli del browser nella repo (non i circa 150 di prima: scelti per area, i vecchi su Mercati/Produzione/Bilancio e sulla simulazione manuale sono fuori), con `run.py` e le finte risposte FIO. Da provare: in una chat nuova, `python3 tests/run.py` deve dare «30 ok, 0 falliti»; l'utente li chiede a mano, non girano in CI. M9 era «Accettata», non «In corso»: l'utente me l'ha chiesto esplicitamente.
- N2 problema. Voce M3. Bilancio dipende dal Planner: `js/balance.js` (`importPlanner`, `dashPlannerReview`, pulsante «Copia ricette dal Planner») legge gli ordini salvati (`db.jobs`/`companyData().jobs`) per riempire lo scenario. Togliere `planner.js` e i dati senza decidere cosa ne è di quel pulsante lo romperebbe. Opzioni: (a) togliere anche il pulsante e lo scenario si compila solo a mano; (b) fare importare a Bilancio le ricette direttamente dalle code FIO. Serve la decisione di Discussione. M3 sospesa, vado avanti con M2 e M4; la v46 non esce finché M3 non è chiusa.
