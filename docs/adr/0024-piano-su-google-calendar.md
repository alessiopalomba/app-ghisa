# ADR 0024 - Il piano su Google Calendar

Stato: Proposta (2026-12-24). Alessio ha scelto in chat la scrittura diretta su Google Calendar (opzione 1): restano da confermare i dettagli sotto.

## Contesto
Alessio vuole vedere il piano (fasi e allenamenti) nel suo Google Calendar, scritto da Ghisa. Oggi Ghisa chiede a Google solo l'identità (accesso con Google, ADR 0021); per scrivere nel calendario serve un permesso in più e un modo di tenerlo nel tempo.

Fatti letti sulla documentazione di Google (2026-12-24, non provati con un account vero):
- Lo scope `calendar.app.created` permette di creare calendari secondari e di leggere e scrivere eventi **solo su quelli**: Ghisa non potrebbe toccare gli eventi esistenti di Alessio. Gli scope `calendar.events` e `calendar.events.owned` toccano invece i calendari esistenti.
- Per ricevere un permesso che dura serve la richiesta `access_type=offline`, che dà un refresh token.
- Se l'app Google resta in stato «Testing» con un permesso del calendario, il refresh token scade dopo 7 giorni: ogni settimana Alessio dovrebbe riautorizzare. In stato «In produzione» il token dura finché non lo revoca (o 6 mesi senza uso), ma l'app non verificata mostra l'avviso «app non verificata» e ha un tetto di 100 utenti: per uso personale è accettabile, ma l'avviso va superato a mano.
- Non ho verificato se `calendar.app.created` è uno scope «sensibile» che richiede la verifica di Google.

## Opzioni
1. **Scrittura diretta** (scelta di Alessio): Ghisa crea un calendario «Ghisa» e vi scrive gli eventi con l'API. Immediata, anche con Tailscale. Serve un permesso in più, un refresh token da custodire e un po' di codice.
2. **Indirizzo iCal da abbonarsi**: nessun accesso al tuo account, ma Google lo rilegge ogni qualche ora e l'indirizzo deve essere raggiungibile da Google (oggi non lo è: Tailscale è privato).
3. **File .ics da scaricare**: nessun permesso, ma non si aggiorna da solo.

## Decisione
(vuota: da confermare ad Alessio)

## Proposta di dettaglio (per l'opzione 1)
- Scope **solo** `calendar.app.created`; nessun altro permesso del calendario.
- Un passo separato «Collega Google Calendar» (non nel login): così chi accede senza collegare non vede il permesso.
- Il refresh token è un segreto: salvato **cifrato** (AES-GCM, libreria standard di Java) con una chiave da variabile d'ambiente `GHISA_CALENDAR_KEY`; mai nei log, nei test, nel repo. Nessuna nuova dipendenza: le chiamate a Google con `RestClient`.
- Cosa si scrive: una fase = un evento di più giorni, a giornata intera, col nome della fase; più, se Alessio lo vuole, un evento per ogni allenamento previsto (richiede di scegliere i giorni della settimana). Niente infortuni né dati di salute nel titolo o nella descrizione degli eventi.
- Si ricorda l'id di ogni evento (tabella nuova) così un aggiornamento modifica invece di duplicare; quando si passa di fase o si cancella il piano gli eventi seguono.
- Solo l'amministratore; se Google rifiuta o il token è scaduto, l'app lo dice e non riprova all'infinito.
- Da fare da Alessio su Google Cloud (non lo faccio io): abilitare la Calendar API nel progetto, aggiungere lo scope all'«OAuth consent screen», e decidere «Testing» (riautorizzare ogni 7 giorni) o «In produzione» (avviso, nessuna scadenza).

## Conseguenze
- Nuovo permesso e nuovo segreto da proteggere (la chiave `GHISA_CALENDAR_KEY` e il token cifrato nel database).
- Se resta «Testing», il collegamento va rifatto ogni 7 giorni: la funzione è comoda solo con l'app in produzione.
- Le opzioni 2 e 3 restano come ripiego se Google blocca o l'avviso è un problema.
