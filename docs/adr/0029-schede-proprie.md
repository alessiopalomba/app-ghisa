# ADR 0029: schede proprie di Ghisa

- Stato: Accettata dal PM (2026-12-29)
- Perché può accettarla il PM: è il punto 1 di `docs/visione.md` (dati propri di Ghisa, Hevy solo importazione), non costa nulla, non manda dati a servizi nuovi e non scrive su Hevy.

## Contesto
Senza Hevy non si può creare né modificare una scheda.

## Opzioni
1. Tabelle proprie `own_routine`, `own_routine_exercise`, `own_routine_set` (V16); Hevy resta solo da importare.
2. Scrivere JSON in formato Hevy in `hevy_resource_raw`. Scartata: lega i dati propri al formato di Hevy e la sync potrebbe sovrascriverli.

## Decisione
Opzione 1.
- L'id è un UUID del client; `PUT` sostituisce l'intera scheda. `sourceHevyId` e `updatedAt` li decide il server. Con `expectedUpdatedAt` (l'`updatedAt` letto) il `PUT` risponde 409 se la scheda è cambiata o non c'è più; senza, sovrascrive o crea.
- L'importazione copia le schede Hevy salvate, non nascoste né archiviate, il cui id non è già un `sourceHevyId`. Ciò che supera i limiti viene tagliato o lasciato vuoto; superset e misure personalizzate non si copiano; una scheda illeggibile viene saltata e contata in `skipped`; di un intervallo di ripetizioni resta il minimo.
- L'interfaccia mostra le schede proprie più quelle di Hevy non ancora importate; il contesto del coach fa lo stesso.
- Per ora le fasi del piano continuano a collegare schede di Hevy.

## Conseguenze
- Cancellando una scheda importata, quella di Hevy torna visibile e una nuova importazione la ricopia.
- Le modifiche fatte su Hevy dopo l'importazione non arrivano nella copia.
- Collegare le schede proprie al piano è un lavoro successivo.
