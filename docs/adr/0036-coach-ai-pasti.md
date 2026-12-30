# ADR 0036: coach ai pasti, solo per l'amministratore e solo dentro l'app

- Stato: Accettata dal PM (2026-12-30)
- Perché può accettarla il PM: è il punto 4 di `docs/visione.md` (coach che unisce allenamento, recupero e cibo), chiesto dal proprietario (issue #167, fetta 5). Non costa oltre l'abbonamento già usato e va a un servizio già usato (Claude Code).
- Da sapere: a Claude vanno dati nuovi (allergie, cibi da evitare, nomi del cibo mangiato oggi) e ora parte anche una richiesta che l'utente non ha scritto (si può scegliere «solo quando lo chiedo»). La visione chiede che ogni funzione vada anche senza Claude: qui senza Claude resta un messaggio, diario e integratori funzionano come prima. Non vale per la pubblicazione: l'abbonamento personale non serve altri utenti.

## Contesto
Gli orari dei pasti ci sono già (V20). Il proprietario vuole, all'ora dei pasti, cosa cucinare e quali integratori prendere. Niente notifiche.

## Opzioni
1. L'app chiede con un `POST` quando è aperta nella finestra del pasto e salva la risposta.
2. Un lavoro pianificato sul server: scartato, consuma richieste anche se nessuno guarda.

## Decisione
Opzione 1.
- Finestra da 60 minuti prima a 90 dopo, sull'istante (mezzanotte e ora legale comprese); tra finestre sovrapposte vince il pasto più vicino.
- Una proposta per pasto e giorno (V21, `meal_suggestion`), presa sotto blocco: due schede fanno una sola chiamata. Un errore si mostra e non si ritenta da solo. Al giorno: 5 tra «Altra proposta» e «Riprova», 15 chiamate in tutto.
- `ClaudeTask.MEAL`: `haiku`, effort `low`.
- La risposta è JSON controllato (forma e limiti); se nomina un allergene dichiarato è scartata, e la proposta salvata è ricontrollata quando cambiano le allergie. Il controllo cerca parole italiane note: un allergene nascosto in un prodotto non si vede, e la pagina lo dice.
- Integratori: a Claude va l'elenco numerato dei non presi, senza dosi; torna solo il numero.
- «L'ho mangiato» scrive nel diario (una volta) e spunta gli integratori indicati.
- `/api/meal-coach/**` è solo per l'amministratore. Allergie e preferenze arrivano anche al contesto del coach.

## Conseguenze
- Il controllo degli allergeni sbaglia per prudenza (per esempio «farina di riso» è rifiutata a chi ha dichiarato il glutine).
- Le proposte restano nel database fino ad azzeramento o cancellazione dell'account.
