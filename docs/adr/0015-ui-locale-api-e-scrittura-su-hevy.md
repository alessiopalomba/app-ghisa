# 0015 - UI locale, API REST e scrittura su Hevy

Stato: Accettata
Data: 2026-12-23

## Contesto
Alessio vuole una interfaccia accattivante e comprensibile che mostri tutti i parametri calcolati, con cui poter anche cambiare parametri ed esercizi, e le modifiche devono ricadere su Hevy. Questo cambia la regola attuale "accesso a Hevy in sola lettura" (`CLAUDE.md`, "Data rules"; ADR 0003, opzione A). L'ADR 0013 aveva già deciso: frontend separato che chiama le API REST, backend monolitico, tecnologia e hosting da decidere.

Fatti (verificati il 2026-12-23): i dati stanno su Neon (workout grezzi e stato della sync); il connettore Hevy espone create e update di workout, routine, template di esercizio e misure corporee, e nessuna delete. Non verificato: l'elenco degli endpoint di scrittura dell'API pubblica, perché la spec che avevo letto a novembre ora risponde 404; la prima scrittura reale lo conferma.

Decisioni prese da Alessio il 2026-12-23: avvio in locale (opzione A del confronto in chat), stack accettato subito, scrittura su tutto (routine, workout, misure), ADR 0014 accettata con i pareri di Claude.

## Opzioni (riassunto del confronto)
- Dove gira: **A, locale** (scelta); B pagina statica con JSON (esporrebbe dati personali da un repo pubblico); C API online gratuita (cold start, serve il login).
- Frontend: **React + TypeScript + Vite** con una libreria di grafici; versioni da verificare online prima di fissarle.
- Scrittura su Hevy: sola lettura / solo routine / routine e workout / **tutto** (scelta).

## Decisione
Deciso da Alessio il 2026-12-23:
1. **Locale.** Backend Spring in ascolto solo su `127.0.0.1`, frontend Vite in locale, database Neon. Niente autenticazione in questa fase **perché niente è esposto in rete**: se in futuro si pubblica API o UI, prima serve un ADR sulla sicurezza.
2. **Frontend** in un repository nuovo, `app-hevy-insights-ui`, React + TypeScript + Vite; un'unica libreria di grafici scelta in un PR dedicato.
3. **API REST** nel backend: prima di sola lettura (metriche, workout, routine, esercizi, misure), poi quelle di modifica.
4. **Scrittura su Hevy** per routine, workout e misure corporee. La regola "sola lettura" diventa: *la scrittura su Hevy è permessa solo dalla UI locale, con le salvaguardie sotto*. Le sync su GitHub Actions restano in sola lettura.
5. **ADR 0014 accettata** con i pareri di Claude (volume, 1RM con Epley, frequenza, durata, recupero pianificato con routine salvate, misure corporee). Il mapping esercizio → gruppo muscolare viene dal template Hevy se disponibile, altrimenti una tabella proposta da Claude e corretta da Alessio.

### Salvaguardie sulla scrittura (aggiunte di Claude: Alessio può cambiarle)
- La scrittura è spenta di default (`hevy-insights.write.enabled=false`) e si attiva solo in locale; il workflow `Hevy sync` non la attiva mai.
- Ogni modifica passa da un'**anteprima delle differenze** e da una conferma esplicita nella UI.
- Prima di scrivere, il backend salva la versione precedente in una tabella di audit, così si può ripristinare.
- Aggiornamenti come lettura-modifica-scrittura: se `updated_at` su Hevy è cambiato rispetto a quello letto, la scrittura si ferma (qualcuno ha modificato dall'app Hevy).
- Le scritture di creazione non si ritentano in automatico (non idempotenti); le altre riusano `RateLimitRetryPolicy`.
- Dopo ogni scrittura il backend rilegge l'oggetto da Hevy e aggiorna i dati locali.
- Niente cancellazioni. L'API pubblica non le offre; la UI non le simula.
- Si scrive prima sulle routine (basso rischio), poi sulle misure, per ultimi i workout passati, che alterano lo storico su cui si calcolano le metriche.

## Addendum 2026-12-23: Docker e server di casa
Alessio vuole far girare tutto in Docker, per usare in futuro un vecchio PC come server sempre acceso, raggiungibile anche da remoto.
- **Docker**: `Dockerfile` e `compose.yaml` nel repository del backend (immagine eclipse-temurin 25, utente non root, nessun segreto nell'immagine, configurazione da `.env`); il frontend avrà la sua immagine nel suo repository. La porta è pubblicata solo su `127.0.0.1`. Verificato il 2026-12-23: immagine costruita, avvio con un Postgres di prova, `/actuator/health` UP, migrazioni applicate.
- **Accesso da remoto: decisione ancora da prendere.** Con la scrittura su Hevy, un backend raggiungibile da Internet è un rischio serio (chiunque lo raggiunga potrebbe modificare le tue schede). Regola: **nessuna porta aperta sul router**. Strade da valutare, in ordine di preferenza di Claude (opinione): (1) una VPN privata tra i tuoi dispositivi e il server (per esempio WireGuard, o un servizio di rete privata come Tailscale): dall'esterno non esiste nulla da attaccare; (2) un tunnel in uscita con autenticazione davanti (per esempio Cloudflare Tunnel con Access): comodo da browser, ma un servizio di terzi sta in mezzo. Costi e limiti dei piani gratuiti: da verificare online prima di scegliere.
- In ogni caso, prima dell'accesso remoto serve un ADR con: autenticazione nel backend (anche dietro VPN, perché c'è la scrittura), cifratura (HTTPS), backup dei dati, aggiornamenti dell'immagine e del sistema del server, e il cambio di `hevy-insights.write.enabled` solo da sessione autenticata.
- Con un server sempre acceso, la sync interna dell'app (ogni 6 ore) rende ridondante il workflow `Hevy sync` su GitHub Actions: se ne parla nell'ADR del server.

## Addendum 2026-12-23 (fetta 2): metriche calcolate alla lettura
- Il JSON di Hevy resta letto solo in `controller/hevy`, ma con **due punti d'ingresso pubblici** invece di uno: `HevyApiController` (chiama Hevy) e `HevyStoredDataReader` (legge il JSON che abbiamo salvato e lo trasforma nei nostri DTO). `LayerDependencyTests` ammette entrambi. Flusso: il controller REST prende il JSON dal `StoredDataService`, lo passa al lettore e consegna i DTO ai servizi delle metriche, che non conoscono né Hevy né il database.
- **Scelta di Claude, da rivedere se i dati crescono:** il JSON viene interpretato a ogni richiesta, senza tabelle normalizzate. Con poche centinaia di workout costa millisecondi; con migliaia conviene normalizzare alla sync (ADR 0008) e questo addendum decade.
- Fuso orario delle settimane (lunedì-domenica) e dei giorni: `hevy-insights.zone`, default `Europe/Rome`.
- Definizioni (ADR 0014): volume = peso × ripetizioni delle sole serie `normal`; 1RM stimato = Epley su serie `normal` da 1 a 12 ripetizioni, arrotondato a due decimali; gli esercizi si distinguono per `exercise_template_id`; il gruppo muscolare è solo il primario del template; il recupero è solo quello pianificato nella routine.
## Conseguenze
- Aggiornare `CLAUDE.md` (regola "Data rules") e il `README`; l'ADR 0003 resta com'è: questa lo supera sul punto della sola lettura.
- Piano a fette, ognuna con test e PR: (1) salvare routine, template di esercizio e misure nella sync (migrazioni Flyway), (2) servizio delle metriche e API REST di lettura, (3) repo frontend e dashboard, (4) scrittura sulle routine, (5) misure, (6) workout.
- La prima scrittura reale conferma gli endpoint e i campi; va fatta su una routine di prova creata da Alessio, non sulle sue schede.
- Il backend ha un nuovo confine sensibile (scrittura): ogni fetta di scrittura è un PR con review di sicurezza (`security-audit`) prima del merge.
- Tornare indietro: spegnere `hevy-insights.write.enabled`; la tabella di audit permette di ripristinare le versioni precedenti.
