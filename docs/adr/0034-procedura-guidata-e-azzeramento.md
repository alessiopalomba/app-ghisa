# ADR 0034: procedura guidata, orari dei pasti e «Ricomincia da zero»

- Stato: Accettata dal PM (2026-12-30)
- Perché può accettarla il PM: rende l'app usabile da persone non esperte (obiettivo «si può pubblicare»), usa solo dati propri, non costa nulla, non manda dati a servizi nuovi e non scrive su Hevy. La cancellazione dei dati è decisa e avviata dall'utente sui propri dati, ed è stata chiesta dal proprietario (issue #167).
- Un punto va oltre la visione: la visione dice «dati minimi»; ora della sveglia e orari dei pasti sono un dato nuovo, chiesto dal proprietario per il coach ai pasti (fetta 5). Sono facoltativi, esportabili e cancellabili.

## Contesto
Un utente nuovo trova l'app vuota e non sa da dove cominciare. Mancano gli orari dei pasti, un modo di ricominciare senza perdere l'account e un'esportazione completa.

## Opzioni
1. Guida a passi che riusa le pagine esistenti, con lo stato calcolato dai dati.
2. Moduli dedicati alla guida: scartata, due modi di salvare la stessa cosa.
3. Stato della guida salvato sul server: scartata, al telefono basta ricordare dove si era.

## Decisione
Opzione 1.
- Sette passi, tutti saltabili. «Manca» si calcola dai dati; infortuni, routine del mattino e integratori sono facoltativi (non averne è normale) e non tengono acceso «Completa il profilo». Il telefono ricorda solo il passo e l'avviso chiuso.
- La guida parte da sola solo per chi non ha nessun dato.
- V20: `wake_time` e `meal_time` (al massimo 10 pasti, nome di 50 caratteri), ore di parete senza fuso, in `UserDataRepository`. Arrivano al coach.
- `POST /api/account/reset` con la parola `CANCELLA`, protetto da CSRF, in una transazione, anche per l'amministratore; account e accesso restano. Restano anche gli esercizi pubblici del catalogo Hevy, perché gli altri utenti leggono quello dell'amministratore.
- `GET /api/account/export`: un file JSON con la riga dell'account e tutte le righe dell'utente di ogni tabella, scritto da Postgres.

## Conseguenze
- Una tabella nuova con `user_id` entra in cancellazione ed esportazione aggiungendola a `UserDataRepository` (un test lo controlla).
- L'amministratore con la sincronizzazione automatica accesa vede tornare lo storico di Hevy.
- Un altro telefono con allenamenti in coda può reinviarli dopo l'azzeramento.
- Tornando a un'immagine precedente dopo V20 le due tabelle restano inutilizzate; la cancellazione dell'account di allora non le svuota.
