# Stato del progetto app-ghisa

Ultimo aggiornamento: 2027-01-01 (pagine Cibo e Settimana divise e installate; dipendenze aggiornate; schema V26).
Leggono questo file: Alessio e l'assistente di progetto su claude.ai. Solo lo stato attuale e fatti verificati; le ipotesi sono marcate. La storia è in `stato-storico.md`.

## Fatto (su `main`)
- Sincronizzazione da Hevy (solo lettura, ADR 0036), metriche, API, web, login Google, piano annuale, schede proprie, allenamenti registrati in Ghisa anche senza rete, cibo, integratori, coach con Claude Code; tutto su Docker.
- Piano «coach personale» (#175): fasi A-D unite e installate (intervista, schede e calendario, check del mattino, proposte, resoconto, revisione settimanale, Salute di Apple con Comandi rapidi). La fase E parte solo col sì di Alessio.
- Catalogo di 849 esercizi (ADR 0042, PR #214) unito e installato.
- Riordino (#212, #213): web per funzionalità, stili divisi, pagine Cibo e Settimana divise (PR #221), pacchetti del backend per argomento, `backend/` e `deploy/` con `deploy/deploy.sh` (PR #219); installati. Il dettaglio è in `stato-storico.md`.
- 2027-01-01: PR #220 (springdoc 3.3.1) e #161 (Vite 8.4.6) unite a check verdi; non ancora installate.
- CI: su `main` obbligatori `build`, `docker`, `dependency-review`; PIT il lunedì mattina (cron) o a mano.

## Non verificato / da fare
- **Ritorno alla versione precedente (#184):** provato nell’ambiente di prova con il codice (non con le immagini Docker), funziona. La versione precedente, con la chiave di Hevy, reimporta tutto dopo un azzeramento: dopo un azzeramento non tornare indietro con la chiave impostata.
- **#184:** attesa del coach e «Importa da Hevy» non provati a video, su iPhone, con Claude o Hevy veri.
- **Telefono:** niente provato su un iPhone vero (installazione, icona, uso senza rete, schermo acceso, vibrazione, tema scuro); Tailscale e service worker dietro nginx/Tailscale.
- **Accesso:** login Google vero, sessione scaduta vera, secondo utente vero, interfaccia per un utente ordinario su un telefono, login e CSRF dietro nginx (le scritture attraverso nginx sono verificate solo con il login spento).
- **Ciclo 1:** nessun giro PIT completo su `main` concluso (quello programmato del 2026-12-30 non risultava partito alle 09:00 UTC); ritorno all'immagine precedente non provato; allenamento di Ghisa e di Hevy insieme con dati veri.
- **Hevy vero:** paginazione ed eventi di modifica/cancellazione su più pagine; limiti di frequenza (429 mai visto).
- **Claude:** risposta nel contenitore, contesto del coach dal vivo con gli allenamenti di Ghisa, qualità sportiva delle proposte, principi di allenamento delle istruzioni (non verificati su fonti), termini d'uso per lanciare Claude Code da un'app.
- **Numeri:** soglie del riepilogo da tarare (ipotesi); Volume e 1RM contano solo le serie `normal` (ADR 0014); la Panoramica conta in «Serie» anche le altre.
- **Altro:** rilascio con tag `v*` non provato; linee guida basate solo su Ousterhout e Fowler (parziali); ADR 0001 e 0002 del workspace assenti; `mvnw` assente; repository `spring-commons` non creato (mancano account e chiave per Maven Central).
- **Coach con Claude vero:** non provate intervista, fasi C e D, catalogo.
- **Dopo il riordino:** non provati ripristino e ritorno indietro di `deploy.sh` sul database vero; ritorno all’immagine precedente mai provato.
- **Prima di far entrare altre persone:** in `/privacy` mancano titolare e contatto, consenso per i dati sulla salute, tempi di conservazione; il catalogo preso da Hevy raggiunge anche i nuovi utenti (termini da verificare).
- **Minori aperti:** app-ghisa#151, app-ghisa-ui#77, #181. Sonar: 1 segnalazione (`NoteProposal.java`, S8786), ultima lettura non ripetuta oggi.

## In corso
- #206, «Prepara tutto» (PR #225, ADR 0043 accettata dal PM, non unita): solo backend, `POST /api/plan-start/starter`, programma base a regole fisse per tutti. Gli infortuni sono mostrati ma non filtrano gli esercizi. `mvn verify` in locale (658 test). Manca l'interfaccia.
- #212, ramo `claude/212-large-pages` (scritto da Codex, 169.832 token; non unito): divise `Interview`, `LiveWorkoutPage`, `ProgramPage`, `DailyCheck`; restano oltre 150 righe `Interview` (275), `ProgramPage` (290), `LiveWorkoutSession` (190), `DailyReview` (153). Poi: ordine in `template-app`, guida «Preparami tutto», #206, #211.
- #206, punto 4 (PR #223, non unita): nell'app si dice «il coach»; il destinatario (Claude, di Anthropic) resta scritto in `/privacy`. Nel ramo della divisione sono allineati anche i testi di `Interview` e del nuovo programma. Non provato a video.
- Resta la fetta 5 della #167 (coach ai pasti, PR #173 in bozza).

## Decisioni in attesa di Alessio
- ADR 0024 (Proposta, issue #117): piano su Google Calendar (permesso, cifratura del token, cosa scrivere, app «Testing» o «In produzione»). Nessun codice.
- Notifica di fine recupero a schermo bloccato (Web Push): serve il sì di Alessio, perché Apple/Google ricevono indirizzo di iscrizione e orari; poi ADR.
- La cronologia pubblica dei due repository ha molti commit con l'indirizzo email personale come autore; i commit recenti usano il noreply. Toglierlo richiede di riscrivere la cronologia.
- ADR 0021: client OAuth e Tailscale, passi in `accesso-dal-cellulare.md` (stato non verificato da qui).
- La sync parte da `HevySyncController` invece che da `HevyApiController` (ADR 0008): confermare o accorpare.

## Per il coordinatore
- Nessuna richiesta.
