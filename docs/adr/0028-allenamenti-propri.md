# ADR 0028: allenamenti propri di Ghisa

- Stato: Accettata dal PM (2026-12-29)
- Perché può accettarla il PM: è il punto 1 di `docs/visione.md` (dati propri di Ghisa, Hevy solo importazione), non costa nulla, non manda dati a servizi nuovi e non scrive su Hevy.

## Contesto
Ghisa legge solo gli allenamenti importati da Hevy. Per allenarsi con Ghisa deve registrarne di propri, anche partendo dal telefono senza rete.

## Opzioni
1. Tabelle proprie `workout` e `workout_set` (V15), unite agli allenamenti di Hevy in lettura.
2. Scrivere JSON in formato Hevy in `hevy_workout_raw`. Scartata: lega i dati propri al formato di Hevy e la sync potrebbe sovrascriverli.

## Decisione
Opzione 1.
- L'id è un UUID creato dal telefono; `PUT` sostituisce l'intero allenamento, quindi un reinvio non crea doppioni.
- Doppioni nel periodo in parallelo: un allenamento di Hevy il cui intervallo si sovrappone a quello di un allenamento di Ghisa non viene contato né mostrato. Resta nel database.
- «La volta prima» di un esercizio è l'ultimo allenamento in cui compare, qualunque sia la scheda.
- Il telefono invia solo a fine allenamento; fino ad allora i dati stanno nel telefono.

## Contratto API (tutto per l'utente corrente; nessun ruolo di amministratore)
- `PUT /api/workouts/{id}` (UUID), corpo:
  `{"title", "routineId"?, "startTime", "endTime", "sets": [{"exerciseIndex", "templateId", "exerciseTitle", "setIndex", "type", "weightKg"?, "reps"?, "durationSeconds"?, "distanceMeters"?, "rpe"?, "completedAt"?}]}`
  Risposta 200 con `WorkoutDetailDto`.
  400: titolo fuori da 1-200 caratteri, serie fuori da 1-200, `templateId`/`exerciseTitle` vuoti o oltre 200, indici negativi, `type` diverso da `normal|warmup|failure|dropset`, peso fuori 0-1000, ripetizioni 0-1000, durata 0-86400 s, distanza 0-1000000 m, RPE 1-10, coppia (exerciseIndex, setIndex) ripetuta, `endTime` prima di `startTime` o oltre 24 ore dopo, inizio oltre un giorno nel futuro.
  409: l'id è quello di un allenamento importato da Hevy.
- `DELETE /api/workouts/{id}`: 204; 404 se non è un allenamento di Ghisa dell'utente.
- `GET /api/last-sets`: `[{"templateId", "workoutId", "startTime", "sets": [SetDto]}]`, una voce per esercizio.
- `GET /api/workouts/export`: tutti gli allenamenti di Ghisa dell'utente, `[{"id", ...corpo del PUT}]`.
- `WorkoutSummaryDto` ha il campo nuovo `source`: `GHISA` o `HEVY`.

## Conseguenze
- Panoramica, allenamenti, esercizi, muscoli, riepilogo e contesto del coach usano l'unione delle due fonti.
- Schede e catalogo esercizi restano importati da Hevy: la scheda propria è un lavoro successivo.
- Il recupero reale diventa calcolabile da `completedAt`; le metriche dell'ADR 0014 non cambiano.
