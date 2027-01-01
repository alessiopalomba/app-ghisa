# ADR 0041: Salute di Apple con i Comandi rapidi

- Stato: Accettata dal PM (2027-01-01)
- Perché può accettarla il PM: è la fase D approvata (issue #201); i dati sono dell'utente e vanno al suo server, non a servizi nuovi; non costa nulla; è spenta finché l'utente non crea la chiave, e si revoca.

## Contesto
Peso e sonno stanno in Salute dell'iPhone. Ghisa è un sito su un indirizzo privato Tailscale: una pagina web non può leggere Salute.

## Opzioni
1. App iOS con HealthKit: serve un account da sviluppatore a pagamento.
2. Comandi rapidi costruiti a mano sull'iPhone, con una chiave personale: gratis, niente servizi in mezzo.
3. Esportazione manuale di Salute e caricamento del file: scomoda, non si automatizza.

## Decisione
Opzione 2.

- Chiave personale: 256 bit casuali, creata dal Profilo, mostrata una volta; si conserva solo lo SHA-256; una per utente; revocabile; mai nei log. Vale solo per `/api/health-sync/**` (senza sessione; il CSRF è saltato solo per le richieste con l’intestazione Bearer, che un browser non aggiunge da sé); altrove non è riconosciuta. Con il login spento resta il blocco delle richieste da proxy, quindi dal telefono serve il login acceso.
- `POST /api/health-sync` (al massimo 62 giorni, peso 30-300 kg, sonno 1-1440 min, niente date future, ripetibile; numeri anche come testo con la virgola; vuoto o 0 = niente dato). `GET /api/health-sync?since=` dà allenamenti finiti e pesi non arrivati dal telefono (al massimo 100 ciascuno).
- Tabelle `health_token` e `health_day` (V26): in esportazione (senza l'impronta), azzeramento, cancellazione dell'account (la chiave è revocata) e tetti per utente.
- Il peso del telefono si unisce alle misure; nello stesso giorno vince quello già salvato. Il coach riceve l'ultimo peso e il sonno delle ultime 7 notti. Il check del mattino mostra la notte scorsa ma non compila il voto.

## Conseguenze
- La guida (`docs/salute-apple.md`, copiata in `web/src/data/` perché l'immagine web si costruisce solo da `web/`) non è stata provata su un iPhone vero.
- Chi ha la chiave legge allenamenti e pesi e scrive peso e sonno di quell'utente, finché non viene revocata.
