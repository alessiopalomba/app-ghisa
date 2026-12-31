# ADR 0039: dal piano al calendario con una conferma, spostare una seduta

- Stato: Proposta (2026-12-31, issue #197; la può accettare il PM, sta dentro `docs/visione.md`)

## Contesto
Schede, fase e programma settimanale si salvavano uno alla volta e da pagine diverse. La #197 chiede una sola conferma, le settimane contate dal primo allenamento fatto e lo spostamento di una singola seduta.

## Opzioni
1. Più richieste dal telefono, con ripresa se una fallisce: scartata, può lasciare le cose a metà.
2. Una richiesta sola (`POST /api/plan-start`) in una transazione, sopra i servizi che ci sono già.

Per lo spostamento: cambiare il programma (vale per tutte le settimane, non è quello chiesto), oppure annotare la singola occorrenza in `session_choice`.

## Decisione

## Conseguenze (con l'opzione 2 e l'annotazione, come nel codice)
- V24: `plan_phase.from_first_workout`, `session_choice.moved_to` e `moved_time`.
- La conferma crea il piano solo se non ce n'è uno attivo (una fase); le schede vanno nella fase seguita e prendono il posto delle sedute di forza in programma. Corsa, mattina e riposo restano. Rimandarla non raddoppia niente.
- Una fase che parte dalla conferma comincia col primo allenamento registrato in Ghisa da quel giorno in poi; fino ad allora scorre con la data di oggi. Lo storico importato da Hevy non conta.
- Si sposta una seduta da oggi in poi, di 7 giorni al massimo, mai su un giorno che l'ha già. Le schede di forza restano una sequenza: se si scavalca un altro giorno di forza, cambia quale scheda tocca in ciascuno.
