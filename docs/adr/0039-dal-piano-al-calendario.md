# ADR 0039: dal piano al calendario con una conferma, spostare una seduta

- Stato: Accettata dal PM (2026-12-31, issue #197): sta dentro `docs/visione.md`

## Contesto
Schede, fase e programma settimanale si salvavano uno alla volta e da pagine diverse. La #197 chiede una sola conferma, le settimane contate dal primo allenamento fatto e lo spostamento di una singola seduta.

## Opzioni
1. Più richieste dal telefono, con ripresa se una fallisce: scartata, può lasciare le cose a metà.
2. Una richiesta sola (`POST /api/plan-start`) in una transazione, sopra i servizi che ci sono già.

Per lo spostamento: cambiare il programma (vale per tutte le settimane, non è quello chiesto), oppure annotare la singola occorrenza in `session_choice`.

## Decisione
Accettata dal PM: opzione 2, e la singola occorrenza annotata in `session_choice`. Sta dentro la visione: non costa nulla, non manda dati a servizi nuovi, funziona anche senza Claude.

## Conseguenze
- V24: `plan_phase.from_first_workout`, `session_choice.moved_to`, `moved_time` e `moved_routine`.
- La conferma crea il piano solo se non ce n'è uno attivo (una fase); le schede vanno nella fase seguita, prendono il posto di quelle della fase (non cancellate) e delle sedute di forza in programma, e gli obiettivi settimanali del piano seguono i giorni scelti. Le schede già salvate non vengono riscritte da un secondo invio. Corsa, mattina e riposo restano. Rimandarla non raddoppia niente.
- Una fase che parte dalla conferma comincia col primo allenamento registrato in Ghisa da quel giorno in poi; fino ad allora scorre con la data di oggi. Lo storico importato da Hevy non conta.
- Si sposta una seduta da oggi in poi, di 7 giorni al massimo, mai su un giorno che l'ha già. La seduta spostata tiene la sua scheda e le altre tengono le loro; se salta, la scheda passa alla prima seduta di forza dopo. Un nuovo programma annulla gli spostamenti ancora da venire delle sedute di forza che cambiano.
- Gli impegni (orari occupati) non sono usati: l'intervista chiede solo giorni e ora di allenamento.
