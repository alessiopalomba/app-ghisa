# ADR 0036: Ghisa fa da sola (primo passo per lasciare Hevy)

- Stato: Accettata dal PM (2026-12-31)
- Perché può accettarla il PM: è la fetta 1 del piano che il proprietario ha approvato in #175 (contratto #177); nessun servizio nuovo, nessun costo, nessun dato cancellato.

## Contesto
Piano, settimana, proposte di Claude e archivio dipendevano dalle schede di Hevy. Le schede proprie esistono (ADR 0029) ma non erano collegate al piano.

## Opzioni
1. L'importazione riscrive i riferimenti salvati sugli id delle copie; tutto il resto legge solo schede proprie.
2. Tenere i riferimenti a Hevy e tradurli a ogni lettura: scartata, lascia Ghisa legata a Hevy.

## Decisione
Opzione 1.
- `POST /api/own-routines/import` copia le schede e, nella stessa transazione e per l'utente corrente, sostituisce l'id di Hevy con quello della copia nelle fasi del piano e nel programma settimanale (tutte le versioni). Ripeterla non cambia nulla; gli id senza copia restano.
- Gli allenamenti passati non si toccano: in lettura quelli di una scheda Hevy contano per la sua copia.
- Piano, settimana, «Oggi», calendario, contesto del coach, recupero pianificato dell'esercizio e «Cambia anche questo» leggono solo schede proprie. Una scheda Hevy non ancora importata non è proposta: resta fuori dalla rotazione finché non la si porta in Ghisa.
- Archiviare (scheda, cartella, fase, passaggio di fase) scrive `own_routine.archived_at` (V21): nessuna chiamata a Hevy, si può rimettere. Le vecchie copie in `routine_archive` restano leggibili.
- Il passaggio di fase chiude la fase e archivia le sue schede in una sola transazione; restano quelle che ha anche una fase successiva.
- Le proposte di Claude confermate si salvano come schede proprie (cartella = nome del programma) e si collegano alla fase. Di un intervallo di ripetizioni resta il minimo, come nell'importazione.

## Conseguenze
- Sostituisce ADR 0019 e 0020 per creazione e archiviazione su Hevy, e il punto «le fasi collegano schede di Hevy» di ADR 0029.
- Le modifiche fatte su Hevy dopo l'importazione non arrivano in Ghisa.
- Gli endpoint e la pagina che scrivono su Hevy esistono ancora ma l'interfaccia non li offre: li toglie la seconda PR della #177.
