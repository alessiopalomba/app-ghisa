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
- Piano, settimana, «Oggi», calendario, contesto del coach, recupero pianificato dell'esercizio e «Cambia anche questo» leggono solo schede proprie. Finché non sono importate, le schede Hevy usate dal piano o dal programma restano visibili e avviabili come prima, in sola lettura; «Oggi», «Settimana» e «Piano» offrono «Porta le schede in Ghisa».
- Eliminare una scheda la toglie da fasi e programma (i giorni passati restano); se veniva da Hevy, il suo id è ricordato (`dismissed_hevy_routine`, V21) e l’importazione non la ricrea.
- Le cartelle sono distinte per nome esatto, maiuscole comprese, sia nell’elenco sia nell’archiviazione. L’esito dell’importazione elenca le schede copiate solo in parte perché oltre i limiti, o con superserie o misure personalizzate che Ghisa non tiene.
- Di un intervallo di ripetizioni si tengono minimo (`reps`) e massimo (`reps_max`, V22), nell’importazione e nelle proposte.
- Una fase con schede ancora solo su Hevy non si chiude né si archivia (409): prima si importano.
- Archiviare (scheda, cartella, fase, passaggio di fase) scrive `own_routine.archived_at` (V21): nessuna chiamata a Hevy, si può rimettere. Le vecchie copie in `routine_archive` restano leggibili.
- Il passaggio di fase chiude la fase e archivia le sue schede in una sola transazione; restano quelle che ha anche una fase successiva.
- Le proposte di Claude confermate si salvano come schede proprie (cartella = nome del programma) e si collegano alla fase.

## Conseguenze
- Sostituisce ADR 0019 e 0020 per creazione e archiviazione su Hevy, e il punto «le fasi collegano schede di Hevy» di ADR 0029.
- Le modifiche fatte su Hevy dopo l'importazione non arrivano in Ghisa.
- La seconda PR (#177) toglie ogni scrittura su Hevy: endpoint, metodi del client, interruttore `ghisa.write.enabled` e modifica delle schede Hevy. Ghisa da Hevy legge soltanto (`HevyReadOnlyTests` fallisce se compare una chiamata diversa da GET). La tabella `hevy_write_audit` e i suoi dati restano; si cancellano solo con l’azzeramento o la cancellazione dell’account. Superati ADR 0018 e la parte di scrittura di ADR 0015.
- `POST /api/plans/{planId}/phases/{phaseId}/archive` e `.../advance` restano dell’amministratore, anche se non chiamano più Hevy: aprirli agli altri utenti allarga i permessi e lo decide il proprietario.
- Tolto anche `ROUTINE_DELETED` di «Cambia anche questo» (ADR 0035): l’interfaccia non lo manda più, chi elimina una scheda passa dal programma.
